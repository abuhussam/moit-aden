"""Atomic PDF/image admission for the isolated v56 local pilot."""
import io
import json
import math
import time
from worker import (SCOPES,KINDS,MAX_IMAGE,MAX_RESULT,MAX_QUEUE,MAX_BYTES,
                    digest,ident,image_type)

MAX_DOCUMENT = 28*1024*1024
MAX_PAGES = 30
MAX_PIXELS = 25_000_000
MAX_RENDERED = 128*1024*1024
DPI = 240

def render_pages(raw):
    from PIL import Image
    if not raw.startswith(b"%PDF-"):
        image_type(raw)
        with Image.open(io.BytesIO(raw)) as im:
            if im.width*im.height>MAX_PIXELS or getattr(im,"n_frames",1)!=1:
                raise ValueError("IMAGE_GEOMETRY")
            im.verify()
        return [raw]
    import pypdfium2 as pdfium
    pdf=pdfium.PdfDocument(raw)
    try:
        count=len(pdf)
        if not 1<=count<=MAX_PAGES:
            raise ValueError("DOCUMENT_PAGE_LIMIT")
        out=[]
        total=0
        for i in range(count):
            page=pdf[i]
            try:
                width,height=page.get_size()
                scale=DPI/72
                if not all(math.isfinite(v) and v>0 for v in (width,height)) or math.ceil(width*scale)*math.ceil(height*scale)>MAX_PIXELS:
                    raise ValueError("PDF_PAGE_GEOMETRY")
                bitmap=page.render(scale=scale,rotation=0)
                try:
                    with bitmap.to_pil() as im:
                        with io.BytesIO() as buf:
                            im.save(buf,format="PNG")
                            data=buf.getvalue()
                finally:
                    bitmap.close()
                image_type(data)
                total+=len(data)
                if total>MAX_RENDERED:
                    raise ValueError("DOCUMENT_RENDER_LIMIT")
                out.append(data)
            finally:
                page.close()
        return out
    finally:
        pdf.close()

def submit_document(queue,scope,job,kind,path,renderer=render_pages):
    if scope not in SCOPES or kind not in KINDS:
        raise ValueError("INVALID_SCOPE_OR_KIND")
    ident(job)
    with path.open("rb") as f:
        raw=f.read(MAX_DOCUMENT+1)
    if not 0<len(raw)<=MAX_DOCUMENT:
        raise ValueError("DOCUMENT_SIZE")
    sha=digest(raw)
    # The expensive rasterization happens outside the DB lock; final admission is atomic.
    def existing(db):
        m=db.execute("SELECT * FROM pilot_documents WHERE scope=? AND job=?",(scope,job)).fetchone()
        if m is None:
            if db.execute("SELECT 1 FROM pages WHERE scope=? AND job=? UNION ALL SELECT 1 FROM retired WHERE scope=? AND job=? LIMIT 1",(scope,job,scope,job)).fetchone():
                raise ValueError("DOCUMENT_JOB_CONFLICT")
            return None
        if m["kind"]!=kind or m["original_sha"]!=sha:
            raise ValueError("DOCUMENT_IDENTITY_CONFLICT")
        return {"state":"existing","pages":m["page_count"],"originalSha256":sha}
    with queue.tx() as db:
        old=existing(db)
        if old:
            return old
    pages=renderer(raw)
    if not isinstance(pages,list) or not 1<=len(pages)<=MAX_PAGES:
        raise ValueError("DOCUMENT_PAGE_LIMIT")
    hashes=[]
    for data in pages:
        image_type(data)
        hashes.append(digest(data))
    total=sum(map(len,pages))
    if total>MAX_RENDERED:
        raise ValueError("DOCUMENT_RENDER_LIMIT")
    with queue.tx() as db:
        old=existing(db)
        if old:
            return old
        count,size=db.execute("SELECT count(*),coalesce(sum(length(source)+coalesce(length(receipt),?)),0) FROM pages",(MAX_RESULT,)).fetchone()
        if count+len(pages)>MAX_QUEUE or size+total+MAX_RESULT*len(pages)>MAX_BYTES:
            raise RuntimeError("LOCAL_STORAGE_LIMIT")
        now=time.time()
        for i,data in enumerate(pages):
            db.execute("INSERT INTO pages(scope,job,page,kind,sha,source,state,created,updated) VALUES(?,?,?,?,?,?,'queued',?,?)",(scope,job,"page-"+str(i+1),kind,hashes[i],data,now,now))
        db.execute("INSERT INTO pilot_documents VALUES(?,?,?,?,?,?)",(scope,job,kind,sha,len(pages),json.dumps(hashes)))
    return {"state":"queued","pages":len(pages),"originalSha256":sha}
