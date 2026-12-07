"""Outbound HTTPS worker; no inbound port and no browser credentials.
Pilot contract: a single provisioned device per relay, a dedicated local Queue.
"""
import argparse
import base64
import binascii
import json
import os
import re
import ssl
import time
import urllib.request
from urllib.parse import urlsplit
from worker import (Queue, Paddle, process_one, canonical, digest, ident,
                    image_type, SCOPES, KINDS, MODEL, CONTRACT, MAX_IMAGE, MAX_RESULT)

WIRE = "moit-local-bridge-v1"
MAX_WIRE = ((MAX_IMAGE+2)//3)*4 + 8192

def strict_object(pairs):
    obj = {}
    for k,v in pairs:
        if k in obj:
            raise ValueError("DUPLICATE_JSON_KEY")
        obj[k] = v
    return obj

def decode(raw):
    return json.loads(raw, object_pairs_hook=strict_object,
                      parse_constant=lambda _: (_ for _ in ()).throw(ValueError("INVALID_NUMBER")))

def identity(task):
    if not isinstance(task,dict) or task.get("scope") not in SCOPES or task.get("kind") not in KINDS:
        raise ValueError("INVALID_TASK")
    for field in ("job","page","delivery"):
        ident(task.get(field))
    sha=task.get("sha")
    if not isinstance(sha,str) or not re.fullmatch(r"[0-9a-f]{64}",sha):
        raise ValueError("INVALID_HASH")
    return {k:task[k] for k in ("scope","job","page","kind","sha","delivery")}

def source(task):
    identity(task)
    raw=task.get("image")
    if not isinstance(raw,str) or len(raw)>((MAX_IMAGE+2)//3)*4:
        raise ValueError("IMAGE_LIMIT")
    try:
        data=base64.b64decode(raw,validate=True)
    except (binascii.Error, ValueError) as e:
        raise ValueError("INVALID_BASE64") from e
    image_type(data)
    if digest(data)!=task["sha"]:
        raise ValueError("SOURCE_HASH_MISMATCH")
    return data

def result_envelope(task, status):
    ident_data=identity(task)
    if status["state"] not in ("complete","failed"):
        raise ValueError("NONTERMINAL_RESULT")
    if any(status[k]!=ident_data[k] for k in ("scope","job","page","kind","sha")):
        raise ValueError("RESULT_IDENTITY_MISMATCH")
    outcome={"state":status["state"],"attempt":status["attempt"],
             "receipt":status["receipt"],"error":status["error"]}
    return {"contract":WIRE,**ident_data,"outcome":outcome,"outcomeSha256":digest(canonical(outcome))}

def validate_result(data):
    ident_data=identity(data)
    if data.get("contract")!=WIRE:
        raise ValueError("CONTRACT_MISMATCH")
    outcome=data.get("outcome")
    if not isinstance(outcome,dict) or set(outcome)!={"state","attempt","receipt","error"}:
        raise ValueError("INVALID_OUTCOME")
    raw=canonical(outcome)
    if len(raw)>MAX_RESULT+1024 or digest(raw)!=data.get("outcomeSha256"):
        raise ValueError("OUTCOME_HASH_OR_SIZE")
    n=outcome["attempt"]
    if type(n) is not int or n<1:
        raise ValueError("INVALID_ATTEMPT")
    r=outcome["receipt"]
    if outcome["state"]=="complete":
        if not isinstance(r,dict) or outcome["error"] is not None:
            raise ValueError("INVALID_RECEIPT")
        expected={"contract":CONTRACT,"model":MODEL,"reviewRequired":True,
                  "attempt":n,"sourceSha256":ident_data["sha"],
                  **{k:ident_data[k] for k in ("scope","job","page","kind")}}
        if any(r.get(k)!=v for k,v in expected.items()):
            raise ValueError("RECEIPT_IDENTITY_MISMATCH")
        if len(canonical(r))>MAX_RESULT or not isinstance(r.get("blocks"),list) or not r["blocks"]:
            raise ValueError("INVALID_BLOCKS")
        for i,b in enumerate(r["blocks"]):
            if not isinstance(b,dict) or b.get("ordinal")!=i or not isinstance(b.get("label"),str) or not isinstance(b.get("content"),str):
                raise ValueError("INVALID_BLOCK")
        if not any(b["content"].strip() for b in r["blocks"]):
            raise ValueError("EMPTY_EXTRACTION")
    elif outcome["state"]=="failed":
        if r is not None or outcome["error"]!="LOCAL_INFERENCE_FAILED":
            raise ValueError("INVALID_FAILURE")
    else:
        raise ValueError("INVALID_STATE")
    return ident_data

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args,**kwargs):
        return None

class HTTPS:
    def __init__(self, endpoint, token, *, cafile=None):
        u=urlsplit(endpoint)
        if (u.scheme!="https" or not u.hostname or u.username or u.password
                or u.query or u.fragment or u.path not in ("","/")):
            raise ValueError("HTTPS_ORIGIN_REQUIRED")
        if not isinstance(token,str) or not re.fullmatch(r"[A-Za-z0-9_-]{43,128}",token):
            raise ValueError("INVALID_DEVICE_TOKEN")
        self.endpoint=endpoint.rstrip("/")
        self.token=token
        # Disable ambient proxy routing and credential forwarding on redirects.
        context=ssl.create_default_context(cafile=cafile)
        context.minimum_version=ssl.TLSVersion.TLSv1_2
        self.opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect(),
                                                urllib.request.HTTPSHandler(context=context))
    def __call__(self, action, body):
        if action not in ("pull","result"):
            raise ValueError("INVALID_ACTION")
        raw=canonical(body)
        if len(raw)>MAX_WIRE:
            raise ValueError("WIRE_LIMIT")
        request=urllib.request.Request(self.endpoint+"/v56/"+action,data=raw,
            headers={"Authorization":"Bearer "+self.token,"Content-Type":"application/json",
                     "Accept":"application/json"},method="POST")
        with self.opener.open(request,timeout=30) as response:
            if response.status!=200 or response.headers.get_content_type()!="application/json":
                raise ValueError("INVALID_RESPONSE")
            data=response.read(MAX_WIRE+1)
        if len(data)>MAX_WIRE:
            raise ValueError("WIRE_LIMIT")
        return decode(data)

