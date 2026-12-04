"""Real TLS on loopback; generated certificate and synthetic source only."""
import io
import json
import ssl
import subprocess
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from wsgiref.simple_server import make_server, WSGIRequestHandler
from bridge import Bridge, HTTPS, WIRE, MODEL, MAX_WIRE
from relay import Relay
from relay_http import make_app
from worker import Queue
from test_worker import PNG, S, K, model
from test_bridge import TOKEN

class Quiet(WSGIRequestHandler):
    def get_environ(self):
        env=super().get_environ()
        # WSGI SimpleHandler recomputes url_scheme via guess_scheme from HTTPS.
        # This handler is used exclusively on the TLS-wrapped loopback socket.
        env["HTTPS"]="on"
        return env
    def log_message(self,*args):
        pass

class RealTLS(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        cls.folder=Path(cls.tmp.name)
        cls.cert=cls.folder/"cert.pem"
        key=cls.folder/"key.pem"
        subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes",
            "-keyout",str(key),"-out",str(cls.cert),"-days","1","-subj","/CN=localhost",
            "-addext","subjectAltName=DNS:localhost"],check=True,capture_output=True)
        cls.relay=Relay(cls.folder/"relay.db",TOKEN)
        cls.server=make_server("127.0.0.1",0,make_app(cls.relay),handler_class=Quiet)
        ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.minimum_version=ssl.TLSVersion.TLSv1_2
        ctx.load_cert_chain(cls.cert,key)
        cls.server.socket=ctx.wrap_socket(cls.server.socket,server_side=True)
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True)
        cls.thread.start()
        cls.endpoint="https://localhost:"+str(cls.server.server_port)
    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=5)
        cls.tmp.cleanup()
    def test_end_to_end_real_https(self):
        self.relay.submit(S,"tls-job","p1",K,PNG)
        q=Queue(self.folder/"worker.db")
        bridge=Bridge(q,HTTPS(self.endpoint,TOKEN,cafile=str(self.cert)),model)
        self.assertEqual(bridge.tick(),"complete")
        self.assertEqual(bridge.tick(),"idle")
        self.assertEqual(self.relay.status(S,"tls-job","p1")["state"],"complete")
    def test_reject_untrusted_certificate(self):
        with self.assertRaises(urllib.error.URLError):
            HTTPS(self.endpoint,TOKEN)("pull",{"contract":WIRE,"model":MODEL})
    def test_reject_invalid_device(self):
        with self.assertRaises(urllib.error.HTTPError) as exc:
            HTTPS(self.endpoint,"B"*43,cafile=str(self.cert))("pull",{"contract":WIRE,"model":MODEL})
        self.assertEqual(exc.exception.code,401)
    def test_reject_wrong_hostname(self):
        with self.assertRaises(urllib.error.URLError):
            HTTPS(self.endpoint.replace("localhost","127.0.0.1"),TOKEN,cafile=str(self.cert))("pull",{"contract":WIRE,"model":MODEL})

class HTTPContract(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.app=make_app(Relay(Path(self.tmp.name)/"relay.db",TOKEN))
    def tearDown(self):
        self.tmp.cleanup()
    def request(self,**changes):
        raw=b'{"contract":"'+WIRE.encode()+b'","model":"'+MODEL.encode()+b'"}'
        env={"PATH_INFO":"/v56/pull","REQUEST_METHOD":"POST","HTTP_AUTHORIZATION":"Bearer "+TOKEN,
             "wsgi.url_scheme":"https","CONTENT_TYPE":"application/json","CONTENT_LENGTH":str(len(raw)),
             "wsgi.input":io.BytesIO(raw)}
        env.update(changes)
        out=[]
        body=b"".join(self.app(env,lambda status,headers:out.append((status,dict(headers)))))
        self.assertEqual(out[0][1]["Cache-Control"],"no-store")
        return out[0][0],json.loads(body)
    def test_oversize_before_read(self):
        self.assertTrue(self.request(CONTENT_LENGTH=str(MAX_WIRE+1),**{"wsgi.input":None})[0].startswith("413"))
    def test_unauthorized_before_read(self):
        self.assertTrue(self.request(HTTP_AUTHORIZATION="Bearer wrong",**{"wsgi.input":None})[0].startswith("401"))
    def test_plain_http(self):
        self.assertTrue(self.request(**{"wsgi.url_scheme":"http"})[0].startswith("403"))
    def test_bad_method_and_path(self):
        self.assertTrue(self.request(REQUEST_METHOD="GET")[0].startswith("405"))
        self.assertTrue(self.request(PATH_INFO="/submit")[0].startswith("404"))
    def test_incomplete_body(self):
        self.assertTrue(self.request(CONTENT_LENGTH="999")[0].startswith("400"))
    def test_encoded_body_rejected(self):
        self.assertTrue(self.request(HTTP_TRANSFER_ENCODING="chunked")[0].startswith("400"))

if __name__=="__main__":
    unittest.main(verbosity=2)
