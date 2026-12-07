"""MOIT v56 isolated local PaddleOCR-VL-1.8 qualification worker.
No cloud calls, no production writes. One prepared image per task.
"""
import argparse
import hashlib
import json
import re
import sqlite3
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path

MODEL = "PaddleOCR-VL-1.8"
CONTRACT = "moit-local-document-page-v1"
SCOPES = ("ADMIN", "صيرة (كريتر)", "خور مكسر", "المعلا", "التواهي",
          "المنصورة", "الشيخ عثمان", "دار سعد", "البريقة")
KINDS = ("PUBLIC_PRICES", "PUBLIC_GAS", "PUBLIC_REPORT")
MAX_IMAGE = 16 * 1024 * 1024
MAX_RESULT = 4 * 1024 * 1024
MAX_QUEUE = 100
MAX_BYTES = 512 * 1024 * 1024
MAX_TOMBSTONES = 10000

def digest(data):
    return hashlib.sha256(data).hexdigest()

def canonical(data):
    return json.dumps(data, ensure_ascii=False, sort_keys=True,
                      separators=(",", ":"), allow_nan=False).encode("utf-8")

def ident(value):
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", value):
        raise ValueError("INVALID_ID")
    return value

def image_type(data):
    if not isinstance(data, bytes) or not 0 < len(data) <= MAX_IMAGE:
        raise ValueError("INVALID_IMAGE_SIZE")
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    raise ValueError("UNSUPPORTED_IMAGE")

