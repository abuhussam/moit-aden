"""Trusted, server-side pilot gateway over the durable reference relay.
No public listener. Auth resolver and verified qualification registry are
injected by the server, never derived from request fields. Disabled by default.
"""
import re
import time
from worker import SCOPES, KINDS, MODEL, digest, ident, image_type

CONTRACT="moit-hybrid-gateway-v1"
HEX=re.compile(r"[0-9a-f]{64}")
FRESH_MS=30000

class Gateway:
    def __init__(self,relay,resolve_session,verified_qualification=lambda:None,clock=lambda:int(time.time()*1000)):
        self.relay=relay
        self.resolve_session=resolve_session
        self.verified_qualification=verified_qualification
        self.clock=clock

    def scope(self,session,kind):
        # Resolver must be the existing server's authenticated session registry.
        actor=self.resolve_session(session)
        allowed=actor.get("publicKinds") if isinstance(actor,dict) else None
        if not isinstance(actor,dict) or actor.get("scope") not in SCOPES or actor.get("authenticated") is not True or kind not in KINDS or not isinstance(allowed,(tuple,list)) or kind not in allowed:
            raise PermissionError("AUTH_OR_PUBLIC_ROUTE_REQUIRED")
        return actor["scope"]

    def capability(self,session,kind):
        scope=self.scope(session,kind)
        now=self.clock()
        evidence=self.verified_qualification()
        q=evidence if isinstance(evidence,dict) else {}
        proof=q.get("qualificationHash")
        kinds=q.get("qualifiedKinds")
        eligible=(q.get("enabled") is True and q.get("model")==MODEL and q.get("freeOnly") is True
                  and q.get("qualificationState")=="PASS" and isinstance(proof,str) and bool(HEX.fullmatch(proof))
                  and isinstance(kinds,(tuple,list)) and all(k in KINDS for k in kinds)
                  and kind in kinds and type(q.get("validUntil")) is int and q["validUntil"]>now)
        health=self.relay.health()
        last=health["lastPull"]
        live=last is not None and 0<=now-int(last*1000)<=FRESH_MS and health["active"]==0
        return {"contract":CONTRACT,"scope":scope,"model":MODEL,"enabled":bool(eligible),
                "freeOnly":bool(eligible),"ready":bool(eligible and live),
                "qualificationState":"PASS" if eligible else "HOLD",
                "qualificationHash":proof if eligible else None,
                "qualifiedKinds":list(kinds) if eligible else [],
                "observedAt":now,"expiresAt":min(now+FRESH_MS,q["validUntil"]) if eligible else now}

    def identity(self,session,request):
        if not isinstance(request,dict):
            raise ValueError("INVALID_REQUEST")
        kind=request.get("kind")
        scope=self.scope(session,kind)
        if request.get("scope")!=scope:
            raise PermissionError("SCOPE_MISMATCH")
        for key in ("jobId","pageId","requestId"):
            ident(request.get(key))
        if not request["requestId"].startswith("LOCAL-"):
            raise ValueError("LOCAL_REQUEST_REQUIRED")
        sha=request.get("sourceHash")
        if not isinstance(sha,str) or not HEX.fullmatch(sha):
            raise ValueError("INVALID_HASH")
        return {k:request[k] for k in ("scope","kind","jobId","pageId","requestId","sourceHash")}

    def bound(self,i,row):
        if row is None:
            return False
        if (row["request_id"],row["kind"],row["sha"])!=(i["requestId"],i["kind"],i["sourceHash"]):
            raise ValueError("IDENTITY_CONFLICT")
        return True

    def status(self,session,request):
        i=self.identity(session,request)
        row=self.relay.status(i["scope"],i["jobId"],i["pageId"])
        response={"contract":CONTRACT,"model":MODEL,**i,"state":"unknown"}
        if not self.bound(i,row):
            return response
        response["state"]={"queued":"pending","assigned":"running","complete":"complete","failed":"failed"}[row["state"]]
        if row["state"]=="complete":
            response["receipt"]=row["result"]["outcome"]["receipt"]
        return response

    def submit(self,session,request,data):
        i=self.identity(session,request)
        image_type(data)
        if digest(data)!=i["sourceHash"]:
            raise ValueError("SOURCE_HASH_MISMATCH")
        row=self.relay.status(i["scope"],i["jobId"],i["pageId"])
        if self.bound(i,row):
            return self.status(session,request)
        if not self.capability(session,i["kind"])["ready"]:
            # Fail closed: neither the browser's capability nor user fields authorize admission.
            raise RuntimeError("LOCAL_NOT_QUALIFIED_OR_READY")
        self.relay.submit(i["scope"],i["jobId"],i["pageId"],i["kind"],data,request_id=i["requestId"],require_idle=True)
        return self.status(session,request)