class Bridge:
    def __init__(self,queue,transport,predictor):
        self.queue,self.transport,self.predictor=queue,transport,predictor
    def tick(self):
        reply=self.transport("pull",{"contract":WIRE,"model":MODEL})
        if not isinstance(reply,dict) or reply.get("contract")!=WIRE or "task" not in reply:
            raise ValueError("INVALID_PULL")
        task=reply["task"]
        if task is None:
            return "idle"
        data=source(task)
        i=identity(task)
        self.queue.submit(i["scope"],i["job"],i["page"],i["kind"],data,i["sha"])
        key=(i["scope"],i["job"],i["page"])
        status=self.queue.status(*key)
        if status["state"]=="queued":
            # Bridge database is dedicated to this relay; use the existing single-worker lock.
            process_one(self.queue,self.predictor)
            status=self.queue.status(*key)
        if status["state"] in ("queued","running"):
            return "pending"
        if status["state"]=="purged":
            raise RuntimeError("LOCAL_RECEIPT_RETIRED")
        result=result_envelope(task,status)
        validate_result(result)
        ack=self.transport("result",result)
        if not isinstance(ack,dict) or any(ack.get(k)!=v for k,v in
            {"contract":WIRE,"state":"accepted","delivery":i["delivery"],
             "outcomeSha256":result["outcomeSha256"]}.items()):
            raise ValueError("ACK_MISMATCH")
        # Do not auto-purge. Receipt survives lost ACK/restart and remains auditable.
        return status["state"]

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--db",required=True)
    p.add_argument("--endpoint",required=True)
    p.add_argument("--device",default="cpu")
    p.add_argument("--once",action="store_true")
    args=p.parse_args()
    token=os.environ.get("MOIT_LOCAL_AI_DEVICE_TOKEN","")
    bridge=Bridge(Queue(args.db),HTTPS(args.endpoint,token),Paddle(args.device))
    delay=2
    while True:
        try:
            state=bridge.tick()
            print(state,flush=True)
            delay=10 if state in ("idle","pending") else 2
        except Exception:
            # No exception details: may contain URL credentials or document payload.
            print("BRIDGE_HOLD_OR_NETWORK_ERROR",flush=True)
            if args.once:
                raise SystemExit(1)
            delay=min(120,max(5,delay*2))
        if args.once:
            return
        time.sleep(delay)
if __name__=="__main__":
    main()
