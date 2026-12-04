"""Explicit local pilot tools, no cloud API, no automatic qualification.
Export only complete ordered job receipts. Source images never enter the JSON export.
"""
import argparse
import json
import os
import platform
import sys
import time
import re
from importlib.metadata import PackageNotFoundError, version
from pathlib import Path
from worker import Queue, SCOPES, KINDS, MODEL, CONTRACT, canonical, digest, ident, Paddle, process_one
from bridge import result_envelope, validate_result
from document import submit_document

MAX_EXPORT = 8 * 1024 * 1024

def package_version(name):
    try:
        return version(name)
    except PackageNotFoundError:
        return None

def diagnose(mode):
    expected = "paddlepaddle" if mode == "CPU" else "paddlepaddle-gpu"
    other = "paddlepaddle-gpu" if mode == "CPU" else "paddlepaddle"
    packages = {name: package_version(name) for name in
                ("paddleocr", "paddlex", "paddlepaddle", "paddlepaddle-gpu", "pypdfium2", "Pillow")}
    ready = (sys.version_info[:2] == (3, 11) and sys.maxsize > 2**32
             and platform.machine().lower() in ("amd64", "x86_64")
             and packages["paddleocr"] == "3.8.0"
             and (packages["paddlex"] or "").startswith("3.8.")
             and packages[expected] == "3.2.1" and packages[other] is None
             and packages["pypdfium2"] == "5.15.2" and bool(packages["Pillow"]))
    return {"model": MODEL, "mode": mode, "python": platform.python_version(),
            "architecture": platform.machine(), "packages": packages,
            "packageReady": ready, "modelVerified": False, "qualification": "HOLD",
            "providerCalls": 0}

def export_job(queue, scope, job, kind, count):
    if scope not in SCOPES or kind not in KINDS or type(count) is not int or not 1 <= count <= 30:
        raise ValueError("INVALID_EXPORT_SCOPE")
    ident(job)
    ids = ["page-"+str(i) for i in range(1, count+1)]
    with queue.tx() as db:
        rows = db.execute("SELECT * FROM pages WHERE scope=? AND job=?", (scope, job)).fetchall()
        retired = db.execute("SELECT 1 FROM retired WHERE scope=? AND job=? LIMIT 1",
                             (scope, job)).fetchone()
        if retired or len(rows) != count or {r["page"] for r in rows} != set(ids):
            raise ValueError("EXPORT_PAGE_COVERAGE")
        by_id = {r["page"]:r for r in rows}
        result = []
        for page in ids:
            r = dict(by_id[page])
            if r["state"] != "complete" or r["kind"] != kind or digest(r["source"]) != r["sha"]:
                raise ValueError("EXPORT_PAGE_INCOMPLETE")
            receipt = json.loads(r["receipt"])
            task = {k:r[k] for k in ("scope","job","page","kind","sha")}
            task["delivery"] = "LOCAL-EXPORT"
            status = {**r, "receipt":receipt}
            envelope = result_envelope(task,status)
            validate_result(envelope)
            result.append(receipt)
        manifest = db.execute("SELECT * FROM pilot_documents WHERE scope=? AND job=?", (scope,job)).fetchone()
        if manifest:
            hashes = json.loads(manifest["page_hashes"])
            if manifest["kind"] != kind or manifest["page_count"] != count or hashes != [r["sourceSha256"] for r in result]:
                raise ValueError("EXPORT_MANIFEST_MISMATCH")
            result = {"contract":"moit-local-document-export-v1","scope":scope,"job":job,
                      "kind":kind,"originalSha256":manifest["original_sha"],"pageCount":count,
                      "pages":result}
        raw = canonical(result)
        if len(raw) > MAX_EXPORT:
            raise ValueError("EXPORT_SIZE_LIMIT")
        return raw

def save_new(path, raw):
    # Existing files are never overwritten. Use an exclusive new file.
    created = False
    try:
        with path.open("xb") as f:
            created = True
            f.write(raw)
            f.flush()
            os.fsync(f.fileno())
    except BaseException:
        if created:
            path.unlink(missing_ok=True)
        raise

