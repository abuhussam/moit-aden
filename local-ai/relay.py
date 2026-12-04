"""Reference relay for qualification, not a deployed Firebase/GAS replacement.
Trusted server-side submit/status methods; worker-only pull/result transport.
No public listener. The hosting/auth adapter must be explicitly approved.
"""
import base64
import hmac
import re
import secrets
import time
from worker import Queue, canonical, digest, MAX_RESULT, MAX_QUEUE, MAX_BYTES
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

    def submit(self,scope,job,page,kind,data):
        # Caller MUST be trusted server auth layer deriving scope, not browser input.
        task={"scope":scope,"job":job,"page":page,"kind":kind,"sha":digest(data),
              "delivery":secrets.token_hex(16),"image":base64.b64encode(data).decode("ascii")}
        source(task)
        with self.tx() as db:
            old=db.execute("SELECT kind,sha,state FROM relay_pages WHERE scope=? AND job=? AND page=?",(scope,job,page)).fetchone()
            if old:
                if (old["kind"],old["sha"])!=(kind,task["sha"]):
                    raise ValueError("IDENTITY_CONFLICT")
                return old["state"]
            count,size=db.execute("SELECT count(*),coalesce(sum(length(image)+coalesce(length(result),?)),0) FROM relay_pages",(MAX_RESULT+2048,)).fetchone()
            if count>=MAX_QUEUE or size+len(data)+MAX_RESULT+2048>MAX_BYTES:
                raise RuntimeError("RELAY_CAPACITY")
            db.execute("INSERT INTO relay_pages VALUES(?,?,?,?,?,?,?,'queued',?,NULL,NULL)",
                (scope,job,page,kind,task["sha"],task["delivery"],data,time.time()))
            return "queued"

    def status(self,scope,job,page):
        # Caller MUST derive scope from current authenticated session.
        with self.tx() as db:
            r=db.execute("SELECT scope,job,page,kind,sha,state,result,result_hash FROM relay_pages WHERE scope=? AND job=? AND page=?",(scope,job,page)).fetchone()
            if not r:
                return None
            obj=dict(r)
            if obj["result"] is not None:
                obj["result"]=decode(obj["result"])
            return obj

    def exchange(self,token,action,body):
        if not isinstance(token,str) or not hmac.compare_digest(token.encode("utf-8"),self._token.encode("ascii")):
            raise PermissionError("DEVICE_UNAUTHORIZED")
        if not isinstance(body,dict) or body.get("contract")!=WIRE or len(canonical(body))>MAX_WIRE:
            raise ValueError("INVALID_CONTRACT")
        if action=="pull":
            if body.get("model")!=MODEL:
                raise ValueError("MODEL_MISMATCH")
            with self.tx() as db:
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
