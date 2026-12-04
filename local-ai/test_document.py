import io,json,tempfile,unittest
from pathlib import Path
from worker import Queue,digest,process_one
from document import submit_document,render_pages
from pilot import export_job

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
    def test_page_limit(self):
        from PIL import Image
        with Image.new("RGB",(8,8),"white") as im:
            im.save(self.src,"PDF",save_all=True,append_images=[im]*30)
        with self.assertRaisesRegex(ValueError,"DOCUMENT_PAGE_LIMIT"):
            self.submit()
if __name__=="__main__":
    unittest.main(verbosity=2)
