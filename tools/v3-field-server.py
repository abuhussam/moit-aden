"""Local owner-only transport for the fixed Apps Script deployment, never a general proxy."""
import http.server, urllib.request, urllib.error, urllib.parse, ssl, socket, json, re, threading, webbrowser, sys, hashlib, base64
from pathlib import Path
from functools import partial
ROOT = Path(__file__).resolve().parent
HOST, PORT = "127.0.0.1", 8765
ORIGIN = f"http://{HOST}:{PORT}"
MAX_BODY = 64 * 1024 * 1024
MAX_RESPONSE = 64 * 1024 * 1024

class Redirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        u = urllib.parse.urlsplit(newurl)
        if code not in (301, 302, 303) or u.scheme != "https" or u.hostname != "script.googleusercontent.com" or u.username or u.password or u.port not in (None, 443):
            raise urllib.error.HTTPError(req.full_url, 502, "restricted redirect", headers, fp)
        return urllib.request.Request(newurl, headers={"Accept": "application/json"}, method="GET")

def endpoint_from_html(html):
    urls = re.findall(r'<meta name="moit-v54-production-endpoint" content="(https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec)"\s*/?>', html)
    if len(urls) != 1:
        raise ValueError("Invalid production endpoint metadata")
    return urls[0]

def send_upstream(endpoint, payload):
    opener = urllib.request.build_opener(Redirect(), urllib.request.HTTPSHandler(context=ssl.create_default_context()))
    req = urllib.request.Request(endpoint, data=payload, headers={"Content-Type":"text/plain;charset=utf-8","Accept":"application/json"}, method="POST")
    try:
        with opener.open(req, timeout=40) as res:
            raw = res.read(MAX_RESPONSE+1)
            if len(raw)>MAX_RESPONSE:
                return 502, {"status":"error","code":"FIELD_RESPONSE_LIMIT"}
            try:
                obj=json.loads(raw)
                if not isinstance(obj,dict):
                    raise ValueError("invalid object")
            except (ValueError, UnicodeError):
                return 502, {"status":"error","code":"FIELD_NON_JSON"}
            return res.status,obj
    except urllib.error.HTTPError as e:
        return 502, {"status":"error","code":"FIELD_UPSTREAM_HTTP","httpStatus":e.code}
    except (urllib.error.URLError, OSError, TimeoutError) as e:
        cause=getattr(e,"reason",e)
        code="FIELD_DNS" if isinstance(cause,socket.gaierror) else "FIELD_TLS" if isinstance(cause,ssl.SSLError) else "FIELD_TIMEOUT" if isinstance(cause,TimeoutError) else "FIELD_NETWORK"
        return 502, {"status":"error","code":code}

