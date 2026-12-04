import concurrent.futures
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import worker as w

PNG = b"\x89PNG\r\n\x1a\nfixture"
PDF = b"%PDF-test"
S = "ADMIN"
K = "PUBLIC_GAS"

def model(path):
    assert path.read_bytes() == PNG
    return [{"res":{"parsing_res_list":[{"block_label":"table","block_content":"وكيل | ٩٠","block_bbox":[0,0,10,10],"block_order":1}]}}]

class TestQueue(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.path = Path(self.temp.name)/"q.db"
        self.q = w.Queue(self.path)
    def tearDown(self):
        self.temp.cleanup()
    def submit(self, page="p1", scope=S, data=PNG, kind=K):
        return self.q.submit(scope,"j1",page,kind,data,w.digest(data))
    def status(self, page="p1", scope=S):
        return self.q.status(scope,"j1",page)
    def test_duplicate(self):
        self.assertEqual(self.submit(),"queued")
        self.assertEqual(self.submit(),"queued")
        self.assertTrue(w.process_one(self.q,model))
        self.assertEqual(self.submit(),"complete")
        self.assertFalse(w.process_one(self.q,model))
    def test_identity_conflict(self):
        self.submit()
        with self.assertRaisesRegex(ValueError,"IDENTITY_CONFLICT"):
            self.submit(data=PNG+b"2")
        with self.assertRaisesRegex(ValueError,"IDENTITY_CONFLICT"):
            self.submit(kind="PUBLIC_PRICES")
    def test_scope_isolation(self):
        self.submit()
        self.assertIsNone(self.status(scope="البريقة"))
        self.submit(scope="البريقة")
        self.assertEqual(self.status(scope="البريقة")["state"],"queued")
    def test_input_validation(self):
        with self.assertRaises(ValueError): self.submit(data=PDF)
        with self.assertRaises(ValueError): self.submit(scope="other")
        with self.assertRaises(ValueError): self.submit(page="../x")
        with self.assertRaises(ValueError): self.q.submit(S,"j1","p1",K,PNG,"0"*64)
    def test_reopen_running(self):
        self.submit()
        task=self.q.claim()
        self.submit("p2")
        self.q=w.Queue(self.path)
        self.assertEqual(self.status()["state"],"running")
        self.assertIsNone(self.q.claim())
        with self.assertRaises(ValueError): self.q.recover(S,"j1","p1",task["attempt"])
        self.q.recover(S,"j1","p1",task["attempt"],stopped=True)
        newer=self.q.claim()
        self.assertEqual(newer["attempt"],2)
        with self.assertRaisesRegex(RuntimeError,"STALE_ATTEMPT"):
            self.q.finish(task,error="ERROR")
        self.q.finish(newer,error="ERROR")
    def test_atomic_single_worker(self):
        for i in range(8): self.submit("p"+str(i))
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
            claims=list(ex.map(lambda _: w.Queue(self.path).claim(),range(8)))
        self.assertEqual(sum(t is not None for t in claims),1)
    def test_receipt_and_exact_text(self):
        self.submit()
        self.assertTrue(w.process_one(self.q,model))
        r=self.status()["receipt"]
        self.assertEqual(r["model"],w.MODEL)
        self.assertEqual(r["sourceSha256"],w.digest(PNG))
        self.assertEqual(r["blocks"][0]["content"],"وكيل | ٩٠")
        self.assertTrue(r["reviewRequired"])
        self.q=w.Queue(self.path)
        self.assertEqual(self.status()["receipt"],r)
    def test_fail_closed(self):
        for i, out in enumerate([[],[{},{}],[{}],[{"parsing_res_list":[]}]]):
            p="p"+str(i)
            self.submit(p)
            self.assertTrue(w.process_one(self.q,lambda _:out))
            self.assertEqual(self.status(p)["state"],"failed")
            self.assertIsNone(self.status(p)["receipt"])
    def test_capacity(self):
        with patch.object(w,"MAX_QUEUE",1):
            self.submit()
            with self.assertRaisesRegex(RuntimeError,"LOCAL_STORAGE_LIMIT"):
                self.submit("p2")
    def test_corrupt_source(self):
        self.submit()
        with self.q.tx() as db:
            db.execute("UPDATE pages SET source=?",(PNG+b"bad",))
        self.assertTrue(w.process_one(self.q,lambda _:self.fail("inference invoked")))
        self.assertEqual(self.status()["state"],"failed")
    def test_purge_receipt_only(self):
        self.submit()
        w.process_one(self.q,model)
        with self.assertRaises(ValueError): self.q.purge_complete(S,"j1","p1","bad")
        self.q.purge_complete(S,"j1","p1",w.digest(w.canonical(self.status()["receipt"])))
        self.assertEqual(self.status()["state"],"purged")
        self.assertIsNone(self.status()["receipt"])
    def test_purged_no_replay(self):
        self.submit()
        w.process_one(self.q,model)
        self.q.purge_complete(S,"j1","p1",w.digest(w.canonical(self.status()["receipt"])))
        self.q=w.Queue(self.path)
        self.assertEqual(self.submit(),"purged")
        self.assertFalse(w.process_one(self.q,model))
        with self.assertRaisesRegex(ValueError,"IDENTITY_CONFLICT"):
            self.submit(data=PNG+b"2")
    def test_reserve_all_pending_results(self):
        with patch.object(w,"MAX_BYTES",2*(len(PNG)+w.MAX_RESULT)-1):
            self.submit()
            with self.assertRaisesRegex(RuntimeError,"LOCAL_STORAGE_LIMIT"):
                self.submit("p2")
    def test_result_budget(self):
        self.submit()
        with patch.object(w,"MAX_RESULT",10):
            w.process_one(self.q,model)
        self.assertEqual(self.status()["state"],"failed")

if __name__ == "__main__":
    unittest.main(verbosity=2)