def process_document(queue,scope,job,kind,count,predictor):
    # The exact admitted manifest is required; never claim pages from another job.
    for _ in range(count+1):
        with queue.tx() as db:
            m=db.execute("SELECT * FROM pilot_documents WHERE scope=? AND job=?",(scope,job)).fetchone()
            rows=db.execute("SELECT page,state,kind,sha FROM pages WHERE scope=? AND job=?",(scope,job)).fetchall()
            if not m or m["kind"]!=kind or m["page_count"]!=count or len(rows)!=count:
                raise ValueError("PILOT_MANIFEST_MISMATCH")
            ordered=sorted(rows,key=lambda r:int(r["page"].split("-")[-1]))
            if [r["page"] for r in ordered]!=["page-"+str(i+1) for i in range(count)] or [r["sha"] for r in ordered]!=json.loads(m["page_hashes"]) or any(r["kind"]!=kind for r in ordered):
                raise ValueError("PILOT_MANIFEST_MISMATCH")
            states=[r["state"] for r in ordered]
        if all(x=="complete" for x in states):
            return export_job(queue,scope,job,kind,count)
        if any(x in ("failed","running") for x in states):
            raise RuntimeError("PILOT_HOLD_REVIEW_EXISTING_TASK")
        if not process_one(queue,predictor,scope=scope,job=job):
            raise RuntimeError("PILOT_WORKER_BUSY")
    raise RuntimeError("PILOT_INCOMPLETE")

def run_document(queue,scope,job,kind,source,out,predictor):
    if out.suffix.lower()!=".json" or out.exists() or not out.parent.is_dir():
        raise ValueError("EXPORT_PATH_INVALID")
    start=time.perf_counter()
    admitted=submit_document(queue,scope,job,kind,source)
    prepared_ms=round((time.perf_counter()-start)*1000)
    raw=process_document(queue,scope,job,kind,admitted["pages"],predictor)
    save_new(out,raw)
    return {"state":"exported","pages":admitted["pages"],"sha256":digest(raw),
            "originalSha256":admitted["originalSha256"],"prepareMs":prepared_ms,
            "wallMs":round((time.perf_counter()-start)*1000),"qualification":"HOLD",
            "providerCalls":0}

def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    d = sub.add_parser("diagnose")
    d.add_argument("--mode", choices=("CPU","CUDA126"), default="CPU")
    submit = sub.add_parser("submit-document")
    submit.add_argument("--db", type=Path, required=True)
    submit.add_argument("--scope", choices=SCOPES, required=True)
    submit.add_argument("--job", required=True)
    submit.add_argument("--kind", choices=KINDS, required=True)
    submit.add_argument("--file", type=Path, required=True)
    run = sub.add_parser("run-document")
    run.add_argument("--db",type=Path,required=True)
    run.add_argument("--scope",choices=SCOPES,required=True)
    run.add_argument("--job",required=True)
    run.add_argument("--kind",choices=KINDS,required=True)
    run.add_argument("--file",type=Path,required=True)
    run.add_argument("--out",type=Path,required=True)
    run.add_argument("--device",default="cpu")
    x = sub.add_parser("export")
    x.add_argument("--db", type=Path, required=True)
    x.add_argument("--scope", choices=SCOPES, required=True)
    x.add_argument("--job", required=True)
    x.add_argument("--kind", choices=KINDS, required=True)
    x.add_argument("--pages", type=int, required=True)
    x.add_argument("--out", type=Path, required=True)
    a = p.parse_args()
    if a.cmd == "diagnose":
        report = diagnose(a.mode)
        print(json.dumps(report,ensure_ascii=False))
        return 0 if report["packageReady"] else 2
    if a.cmd == "submit-document":
        result = submit_document(Queue(a.db), a.scope, a.job, a.kind, a.file)
        print(json.dumps(result,ensure_ascii=False))
        return 0
    if a.cmd=="run-document":
        if not re.fullmatch(r"cpu|gpu:[0-9]+",a.device):
            raise ValueError("INVALID_DEVICE")
        mode="CPU" if a.device=="cpu" else "CUDA126"
        if not diagnose(mode)["packageReady"]:
            raise RuntimeError("PILOT_PACKAGE_NOT_READY")
        print(json.dumps(run_document(Queue(a.db),a.scope,a.job,a.kind,a.file,a.out,Paddle(a.device))))
        return 0
    if not a.db.is_file() or a.out.suffix.lower() != ".json":
        raise ValueError("EXPORT_PATH_INVALID")
    raw = export_job(Queue(a.db), a.scope, a.job, a.kind, a.pages)
    save_new(a.out, raw)
    # Never print document contents.
    print(json.dumps({"state":"exported","pages":a.pages,"bytes":len(raw),
                      "sha256":digest(raw),"qualification":"HOLD"}))
    return 0

if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        code=str(exc)
        if not re.fullmatch(r"[A-Z_]{3,80}",code): code=type(exc).__name__
        print("PILOT_FAILED: "+code+"; inspect private inputs and task state",file=sys.stderr)
        sys.exit(1)
