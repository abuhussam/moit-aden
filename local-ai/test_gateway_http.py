import base64
import io
import json
import tempfile
import time
import unittest
from pathlib import Path
from gateway import Gateway
from gateway_http import make_gateway_app
from relay import Relay
from bridge import Bridge, WIRE, MODEL, MAX_WIRE
from worker import Queue, digest, canonical
from test_worker import PNG, S, K, model
from test_bridge import TOKEN

class NeverRead:
    def read(self,n):
        raise AssertionError("unauthorized body was read")

class GatewayHttpTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path=Path(self.tmp.name)
        self.r=Relay(self.path/"relay.db",TOKEN)
        self.sessions={"district":{"authenticated":True,"scope":S,"publicKinds":[K]},
                       "other":{"authenticated":True,"scope":"البريقة","publicKinds":[K]}}
        self.proof={"enabled":True,"model":MODEL,"freeOnly":True,"qualificationState":"PASS",
                    "qualificationHash":"a"*64,"qualifiedKinds":[K],"validUntil":int(time.time()*1000)+60000}
        self.g=Gateway(self.r,self.sessions.get,lambda:self.proof)
        self.app=make_gateway_app(self.g)
        self.i={"scope":S,"kind":K,"jobId":"j","pageId":"p","requestId":"LOCAL-test","sourceHash":digest(PNG)}
        self.submit={**self.i,"image":base64.b64encode(PNG).decode("ascii")}
        self.calls=0
    def call(self,path,data=None,session="district",raw=None,**overrides):
        raw=canonical(data) if raw is None else raw
        env={"PATH_INFO":"/v56/"+path,"REQUEST_METHOD":"POST","wsgi.url_scheme":"https",
             "HTTP_AUTHORIZATION":"Bearer "+session,"CONTENT_TYPE":"application/json",
             "CONTENT_LENGTH":str(len(raw)),"wsgi.input":io.BytesIO(raw)}
        env.update(overrides)
        headers=[]
        out=b"".join(self.app(env,lambda status,h:headers.append((status,dict(h)))))
        self.assertEqual(headers[0][1]["Cache-Control"],"no-store")
        self.assertNotIn("Access-Control-Allow-Origin",headers[0][1])
        return int(headers[0][0].split()[0]),json.loads(out)
    def poll(self):
        self.r.exchange(TOKEN,"pull",{"contract":WIRE,"model":MODEL})
    def predict(self,p):
        self.calls+=1
        return model(p)
    def test_end_to_end_replay_after_restart(self):
        self.poll()
        self.assertTrue(self.call("capability",{"kind":K})[1]["ready"])
        self.assertEqual(self.call("submit",self.submit)[1]["state"],"pending")
        self.assertEqual(self.call("submit",self.submit)[1]["state"],"pending")
        b=Bridge(Queue(self.path/"worker.db"),lambda a,d:self.r.exchange(TOKEN,a,d),self.predict)
        self.assertEqual(b.tick(),"complete")
        self.r=Relay(self.path/"relay.db",TOKEN)
        self.g.relay=self.r
        status=self.call("status",self.i)
        self.assertEqual(status[0],200)
        self.assertEqual(status[1]["receipt"]["sourceSha256"],self.i["sourceHash"])
        self.assertEqual(self.call("submit",self.submit),status)
        self.assertEqual(self.calls,1)
    def test_unauthorized_no_body_read(self):
        for token in ("bad",TOKEN):
            self.assertEqual(self.call("submit",self.submit,session=token,**{"wsgi.input":NeverRead()})[0],401)
        self.assertEqual(self.r.health()["active"],0)
    def test_scope_spoof_and_extra_fields(self):
        self.poll()
        self.assertEqual(self.call("submit",self.submit,session="other")[0],403)
        self.assertEqual(self.call("submit",{**self.submit,"authenticated":True})[0],400)
        self.assertEqual(self.call("capability",{"kind":K,"scope":S})[0],400)
        self.assertEqual(self.r.health()["active"],0)
    def test_expired_session_cannot_recover(self):
        self.poll()
        self.assertEqual(self.call("submit",self.submit)[0],200)
        del self.sessions["district"]
        self.assertEqual(self.call("status",self.i)[0],401)
        self.assertEqual(self.call("status",self.i,session="other")[0],403)
        self.assertEqual(self.r.health()["active"],1)
    def test_unqualified_not_admitted(self):
        self.poll()
        self.proof["enabled"]=False
        self.assertFalse(self.call("capability",{"kind":K})[1]["ready"])
        self.assertEqual(self.call("submit",self.submit)[0],503)
        self.assertEqual(self.r.health()["active"],0)
    def test_wire_and_transport_guards(self):
        for overrides,code in [({"wsgi.url_scheme":"http"},403),({"REQUEST_METHOD":"GET"},405),
                               ({"CONTENT_LENGTH":str(MAX_WIRE+1)},413),({"HTTP_TRANSFER_ENCODING":"chunked"},400),
                               ({"CONTENT_TYPE":"text/plain"},415),({"CONTENT_LENGTH":"999999"},400)]:
            self.assertEqual(self.call("submit",self.submit,**overrides)[0],code)
        self.assertEqual(self.call("capability",raw=b'{"kind":"x","kind":"y"}')[0],400)
        self.assertEqual(self.call("submit",{**self.submit,"image":"bad!"})[0],400)
        self.assertEqual(self.call("submit",{**self.submit,"sourceHash":"0"*64})[0],400)
    def test_public_kind_must_be_collection(self):
        self.sessions["district"]["publicKinds"]=K
        self.assertEqual(self.call("capability",{"kind":K})[0],403)
    def test_corrupt_result_not_exposed(self):
        self.poll()
        self.call("submit",self.submit)
        Bridge(Queue(self.path/"worker.db"),lambda a,d:self.r.exchange(TOKEN,a,d),self.predict).tick()
        with self.r.tx() as db:
            db.execute("UPDATE relay_pages SET result_hash=?",("0"*64,))
        code,out=self.call("status",self.i)
        self.assertEqual(code,400)
        self.assertNotIn("receipt",out)
        self.assertEqual(self.calls,1)

if __name__=="__main__":
    unittest.main(verbosity=2)