class Handler(http.server.SimpleHTTPRequestHandler):
    endpoint = None
    transport = staticmethod(send_upstream)
    def guess_type(self, path):
        # Windows registry MIME mappings must not affect verified runtime.
        ext=Path(urllib.parse.urlsplit(path).path).suffix.lower()
        exact={".js":"application/javascript",".html":"text/html; charset=utf-8",".json":"application/json; charset=utf-8",".png":"image/png",".css":"text/css; charset=utf-8"}
        return exact[ext] if ext in exact else super().guess_type(path)
    def log_message(self, fmt, *args):
        # Do not log request bodies, redirect URLs, credentials or query strings.
        pass
    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        super().end_headers()
    def reply(self,status,obj):
        raw=json.dumps(obj,ensure_ascii=False,separators=(",",":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type","application/json; charset=utf-8")
        self.send_header("Content-Length",str(len(raw)))
        self.end_headers()
        try: self.wfile.write(raw)
        except (BrokenPipeError,ConnectionResetError): pass
    def valid_host(self):
        return self.headers.get("Host")==f"{HOST}:{PORT}"
    def do_GET(self):
        if not self.valid_host(): return self.reply(403,{"status":"error","code":"FIELD_HOST"})
        if self.path=="/__moit_field_health":
            return self.reply(200,{"status":"success","mode":"connected-field-v3","cloudVerified":False})
        if self.path.startswith("/__moit_field_cloud"):
            return self.reply(405,{"status":"error","code":"FIELD_METHOD"})
        return super().do_GET()
    def do_POST(self):
        if self.path!="/__moit_field_cloud": return self.reply(404,{"status":"error","code":"FIELD_ROUTE"})
        if not self.valid_host() or self.headers.get("Origin")!=ORIGIN or self.headers.get("X-MOIT-Field")!="v3":
            return self.reply(403,{"status":"error","code":"FIELD_ORIGIN"})
        if self.headers.get("Transfer-Encoding") or not self.headers.get("Content-Type","").lower().startswith("text/plain"):
            return self.reply(400,{"status":"error","code":"FIELD_CONTENT_TYPE"})
        try:
            n=int(self.headers.get("Content-Length","-1"))
            if not 0<n<=MAX_BODY: raise ValueError()
        except ValueError:
            return self.reply(413,{"status":"error","code":"FIELD_BODY_LIMIT"})
        self.connection.settimeout(45)
        try:
            payload=self.rfile.read(n)
            obj=json.loads(payload)
            if len(payload)!=n or not isinstance(obj,dict) or not isinstance(obj.get("action"),str) or not obj["action"]:
                raise ValueError()
        except (ValueError,UnicodeError,OSError):
            return self.reply(400,{"status":"error","code":"FIELD_INVALID_REQUEST"})
        # The original server remains the authority for every read/write and PIN.
        # A request is dispatched exactly once; no automatic retry or fallback.
        status,result=self.transport(self.endpoint,payload)
        print("Apps Script request:", status, result.get("code","RESPONSE"),flush=True)
        return self.reply(status,result)

CORE = {"index.html","ops.html","analytics-v54.js","hybrid-v54.js","closure-v54.js","auto-update-v54.js","ai-client-v54.7.js","manifest.json","manifest-ops.json","icon-192.png","icon-512.png"}
def verify_bundle(root):
    m=json.loads((root/"moit-build.json").read_text(encoding="utf-8"))
    if not re.fullmatch(r"[a-f0-9]{16}",m.get("id","")) or set(m.get("files",{}))!=CORE:
        raise ValueError("FIELD_MANIFEST_INVALID")
    for name,digest in m["files"].items():
        if not re.fullmatch(r"[a-f0-9]{64}",digest) or hashlib.sha256((root/name).read_bytes()).hexdigest()!=digest:
            raise ValueError("FIELD_ASSET_HASH_MISMATCH: "+name)
    for name in ("index.html","ops.html"):
        html=(root/name).read_bytes().decode("utf-8")
        # Prove each local script's generation and SRI digest, not just the outer ZIP.
        tags=re.findall(r'<script data-moit-field-module="([a-zA-Z0-9.-]+\.js)" data-moit-field-sha256="([a-f0-9]{64})">([\s\S]*?)</script>',html)
        required={"analytics-v54.js","closure-v54.js","auto-update-v54.js","ai-client-v54.7.js"}
        if name=="ops.html": required.add("hybrid-v54.js")
        if len(tags)!=len(required) or {n for n,_,_ in tags}!=required:
            raise ValueError("FIELD_REQUIRED_SCRIPT_MISSING: "+name)
        for asset,digest,source in tags:
            # read_text uses universal newline handling; preserve exact bytes.
            if digest!=m["files"][asset] or hashlib.sha256(source.encode("utf-8")).hexdigest()!=digest:
                raise ValueError("FIELD_EMBEDDED_SCRIPT_INTEGRITY: "+asset)
    if not (root/"sw.js").is_file():
        raise ValueError("FIELD_WORKER_MISSING")
    # Verify ancillary assets including the worker and launcher on Windows.
    # The archive hash must also be checked independently before running.
    listed=set()
    for entry in (root/"FILES_SHA256.txt").read_text(encoding="utf-8").splitlines():
        match=re.fullmatch(r"([0-9a-f]{64})  ([A-Za-z0-9_.-]+)",entry)
        if not match or match[2] in listed:
            raise ValueError("FIELD_LIST_INVALID")
        digest,name=match.groups()
        target=root/name
        if not target.is_file() or target.is_symlink() or hashlib.sha256(target.read_bytes()).hexdigest()!=digest:
            raise ValueError("FIELD_ASSET_HASH_MISMATCH: "+name)
        listed.add(name)
    if not (CORE | {"sw.js","moit-build.json","START_FIELD.py","SOURCE_SHA.txt","QUALIFICATION_STATUS.json","START_PREVIEW.bat"}).issubset(listed):
        raise ValueError("FIELD_LIST_INCOMPLETE")
    return m["id"]

def main():
    try:
        build=verify_bundle(ROOT)
        Handler.endpoint=endpoint_from_html((ROOT/"index.html").read_text(encoding="utf-8"))
    except (OSError,ValueError,KeyError,TypeError) as e:
        print("FIELD_STARTUP_BLOCKED: "+str(e),flush=True)
        print("Extract the complete ZIP into a new directory. Existing browser data was not touched.",flush=True)
        return 1
    print("Verified package build: "+build,flush=True)
    if "--verify-only" in sys.argv: return 0
    try:
        server=http.server.ThreadingHTTPServer((HOST,PORT),partial(Handler,directory=str(ROOT)))
    except OSError:
        print("Port 8765 is already in use. Close the old preview server, then run again. No browser opened.")
        return 1
    print("MOIT V3 CONNECTED CLOUD FIELD. Real authorized actions reach production.",flush=True)
    print(ORIGIN+"/index.html?v3Primary=1",flush=True)
    if "--no-browser" not in sys.argv:
        threading.Timer(.5,lambda:webbrowser.open(ORIGIN+"/index.html?v3Primary=1")).start()
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
    return 0
if __name__=="__main__": sys.exit(main())
