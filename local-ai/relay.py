"""Reference relay for qualification, not a deployed Firebase/GAS replacement.
Trusted server-side submit/status methods; worker-only pull/result transport.
No public listener. The hosting/auth adapter must be explicitly approved.
"""
import base64
import hmac
import re
import secrets
import time
from worker import Queue, canonical, digest, ident, MAX_RESULT, MAX_QUEUE, MAX_BYTES
from bridge import WIRE, identity, source, validate_result, MODEL, decode, MAX_WIRE

class Relay(Queue):
    def __init__(self,path,token):
        if not isinstance(token,str) or not re.fullmatch(r"[A-Za-z0-9_-]{43,128}",token):
            raise ValueError("INVALID_DEVICE_TOKEN")
        self.path=str(path)
        self._token=token
        with self.tx() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS relay_pages(
                scope TEXT,job TEXT,page TEXT,kind TEXT,sha TEXT,delivery TEXT UNIQUE,
                image BLOB NOT NULL, state TEXT NOT NULL, created REAL NOT NULL,
                result BLOB, result_hash TEXT,
                PRIMARY KEY(scope,job,page))""")
            db.execute("CREATE UNIQUE INDEX IF NOT EXISTS relay_one_assigned ON relay_pages(state) WHERE state='assigned'")
            if "request_id" not in {x[1] for x in db.execute("PRAGMA table_info(relay_pages)")}:
                db.execute("ALTER TABLE relay_pages ADD COLUMN request_id TEXT")
            db.execute("""CREATE UNIQUE INDEX IF NOT EXISTS relay_request
                       ON relay_pages(scope,request_id) WHERE request_id IS NOT NULL""")
            db.execute("CREATE TABLE IF NOT EXISTS relay_health(id INTEGER PRIMARY KEY CHECK(id=1),last_pull REAL NOT NULL)")

    def submit(self,scope,job,page,kind,data,request_id=None,*,require_idle=False):
        # Caller MUST be trusted server auth layer deriving scope, not browser input.
        task={"scope":scope,"job":job,"page":page,"kind":kind,"sha":digest(data),
              "delivery":secrets.token_hex(16),"image":base64.b64encode(data).decode("ascii")}
        source(task)
        if request_id is not None:
            ident(request_id)
        with self.tx() as db:
            old=db.execute("SELECT kind,sha,state,request_id FROM relay_pages WHERE scope=? AND job=? AND page=?",(scope,job,page)).fetchone()
            if old:
                if (old["kind"],old["sha"],old["request_id"])!=(kind,task["sha"],request_id):
                    raise ValueError("IDENTITY_CONFLICT")
                return old["state"]
            if require_idle:
                # Recheck capacity and heartbeat under the same write lock as admission.
                # A simultaneous browser cannot claim the same idle worker twice.
                heartbeat=db.execute("SELECT last_pull FROM relay_health WHERE id=1").fetchone()
                if not heartbeat or not 0<=time.time()-heartbeat[0]<=30 or db.execute("SELECT 1 FROM relay_pages WHERE state IN ('queued','assigned') LIMIT 1").fetchone():
                    raise RuntimeError("LOCAL_NOT_IDLE_OR_STALE")
            count,size=db.execute("SELECT count(*),coalesce(sum(length(image)+coalesce(length(result),?)),0) FROM relay_pages",(MAX_RESULT+2048,)).fetchone()
            if count>=MAX_QUEUE or size+len(data)+MAX_RESULT+2048>MAX_BYTES:
                raise RuntimeError("RELAY_CAPACITY")
            if request_id is not None and db.execute("SELECT 1 FROM relay_pages WHERE scope=? AND request_id=?",(scope,request_id)).fetchone():
                raise ValueError("REQUEST_ID_REUSED")
            db.execute("INSERT INTO relay_pages(scope,job,page,kind,sha,delivery,image,state,created,result,result_hash,request_id) VALUES(?,?,?,?,?,?,?,'queued',?,NULL,NULL,?)",
                (scope,job,page,kind,task["sha"],task["delivery"],data,time.time(),request_id))
            return "queued"

    def status(self,scope,job,page):
        # Caller MUST derive scope from current authenticated session.
        with self.tx() as db:
            r=db.execute("SELECT scope,job,page,kind,sha,delivery,state,result,result_hash,request_id FROM relay_pages WHERE scope=? AND job=? AND page=?",(scope,job,page)).fetchone()
            if not r:
                return None
            obj=dict(r)
            terminal=obj["state"] in ("complete","failed")
            if obj["state"] not in ("queued","assigned","complete","failed") or terminal!=(obj["result"] is not None) or terminal!=(obj["result_hash"] is not None):
                raise ValueError("STORED_RESULT_INTEGRITY")
            if terminal:
                try:
                    result=decode(obj["result"])
                    i=validate_result(result)
                    if any(obj[k]!=i[k] for k in i) or result["outcomeSha256"]!=obj["result_hash"] or result["outcome"]["state"]!=obj["state"]:
                        raise ValueError("RESULT_BINDING")
                except (ValueError,TypeError,KeyError,UnicodeError,RecursionError) as e:
                    raise ValueError("STORED_RESULT_INTEGRITY") from e
                obj["result"]=result
            return obj

    def health(self):
        with self.tx() as db:
            row=db.execute("SELECT last_pull FROM relay_health WHERE id=1").fetchone()
            active=db.execute("SELECT count(*) FROM relay_pages WHERE state IN ('queued','assigned')").fetchone()[0]
            return {"lastPull":row[0] if row else None,"active":active}

    def exchange(self,token,action,body):
        if not isinstance(token,str) or not hmac.compare_digest(token.encode("utf-8"),self._token.encode("ascii")):
            raise PermissionError("DEVICE_UNAUTHORIZED")
        if not isinstance(body,dict) or body.get("contract")!=WIRE or len(canonical(body))>MAX_WIRE:
            raise ValueError("INVALID_CONTRACT")
        if action=="pull":
            if body.get("model")!=MODEL:
                raise ValueError("MODEL_MISMATCH")
            with self.tx() as db:
                db.execute("INSERT INTO relay_health VALUES(1,?) ON CONFLICT(id) DO UPDATE SET last_pull=excluded.last_pull",(time.time(),))
                r=db.execute("SELECT * FROM relay_pages WHERE state='assigned'").fetchone()
                if r is None:
                    r=db.execute("SELECT * FROM relay_pages WHERE state='queued' ORDER BY created,scope,job,page LIMIT 1").fetchone()
                    if r is None:
                        return {"contract":WIRE,"task":None}
                    db.execute("UPDATE relay_pages SET state='assigned' WHERE delivery=?",(r["delivery"],))
                task={k:r[k] for k in ("scope","job","page","kind","sha","delivery")}
                task["image"]=base64.b64encode(r["image"]).decode("ascii")
                return {"contract":WIRE,"task":task}
        if action!="result":
            raise ValueError("INVALID_ACTION")
        i=validate_result(body)
        raw=canonical(body)
        with self.tx() as db:
            r=db.execute("SELECT * FROM relay_pages WHERE delivery=?",(i["delivery"],)).fetchone()
            if r is None or any(r[k]!=i[k] for k in i):
                raise ValueError("DELIVERY_MISMATCH")
            if r["state"]=="assigned":
                db.execute("UPDATE relay_pages SET state=?,result=?,result_hash=? WHERE delivery=?",
                    (body["outcome"]["state"],raw,body["outcomeSha256"],i["delivery"]))
            elif r["state"] not in ("complete","failed") or r["result"]!=raw:
                raise ValueError("RESULT_CONFLICT")
            # Identical retry returns the same acknowledgement.
            return {"contract":WIRE,"state":"accepted","delivery":i["delivery"],
                    "outcomeSha256":body["outcomeSha256"]}
