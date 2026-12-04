import copy
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from bridge import Bridge, HTTPS, WIRE, MODEL, source, result_envelope, validate_result, decode
from relay import Relay
from worker import Queue, digest, canonical
from test_worker import PNG, S, K, model

TOKEN="A"*43

class BridgeTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.dir=Path(self.tmp.name)
        self.r=Relay(self.dir/"remote.db",TOKEN)
        self.q=Queue(self.dir/"local.db")
        self.calls=0
    def tearDown(self):
        self.tmp.cleanup()
    def predictor(self,p):
        self.calls+=1
        return model(p)
    def transport(self,action,body):
        return self.r.exchange(TOKEN,action,body)
    def bridge(self,transport=None):
        return Bridge(self.q,transport or self.transport,self.predictor)
    def submit(self,scope=S,page="p1"):
        return self.r.submit(scope,"j1",page,K,PNG)
    def pull(self):
        return self.transport("pull",{"contract":WIRE,"model":MODEL})["task"]
    def test_end_to_end(self):
        self.submit()
        self.assertEqual(self.bridge().tick(),"complete")
        self.assertEqual(self.calls,1)
        self.assertEqual(self.r.status(S,"j1","p1")["state"],"complete")
        self.assertEqual(self.bridge().tick(),"idle")
        self.assertEqual(self.submit(),"complete")
        self.assertEqual(self.calls,1)
    def test_result_network_failure_before_commit(self):
        self.submit()
        def cut(a,b):
            if a=="result": raise TimeoutError()
            return self.transport(a,b)
        with self.assertRaises(TimeoutError): self.bridge(cut).tick()
        self.assertEqual(self.q.status(S,"j1","p1")["state"],"complete")
        self.r=Relay(self.dir/"remote.db",TOKEN)
        self.q=Queue(self.dir/"local.db")
        self.assertEqual(self.bridge().tick(),"complete")
        self.assertEqual(self.calls,1)
    def test_ack_lost_after_commit(self):
        self.submit()
        saved=[]
        def cut(a,b):
            out=self.transport(a,b)
            if a=="result":
                saved.append((b,out))
                raise TimeoutError()
            return out
        with self.assertRaises(TimeoutError): self.bridge(cut).tick()
        self.assertEqual(self.bridge().tick(),"idle")
        self.assertEqual(self.transport("result",saved[0][0]),saved[0][1])
        self.assertEqual(self.calls,1)
        self.assertEqual(self.q.status(S,"j1","p1")["state"],"complete")
    def test_pull_lost_replays_assignment(self):
        self.submit()
        original=self.pull()
        self.r=Relay(self.dir/"remote.db",TOKEN)
        self.assertEqual(self.pull(),original)
        self.assertEqual(self.bridge().tick(),"complete")
    def test_unknown_running_not_replayed(self):
        self.submit()
        task=self.pull()
        self.q.submit(S,"j1","p1",K,source(task),task["sha"])
        self.q.claim()
        self.assertEqual(self.bridge().tick(),"pending")
        self.assertEqual(self.calls,0)
    def test_tampered_source(self):
        self.submit()
        def bad(a,b):
            reply=self.transport(a,b)
            reply["task"]["sha"]="0"*64
            return reply
        with self.assertRaises(ValueError): self.bridge(bad).tick()
        self.assertEqual(self.calls,0)
        self.assertIsNone(self.q.status(S,"j1","p1"))
    def test_wrong_device_and_model(self):
        with self.assertRaises(PermissionError):
            self.r.exchange("B"*43,"pull",{"contract":WIRE,"model":MODEL})
        with self.assertRaises(ValueError):
            self.transport("pull",{"contract":WIRE,"model":"other"})
    def test_cross_scope_reject(self):
        self.submit()
        task=self.pull()
        self.bridge().tick()
        data=result_envelope(task,self.q.status(S,"j1","p1"))
        data["scope"]="البريقة"
        data["outcome"]["receipt"]["scope"]="البريقة"
        data["outcomeSha256"]=digest(canonical(data["outcome"]))
        with self.assertRaisesRegex(ValueError,"DELIVERY_MISMATCH"):
            self.transport("result",data)
        self.assertIsNone(self.r.status("البريقة","j1","p1"))
    def test_conflicting_result(self):
        self.submit()
        task=self.pull()
        self.bridge().tick()
        data=result_envelope(task,self.q.status(S,"j1","p1"))
        data["outcome"]["receipt"]["blocks"][0]["content"]="غير مطابق"
        data["outcomeSha256"]=digest(canonical(data["outcome"]))
        with self.assertRaisesRegex(ValueError,"RESULT_CONFLICT"): self.transport("result",data)
    def test_failed_inference_not_success(self):
        self.submit()
        b=Bridge(self.q,self.transport,lambda _:[])
        self.assertEqual(b.tick(),"failed")
        self.assertEqual(self.r.status(S,"j1","p1")["state"],"failed")
        self.assertEqual(b.tick(),"idle")
    def test_ack_mismatch_keeps_receipt(self):
        self.submit()
        def bad(a,b):
            reply=self.transport(a,b)
            if a=="result": reply["outcomeSha256"]="0"*64
            return reply
        with self.assertRaisesRegex(ValueError,"ACK_MISMATCH"): self.bridge(bad).tick()
        self.assertEqual(self.q.status(S,"j1","p1")["state"],"complete")
    def test_separate_directorates(self):
        self.submit()
        self.submit(scope="البريقة")
        self.assertEqual(self.bridge().tick(),"complete")
        self.assertEqual(self.bridge().tick(),"complete")
        self.assertEqual(self.calls,2)
    def test_corrupt_persisted_result_is_never_returned(self):
        self.submit()
        self.bridge().tick()
        with self.r.tx() as db:
            db.execute("UPDATE relay_pages SET result_hash=?",("0"*64,))
        with self.assertRaisesRegex(ValueError,"STORED_RESULT_INTEGRITY"):
            self.r.status(S,"j1","p1")
        self.assertEqual(self.calls,1)
    def test_terminal_missing_result_is_rejected(self):
        self.submit()
        self.bridge().tick()
        with self.r.tx() as db:
            db.execute("UPDATE relay_pages SET result=NULL")
        with self.assertRaisesRegex(ValueError,"STORED_RESULT_INTEGRITY"):
            self.r.status(S,"j1","p1")
    def test_origin_and_token_policy(self):
        for endpoint in ("http://example.org","https://user@example.org","https://example.org/path","https://example.org?x=1"):
            with self.assertRaises(ValueError): HTTPS(endpoint,TOKEN)
        with self.assertRaises(ValueError): HTTPS("https://example.org","short")
        self.assertEqual(HTTPS("https://example.org",TOKEN).endpoint,"https://example.org")
    def test_strict_json(self):
        with self.assertRaises(ValueError): decode(b'{"a":1,"a":2}')
        with self.assertRaises(ValueError): decode(b'{"a":NaN}')

if __name__=="__main__":
    unittest.main(verbosity=2)
