import io,json,tempfile,unittest
from pathlib import Path
from worker import Queue,digest,process_one
from document import submit_document,render_pages
from pilot import export_job,run_document

class DocumentTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        self.q=Queue(self.root/"queue.db")
        self.src=self.root/"original.pdf"
        from PIL import Image
        with Image.new("RGB",(100,140),"white") as a,Image.new("RGB",(110,140),"black") as b:
            a.save(self.src,"PDF",save_all=True,append_images=[b])
    def submit(self,**kw):
        return submit_document(self.q,"ADMIN","doc","PUBLIC_GAS",self.src,**kw)
    def test_real_pdf_and_original_hash(self):
        r=self.submit()
        self.assertEqual(r["pages"],2)
        self.assertEqual(r["originalSha256"],digest(self.src.read_bytes()))
        self.assertEqual(self.submit()["state"],"existing")
        with self.q.tx() as db:
            rows=db.execute("SELECT * FROM pages ORDER BY page").fetchall()
        self.assertEqual([r["page"] for r in rows],["page-1","page-2"])
        self.assertNotEqual(rows[0]["sha"],rows[1]["sha"])
        from PIL import Image
        with Image.open(io.BytesIO(rows[0]["source"])) as im:
            self.assertGreater(im.getpixel((10,10))[0],200)
        with Image.open(io.BytesIO(rows[1]["source"])) as im:
            self.assertLess(im.getpixel((10,10))[0],50)
        with self.assertRaises(ValueError): export_job(self.q,"ADMIN","doc","PUBLIC_GAS",2)
        for _ in rows:
            process_one(self.q,lambda p:[{"res":{"parsing_res_list":[{"block_label":"text","block_content":"fixture"}]}}])
        out=json.loads(export_job(self.q,"ADMIN","doc","PUBLIC_GAS",2))
        self.assertEqual(out["originalSha256"],digest(self.src.read_bytes()))
        self.assertEqual(out["pageCount"],2)
        self.assertEqual([r["sourceSha256"] for r in out["pages"]],[r["sha"] for r in rows])
    def test_no_partial_admission(self):
        with self.assertRaises(ValueError): self.submit(renderer=lambda b:[b"\x89PNG\r\n\x1a\nfixture",b"invalid"])
        with self.q.tx() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM pages").fetchone()[0],0)
            self.assertEqual(db.execute("SELECT count(*) FROM pilot_documents").fetchone()[0],0)
    def test_reserved_job_and_changed_source(self):
        self.submit()
        data=b"\x89PNG\r\n\x1a\nfixture"
        with self.assertRaisesRegex(ValueError,"DOCUMENT_JOB_RESERVED"):
            self.q.submit("ADMIN","doc","page-3","PUBLIC_GAS",data,digest(data))
        self.src.write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError,"DOCUMENT_IDENTITY_CONFLICT"):
            self.submit()
    def test_reject_corrupt_pdf(self):
        self.src.write_bytes(b"%PDF-not-valid")
        with self.assertRaises(Exception): self.submit()
        with self.q.tx() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM pages").fetchone()[0],0)
    def test_one_command_only_claims_exact_job_and_never_replays(self):
        unrelated=b"\x89PNG\r\n\x1a\nfixture"
        self.q.submit("ADMIN","other","page-1","PUBLIC_GAS",unrelated,digest(unrelated))
        calls=[]
        def predict(path):
            calls.append(path.read_bytes())
            return [{"res":{"parsing_res_list":[{"block_label":"text","block_content":"fixture"}]}}]
        out=self.root/"out.json"
        r=run_document(self.q,"ADMIN","doc","PUBLIC_GAS",self.src,out,predict)
        self.assertEqual(r["pages"],2)
        self.assertEqual(len(calls),2)
        self.assertEqual(self.q.status("ADMIN","other","page-1")["state"],"queued")
        with self.assertRaises(ValueError): run_document(self.q,"ADMIN","doc","PUBLIC_GAS",self.src,out,predict)
        out2=self.root/"out2.json"
        run_document(self.q,"ADMIN","doc","PUBLIC_GAS",self.src,out2,predict)
        self.assertEqual(out.read_bytes(),out2.read_bytes())
        self.assertEqual(len(calls),2)
    def test_one_command_failed_inference_holds_and_no_export(self):
        calls=[]
        def broken(path):
            calls.append(1)
            raise RuntimeError("fixture")
        out=self.root/"failed.json"
        for _ in range(2):
            with self.assertRaisesRegex(RuntimeError,"PILOT_HOLD_REVIEW_EXISTING_TASK"):
                run_document(self.q,"ADMIN","doc","PUBLIC_GAS",self.src,out,broken)
        self.assertEqual(len(calls),1)
        self.assertFalse(out.exists())
    def test_page_limit(self):
        from PIL import Image
        with Image.new("RGB",(8,8),"white") as im:
            im.save(self.src,"PDF",save_all=True,append_images=[im]*30)
        with self.assertRaisesRegex(ValueError,"DOCUMENT_PAGE_LIMIT"):
            self.submit()
if __name__=="__main__":
    unittest.main(verbosity=2)
