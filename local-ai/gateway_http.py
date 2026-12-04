"""Opt-in HTTPS application adapter for the existing Gateway.
No listener, no CORS, no credential provisioning. The host supplies a trusted
session resolver for server-issued bearer sessions; the worker device token is
not a user credential. Host TLS, rate limits and live resolver remain gates.
"""
import base64
import binascii
from bridge import MAX_WIRE, decode
from gateway import CONTRACT
from worker import canonical

IDENTITY={"scope","kind","jobId","pageId","requestId","sourceHash"}
PATHS={"/v56/capability","/v56/submit","/v56/status"}

def make_gateway_app(gateway):
    def app(env,start):
        def reply(status,body):
            raw=canonical(body)
            start(status,[("Content-Type","application/json"),("Content-Length",str(len(raw))),
                          ("Cache-Control","no-store"),("X-Content-Type-Options","nosniff")])
            return [raw]
        def err(status,code):
            return reply(status,{"contract":CONTRACT,"error":code})
        path=env.get("PATH_INFO")
        if path not in PATHS or env.get("QUERY_STRING"):
            return err("404 Not Found","NOT_FOUND")
        if env.get("REQUEST_METHOD")!="POST":
            return err("405 Method Not Allowed","METHOD")
        if env.get("wsgi.url_scheme")!="https":
            return err("403 Forbidden","HTTPS_REQUIRED")
        auth=env.get("HTTP_AUTHORIZATION","")
        if not isinstance(auth,str) or not auth.startswith("Bearer ") or not 1<=len(auth[7:])<=2048 or not auth[7:].isascii() or any(not 33<=ord(c)<=126 for c in auth[7:]):
            return err("401 Unauthorized","AUTH_REQUIRED")
        session=auth[7:]
        try:
            # Authenticate before consuming the potentially large request body.
            actor=gateway.resolve_session(session)
            if not isinstance(actor,dict) or actor.get("authenticated") is not True:
                return err("401 Unauthorized","AUTH_REQUIRED")
        except Exception:
            return err("503 Service Unavailable","AUTH_UNAVAILABLE")
        if env.get("HTTP_TRANSFER_ENCODING") or env.get("HTTP_CONTENT_ENCODING"):
            return err("400 Bad Request","UNSUPPORTED_ENCODING")
        if env.get("CONTENT_TYPE","").split(";")[0].strip().lower()!="application/json":
            return err("415 Unsupported Media Type","CONTENT_TYPE")
        n=env.get("CONTENT_LENGTH","")
        if not isinstance(n,str) or not n.isascii() or not n.isdecimal() or len(n)>10:
            return err("411 Length Required","LENGTH_REQUIRED")
        n=int(n)
        if not 0<n<=(MAX_WIRE if path=="/v56/submit" else 8192):
            return err("413 Payload Too Large","WIRE_LIMIT")
        try:
            raw=env["wsgi.input"].read(n)
            if len(raw)!=n:
                return err("400 Bad Request","INCOMPLETE_BODY")
            data=decode(raw)
            fields={"kind"} if path=="/v56/capability" else IDENTITY|({"image"} if path=="/v56/submit" else set())
            if not isinstance(data,dict) or set(data)!=fields:
                return err("400 Bad Request","INVALID_REQUEST")
            if path=="/v56/capability":
                result=gateway.capability(session,data["kind"])
            elif path=="/v56/status":
                result=gateway.status(session,data)
            else:
                # Recheck authenticated scope before decoding image.
                gateway.identity(session,{k:data[k] for k in IDENTITY})
                image=data.pop("image")
                if not isinstance(image,str):
                    return err("400 Bad Request","INVALID_REQUEST")
                result=gateway.submit(session,data,base64.b64decode(image,validate=True))
            return reply("200 OK",result)
        except PermissionError:
            return err("403 Forbidden","AUTH_OR_SCOPE_REQUIRED")
        except (ValueError,TypeError,KeyError,UnicodeError,RecursionError,binascii.Error):
            return err("400 Bad Request","INVALID_OR_UNVERIFIED_REQUEST")
        except Exception:
            # Do not leak session, document content or backend exceptions.
            return err("503 Service Unavailable","GATEWAY_HOLD")
    return app
