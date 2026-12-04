"""Phase 6: real loopback HTTPS from authenticated gateway to durable worker.
Synthetic sessions, images and predictor only; no model, cloud or production.
"""
import base64
import json
import ssl
import subprocess
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from wsgiref.simple_server import make_server
from bridge import Bridge, HTTPS, MODEL, NoRedirect
from gateway import Gateway
from gateway_http import make_gateway_app
from relay import Relay
from relay_http import make_app
from worker import Queue, SCOPES, KINDS, canonical, digest
from test_worker import PNG, model
from test_bridge import TOKEN
from test_relay_https import Quiet

class FullIntegration(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path=Path(self.tmp.name)
        self.relay=Relay(self.path/"relay.db",TOKEN)
        self.sessions={"session-"+str(i):{"authenticated":True,"scope":scope,"publicKinds":list(KINDS)} for i,scope in enumerate(SCOPES)}
        self.proof={"enabled":True,"model":MODEL,"freeOnly":True,"qualificationState":"PASS",
                    "qualificationHash":"a"*64,"qualifiedKinds":list(KINDS),"validUntil":int(time.time()*1000)+120000}
        self.gateway=Gateway(self.relay,self.sessions.get,lambda:self.proof)
        gateway_app=make_gateway_app(self.gateway)
        def app(env,start):
            if env.get("PATH_INFO") in ("/v56/pull","/v56/result"):
                return make_app(self.relay)(env,start)
            return gateway_app(env,start)
        cert=self.path/"cert.pem";key=self.path/"key.pem"
        subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-keyout",str(key),
                        "-out",str(cert),"-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost"],
                       check=True,capture_output=True)
        self.server=make_server("127.0.0.1",0,app,handler_class=Quiet)
        ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.minimum_version=ssl.TLSVersion.TLSv1_2
        ctx.load_cert_chain(cert,key)
        self.server.socket=ctx.wrap_socket(self.server.socket,server_side=True)
        self.thread=threading.Thread(target=self.server.serve_forever,daemon=True)
        self.thread.start()
        self.addCleanup(self.stop_server)
        self.origin="https://localhost:"+str(self.server.server_port)
        self.opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect(),
                         urllib.request.HTTPSHandler(context=ssl.create_default_context(cafile=str(cert))))
        self.transport=HTTPS(self.origin,TOKEN,cafile=str(cert))
        self.calls=0
    def stop_server(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=5)
    def predict(self,p):
        self.calls+=1
        return model(p)
    def post(self,action,data,token):
        request=urllib.request.Request(self.origin+"/v56/"+action,data=canonical(data),
            headers={"Authorization":"Bearer "+token,"Content-Type":"application/json"},method="POST")
        with self.opener.open(request,timeout=5) as response:
            self.assertEqual(response.headers["Cache-Control"],"no-store")
            return json.loads(response.read())
    def test_all_27_routes_and_ack_loss(self):
        queue=Queue(self.path/"worker.db")
        bridge=Bridge(queue,self.transport,self.predict)
        self.assertEqual(bridge.tick(),"idle")
        for index,scope in enumerate(SCOPES):
            token="session-"+str(index)
            for k,kind in enumerate(KINDS):
                with self.subTest(scope=scope,kind=kind):
                    self.assertTrue(self.post("capability",{"kind":kind},token)["ready"])
                    i={"scope":scope,"kind":kind,"jobId":"shared-job","pageId":"page-"+str(k+1),
                       "requestId":"LOCAL-"+str(k),"sourceHash":digest(PNG)}
                    body={**i,"image":base64.b64encode(PNG).decode("ascii")}
                    self.assertEqual(self.post("submit",body,token)["state"],"pending")
                    with self.assertRaises(urllib.error.HTTPError) as wrong:
                        self.post("status",i,"session-"+str((index+1)%len(SCOPES)))
                    self.assertEqual(wrong.exception.code,403)
                    if index==0 and k==0:
                        def lost(action,data):
                            result=self.transport(action,data)
                            if action=="result":
                                raise TimeoutError("simulated lost acknowledgement")
                            return result
                        with self.assertRaises(TimeoutError):
                            Bridge(queue,lost,self.predict).tick()
                        self.relay=Relay(self.path/"relay.db",TOKEN)
                        self.gateway.relay=self.relay
                        queue=Queue(self.path/"worker.db")
                        bridge=Bridge(queue,self.transport,self.predict)
                    else:
                        self.assertEqual(bridge.tick(),"complete")
                    result=self.post("status",i,token)
                    self.assertEqual(result["state"],"complete")
                    self.assertEqual(result["receipt"]["scope"],scope)
                    self.assertEqual(result["receipt"]["kind"],kind)
                    self.assertEqual(result["receipt"]["sourceSha256"],i["sourceHash"])
                    self.assertEqual(self.post("submit",body,token),result)
                    self.assertEqual(bridge.tick(),"idle")
        self.assertEqual(self.calls,len(SCOPES)*len(KINDS))
        self.assertEqual(self.relay.health()["active"],0)
    def test_disabled_and_credentials_separate(self):
        bridge=Bridge(Queue(self.path/"worker.db"),self.transport,self.predict)
        bridge.tick()
        self.proof["enabled"]=False
        self.assertFalse(self.post("capability",{"kind":KINDS[0]},"session-0")["ready"])
        with self.assertRaises(urllib.error.HTTPError) as e:
            self.post("capability",{"kind":KINDS[0]},TOKEN)
        self.assertEqual(e.exception.code,401)
        self.assertEqual(self.calls,0)
