import concurrent.futures
import threading
import tempfile
import time
import unittest
from pathlib import Path
from gateway import Gateway
from bridge import Bridge, WIRE, MODEL
from relay import Relay
from worker import Queue, digest
from test_worker import PNG, S, K, model
from test_bridge import TOKEN

class GatewayTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.dir=Path(self.tmp.name)
        self.relay=Relay(self.dir/"remote.db",TOKEN)
        self.now=int(time.time()*1000)
        self.evidence={"enabled":True,"model":MODEL,"freeOnly":True,"qualificationState":"PASS","qualificationHash":"a"*64,"qualifiedKinds":[K],"validUntil":self.now+60000}
        self.g=Gateway(self.relay,lambda session:{"authenticated":True,"scope":session,"publicKinds":[K]} if session in (S,"البريقة") else None,lambda:self.evidence,clock=lambda:self.now)
        self.i={"scope":S,"kind":K,"jobId":"j1","pageId":"p1","requestId":"LOCAL-test01","sourceHash":digest(PNG)}
    def tearDown(self):
        self.tmp.cleanup()
    def poll(self):
        self.relay.exchange(TOKEN,"pull",{"contract":WIRE,"model":MODEL})
        self.now=int(time.time()*1000)
    def test_default_hold_and_no_heartbeat(self):
        self.assertFalse(self.g.capability(S,K)["ready"])
        self.poll()
        self.assertFalse(Gateway(self.relay,self.g.resolve_session).capability(S,K)["ready"])
    def test_authorized_end_to_end(self):
        self.poll()
        self.assertTrue(self.g.capability(S,K)["ready"])
        self.assertEqual(self.g.submit(S,self.i,PNG)["state"],"pending")
        self.assertFalse(self.g.capability(S,K)["ready"])
        q=Queue(self.dir/"local.db")
        b=Bridge(q,lambda a,d:self.relay.exchange(TOKEN,a,d),model)
        self.assertEqual(b.tick(),"complete")
        v=self.g.status(S,self.i)
        self.assertEqual(v["state"],"complete")
        self.assertEqual(v["receipt"]["sourceSha256"],self.i["sourceHash"])
        self.assertEqual(self.g.submit(S,self.i,PNG),v)
    def test_session_and_scope(self):
        self.poll()
        with self.assertRaises(PermissionError): self.g.submit("bad",self.i,PNG)
        with self.assertRaises(PermissionError): self.g.submit("البريقة",self.i,PNG)
        with self.assertRaises(PermissionError): self.g.capability(S,"PUBLIC_REPORT")
    def test_forged_client_qualification_ignored(self):
        self.poll()
        self.evidence["enabled"]=False
        with self.assertRaises(RuntimeError): self.g.submit(S,{**self.i,"ready":True,"qualified":True},PNG)
    def test_expired_qualification(self):
        self.poll()
        self.evidence["validUntil"]=self.now
        with self.assertRaises(RuntimeError): self.g.submit(S,self.i,PNG)
    def test_stale_device(self):
        self.poll()
        self.now+=31000
        self.assertFalse(self.g.capability(S,K)["ready"])
    def test_conflicts_and_integrity(self):
        self.poll()
        with self.assertRaises(ValueError): self.g.submit(S,self.i,PNG+b"x")
        self.g.submit(S,self.i,PNG)
        with self.assertRaises(ValueError): self.g.status(S,{**self.i,"requestId":"LOCAL-other"})
        self.assertEqual(self.g.status(S,{**self.i,"jobId":"other"})["state"],"unknown")
    def test_atomic_idle_admission(self):
        self.poll()
        barrier=threading.Barrier(2,timeout=5)
        # Force both requests to observe readiness before either inserts.
        original=self.g.capability
        def synchronized(session,kind):
            value=original(session,kind)
            barrier.wait()
            return value
        self.g.capability=synchronized
        def submit(index):
            i={**self.i,"jobId":"job"+str(index),"requestId":"LOCAL-race"+str(index)}
            try:
                self.g.submit(S,i,PNG)
                return "accepted"
            except RuntimeError:
                return "held"
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            results=list(pool.map(submit,range(2)))
        self.assertCountEqual(results,["accepted","held"])
        self.assertEqual(self.relay.health()["active"],1)
    def test_status_after_disable(self):
        self.poll()
        self.g.submit(S,self.i,PNG)
        self.evidence["enabled"]=False
        self.assertEqual(self.g.status(S,self.i)["state"],"pending")
        self.assertEqual(self.g.submit(S,self.i,PNG)["state"],"pending")

if __name__=="__main__":
    unittest.main(verbosity=2)
