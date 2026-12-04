import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from worker import Queue, digest, process_one, canonical
from pilot import export_job, save_new, diagnose

PNG = b"\x89PNG\r\n\x1a\nfixture"
KIND = "PUBLIC_GAS"
SCOPE = "ADMIN"

def fixture(path):
    return [{"res":{"parsing_res_list":[{"block_label":"text","block_content":"نص اختباري"}]}}]

class PilotTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.queue = Queue(self.root/"queue.db")

    def submit(self, page, scope=SCOPE, job="job", kind=KIND):
        self.queue.submit(scope,job,page,kind,PNG,digest(PNG))

    def test_exact_order_export(self):
        self.submit("page-2")
        self.submit("page-1")
        self.assertTrue(process_one(self.queue,fixture))
        self.assertTrue(process_one(self.queue,fixture))
        raw=export_job(self.queue,SCOPE,"job",KIND,2)
        result=json.loads(raw)
        self.assertEqual([r["page"] for r in result],["page-1","page-2"])
        self.assertTrue(all(r["sourceSha256"]==digest(PNG) for r in result))
        self.assertTrue(all("source" not in r for r in result))
        self.assertEqual(raw,canonical(result))

    def test_incomplete_and_wrong_count(self):
        self.submit("page-1")
        self.submit("page-2")
        process_one(self.queue,fixture)
        for count in (1,2,3):
            with self.assertRaises(ValueError):
                export_job(self.queue,SCOPE,"job",KIND,count)

    def test_scope_and_kind(self):
        self.submit("page-1",scope="البريقة")
        process_one(self.queue,fixture)
        with self.assertRaises(ValueError):
            export_job(self.queue,SCOPE,"job",KIND,1)
        with self.assertRaises(ValueError):
            export_job(self.queue,"البريقة","job","PUBLIC_PRICES",1)

    def test_corrupt_source_and_receipt(self):
        self.submit("page-1")
        process_one(self.queue,fixture)
        with self.queue.tx() as db:
            db.execute("UPDATE pages SET source=?", (PNG+b"changed",))
        with self.assertRaises(ValueError):
            export_job(self.queue,SCOPE,"job",KIND,1)

    def test_no_overwrite(self):
        path=self.root/"result.json"
        save_new(path,b"original")
        with self.assertRaises(FileExistsError):
            save_new(path,b"replacement")
        self.assertEqual(path.read_bytes(),b"original")

    def test_diagnose_is_never_qualification(self):
        with patch("pilot.package_version",return_value=None):
            r=diagnose("CPU")
        self.assertFalse(r["packageReady"])
        self.assertFalse(r["modelVerified"])
        self.assertEqual(r["qualification"],"HOLD")
        self.assertEqual(r["providerCalls"],0)

if __name__=="__main__":
    unittest.main(verbosity=2)