class Queue:
    def __init__(self, path):
        self.path = str(path)
        with self.tx() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS pages(
            scope TEXT NOT NULL, job TEXT NOT NULL, page TEXT NOT NULL,
            kind TEXT NOT NULL, sha TEXT NOT NULL, source BLOB NOT NULL,
            state TEXT NOT NULL CHECK(state IN ('queued','running','complete','failed')),
            attempt INTEGER NOT NULL DEFAULT 0, receipt BLOB, error TEXT,
            created REAL NOT NULL, updated REAL NOT NULL,
            PRIMARY KEY(scope,job,page))""")
            db.execute("""CREATE TABLE IF NOT EXISTS retired(
            scope TEXT NOT NULL, job TEXT NOT NULL, page TEXT NOT NULL,
            kind TEXT NOT NULL, sha TEXT NOT NULL, receipt_sha TEXT NOT NULL,
            PRIMARY KEY(scope,job,page))""")
            db.execute("""CREATE TABLE IF NOT EXISTS pilot_documents(
            scope TEXT NOT NULL, job TEXT NOT NULL, kind TEXT NOT NULL,
            original_sha TEXT NOT NULL, page_count INTEGER NOT NULL,
            page_hashes TEXT NOT NULL, PRIMARY KEY(scope,job))""")
            db.execute("CREATE INDEX IF NOT EXISTS page_queue ON pages(state,created)")
            db.execute("CREATE UNIQUE INDEX IF NOT EXISTS one_running ON pages(state) WHERE state='running'")

    @contextmanager
    def tx(self):
        db = sqlite3.connect(self.path, timeout=10, isolation_level=None)
        db.row_factory = sqlite3.Row
        try:
            db.execute("PRAGMA journal_mode=WAL")
            db.execute("PRAGMA synchronous=FULL")
            db.execute("BEGIN IMMEDIATE")
            yield db
            db.commit()
        except BaseException:
            db.rollback()
            raise
        finally:
            db.close()

    def submit(self, scope, job, page, kind, data, sha):
        if scope not in SCOPES or kind not in KINDS:
            raise ValueError("INVALID_SCOPE_OR_KIND")
        ident(job); ident(page)
        image_type(data)
        if digest(data) != sha:
            raise ValueError("SOURCE_HASH_MISMATCH")
        now = time.time()
        with self.tx() as db:
            if db.execute("SELECT 1 FROM pilot_documents WHERE scope=? AND job=?", (scope,job)).fetchone():
                raise ValueError("DOCUMENT_JOB_RESERVED")
            old = db.execute("SELECT kind,sha,state FROM pages WHERE scope=? AND job=? AND page=?",
                             (scope,job,page)).fetchone()
            if old:
                if (old["kind"],old["sha"]) != (kind,sha):
                    raise ValueError("IDENTITY_CONFLICT")
                return old["state"]
            retired = db.execute("SELECT kind,sha FROM retired WHERE scope=? AND job=? AND page=?",
                                 (scope,job,page)).fetchone()
            if retired:
                if (retired["kind"],retired["sha"]) != (kind,sha):
                    raise ValueError("IDENTITY_CONFLICT")
                return "purged"
            count, size = db.execute("SELECT count(*),coalesce(sum(length(source)+coalesce(length(receipt),?)),0) FROM pages",
                                     (MAX_RESULT,)).fetchone()
            if count >= MAX_QUEUE or size + len(data) + MAX_RESULT > MAX_BYTES:
                raise RuntimeError("LOCAL_STORAGE_LIMIT")
            db.execute("INSERT INTO pages(scope,job,page,kind,sha,source,state,created,updated) VALUES(?,?,?,?,?,?,'queued',?,?)",
                       (scope,job,page,kind,sha,data,now,now))
            return "queued"

    def claim(self, scope=None, job=None):
        if (scope is None)!=(job is None):
            raise ValueError('CLAIM_SCOPE_REQUIRED')
        if scope is not None:
            if scope not in SCOPES: raise ValueError('INVALID_SCOPE')
            ident(job)
        with self.tx() as db:
            if db.execute("SELECT 1 FROM pages WHERE state='running'").fetchone():
                return None
            if scope is None:
                row = db.execute("SELECT * FROM pages WHERE state='queued' ORDER BY created,scope,job,page LIMIT 1").fetchone()
            else:
                row = db.execute("SELECT * FROM pages WHERE state='queued' AND scope=? AND job=? ORDER BY CAST(substr(page,6) AS INTEGER),page LIMIT 1",(scope,job)).fetchone()
            if row is None:
                return None
            result = dict(row)
            result["attempt"] += 1
            db.execute("UPDATE pages SET state='running',attempt=?,updated=? WHERE scope=? AND job=? AND page=?",
                       (result["attempt"],time.time(),row["scope"],row["job"],row["page"]))
            return result

    def finish(self, task, receipt=None, error=None):
        if (receipt is None) == (error is None):
            raise ValueError("EXACTLY_ONE_OUTCOME")
        if receipt is not None:
            raw = canonical(receipt)
            if len(raw) > MAX_RESULT:
                raise ValueError("RESULT_TOO_LARGE")
        else:
            raw = None
            ident(error)
        with self.tx() as db:
            changed = db.execute("""UPDATE pages SET state=?,receipt=?,error=?,updated=?
                WHERE scope=? AND job=? AND page=? AND attempt=? AND sha=? AND state='running'""",
                ("complete" if raw else "failed",raw,error,time.time(),task["scope"],
                 task["job"],task["page"],task["attempt"],task["sha"])).rowcount
            if changed != 1:
                raise RuntimeError("STALE_ATTEMPT")

    def status(self, scope, job, page):
        if scope not in SCOPES:
            raise ValueError("INVALID_SCOPE")
        ident(job); ident(page)
        with self.tx() as db:
            row = db.execute("SELECT scope,job,page,kind,sha,state,attempt,receipt,error FROM pages WHERE scope=? AND job=? AND page=?",
                             (scope,job,page)).fetchone()
            if row is None:
                old = db.execute("SELECT scope,job,page,kind,sha,receipt_sha FROM retired WHERE scope=? AND job=? AND page=?",
                                 (scope,job,page)).fetchone()
                return dict(old, state="purged", receipt=None) if old else None
            result = dict(row)
            result["receipt"] = json.loads(result["receipt"]) if result["receipt"] else None
            return result

    def recover(self, scope, job, page, attempt, *, stopped=False):
        # Operator only, after confirming the previous process is stopped.
        # No automatic replay of an uncertain in-flight inference.
        if stopped is not True or scope not in SCOPES:
            raise ValueError("CONFIRM_WORKER_STOPPED")
        ident(job); ident(page)
        with self.tx() as db:
            n = db.execute("""UPDATE pages SET state='queued',error=NULL,updated=?
                WHERE scope=? AND job=? AND page=? AND attempt=? AND state IN ('running','failed')""",
                (time.time(),scope,job,page,attempt)).rowcount
            if n != 1:
                raise ValueError("NOT_RECOVERABLE")

    def purge_complete(self, scope, job, page, receipt_hash):
        if scope not in SCOPES:
            raise ValueError("INVALID_SCOPE")
        ident(job); ident(page)
        with self.tx() as db:
            row = db.execute("SELECT kind,sha,receipt FROM pages WHERE scope=? AND job=? AND page=? AND state='complete'",
                             (scope,job,page)).fetchone()
            if not row or digest(row["receipt"]) != receipt_hash:
                raise ValueError("RECEIPT_MISMATCH")
            if db.execute("SELECT count(*) FROM retired").fetchone()[0] >= MAX_TOMBSTONES:
                raise RuntimeError("RETIRED_IDENTITY_LIMIT")
            db.execute("INSERT INTO retired VALUES(?,?,?,?,?,?)",
                       (scope,job,page,row["kind"],row["sha"],receipt_hash))
            db.execute("DELETE FROM pages WHERE scope=? AND job=? AND page=?", (scope,job,page))

class Paddle:
    def __init__(self, device="cpu"):
        if not re.fullmatch(r"cpu|gpu:[0-9]+", device):
            raise ValueError("INVALID_DEVICE")
        self.device = device
        self.pipeline = None

    def __call__(self, path):
        from PIL import Image
        with Image.open(path) as im:
            if im.width * im.height > 25_000_000:
                raise ValueError("PIXEL_LIMIT")
            im.verify()
        if self.pipeline is None:
            from importlib.metadata import version
            if version("paddleocr") != "3.8.0":
                raise RuntimeError("PADDLE_VERSION_MISMATCH")
            from paddleocr import PaddleOCRVL
            self.pipeline = PaddleOCRVL(pipeline_version="v1.8", device=self.device)
        return [res.json for res in self.pipeline.predict(str(path), use_layout_deform=True)]

def normalize(pages):
    if not isinstance(pages, list) or len(pages) != 1:
        raise ValueError("PAGE_COVERAGE_MISMATCH")
    p = pages[0]
    if not isinstance(p, dict):
        raise ValueError("INVALID_RESULT")
    p = p.get("res", p)
    if not isinstance(p, dict) or not isinstance(p.get("parsing_res_list"), list):
        raise ValueError("INVALID_RESULT")
    blocks = []
    for i, b in enumerate(p["parsing_res_list"]):
        if not isinstance(b, dict) or not isinstance(b.get("block_content"), str) or not isinstance(b.get("block_label"), str):
            raise ValueError("INVALID_BLOCK")
        # Preserve exact model text. Never infer quantities or invent a row.
        blocks.append({"ordinal":i, "label":b["block_label"], "content":b["block_content"],
                       "bbox":b.get("block_bbox"), "order":b.get("block_order")})
    if not any(b["content"].strip() for b in blocks):
        raise ValueError("EMPTY_EXTRACTION")
    return blocks

def process_one(queue, predictor, *, scope=None, job=None):
    task = queue.claim(scope,job) if scope is not None or job is not None else queue.claim()
    if task is None:
        return False
    try:
        if digest(task["source"]) != task["sha"]:
            raise ValueError("SOURCE_HASH_MISMATCH")
        with tempfile.TemporaryDirectory(prefix="moit-v56-") as folder:
            path = Path(folder)/("page"+image_type(task["source"]))
            path.write_bytes(task["source"])
            start = time.perf_counter()
            blocks = normalize(predictor(path))
            receipt = {"contract":CONTRACT, "model":MODEL, "scope":task["scope"], "job":task["job"],
                       "page":task["page"], "kind":task["kind"], "sourceSha256":task["sha"],
                       "attempt":task["attempt"], "blocks":blocks,
                       "wallMs":round((time.perf_counter()-start)*1000), "reviewRequired":True}
            queue.finish(task,receipt=receipt)
    except Exception:
        # Exception messages may contain document text or filesystem information.
        queue.finish(task,error="LOCAL_INFERENCE_FAILED")
    return True

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--db", required=True, help="Private local SQLite path")
    sub = p.add_subparsers(dest="cmd", required=True)
    for cmd in ("submit","status","recover","purge"):
        s = sub.add_parser(cmd)
        s.add_argument("--scope", choices=SCOPES, required=True)
        s.add_argument("--job", required=True)
        s.add_argument("--page", required=True)
        if cmd == "submit":
            s.add_argument("--kind",choices=KINDS,required=True)
            s.add_argument("--file",type=Path,required=True)
        if cmd == "recover":
            s.add_argument("--attempt",type=int,required=True)
            s.add_argument("--confirm-worker-stopped",action="store_true")
        if cmd == "purge":
            s.add_argument("--receipt-hash",required=True)
    w = sub.add_parser("run")
    w.add_argument("--device",default="cpu")
    w.add_argument("--once",action="store_true")
    args = p.parse_args()
    q = Queue(args.db)
    if args.cmd == "run":
        predictor = Paddle(args.device)
        while True:
            worked = process_one(q,predictor)
            if args.once:
                return
            if not worked:
                time.sleep(2)
    elif args.cmd == "submit":
        with args.file.open("rb") as f:
            data = f.read(MAX_IMAGE+1)
        print(q.submit(args.scope,args.job,args.page,args.kind,data,digest(data)))
    elif args.cmd == "status":
        status = q.status(args.scope,args.job,args.page)
        print(json.dumps(status,ensure_ascii=False))
    elif args.cmd == "recover":
        q.recover(args.scope,args.job,args.page,args.attempt,stopped=args.confirm_worker_stopped)
    else:
        q.purge_complete(args.scope,args.job,args.page,args.receipt_hash)

if __name__ == "__main__":
    main()
