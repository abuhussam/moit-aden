"""Worker-only WSGI adapter. No browser submission/status endpoints.
For isolated lab bind loopback only; public deployment needs hardened hosting.
"""
import hmac
from bridge import WIRE, MAX_WIRE, decode
from worker import canonical

def make_app(relay):
    def app(env,start):
        def reply(status,body):
            raw=canonical(body)
            start(status,[("Content-Type","application/json"),("Content-Length",str(len(raw))),
                          ("Cache-Control","no-store"),("X-Content-Type-Options","nosniff")])
            return [raw]
        def error(status,code):
            return reply(status,{"contract":WIRE,"error":code})
        path=env.get("PATH_INFO")
        if path not in ("/v56/pull","/v56/result") or env.get("QUERY_STRING"):
            return error("404 Not Found","NOT_FOUND")
        if env.get("REQUEST_METHOD")!="POST":
            return error("405 Method Not Allowed","METHOD")
        auth=env.get("HTTP_AUTHORIZATION","")
        # Reject unauthorized body before reading it.
        if not isinstance(auth,str) or not auth.startswith("Bearer ") or len(auth)>135 or not hmac.compare_digest(auth[7:].encode("utf-8"),relay._token.encode("ascii")):
            return error("401 Unauthorized","DEVICE_UNAUTHORIZED")
        if env.get("wsgi.url_scheme")!="https":
            return error("403 Forbidden","HTTPS_REQUIRED")
        if env.get("HTTP_TRANSFER_ENCODING") or env.get("HTTP_CONTENT_ENCODING"):
            return error("400 Bad Request","UNSUPPORTED_ENCODING")
        if env.get("CONTENT_TYPE","").split(";")[0].strip().lower()!="application/json":
            return error("415 Unsupported Media Type","CONTENT_TYPE")
        n=env.get("CONTENT_LENGTH","")
        if not isinstance(n,str) or not n.isascii() or not n.isdecimal() or len(n)>10:
            return error("411 Length Required","LENGTH_REQUIRED")
        n=int(n)
        if not 0<n<=MAX_WIRE:
            return error("413 Payload Too Large","WIRE_LIMIT")
        try:
            raw=env["wsgi.input"].read(n)
            if len(raw)!=n:
                return error("400 Bad Request","INCOMPLETE_BODY")
            data=decode(raw)
            result=relay.exchange(auth[7:],path.rsplit("/",1)[1],data)
            return reply("200 OK",result)
        except PermissionError:
            return error("401 Unauthorized","DEVICE_UNAUTHORIZED")
        except (ValueError,TypeError,KeyError,UnicodeError,RecursionError):
            return error("400 Bad Request","INVALID_REQUEST")
        except Exception:
            return error("503 Service Unavailable","RELAY_HOLD")
    return app
