"""Host the extracted ZIP on loopback, with a synthetic POST handler only."""
import importlib.util,sys,json
from pathlib import Path
root=Path(sys.argv[1]); disconnected=Path(sys.argv[2])
spec=importlib.util.spec_from_file_location('start',root/'START_FIELD.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
def isolated(endpoint,raw):
    if disconnected.exists():
        return 503,{'status':'error','code':'OFFLINE'}
    d=json.loads(raw)
    if set(d)=={'action','directorate'} and d['action']=='agent_registry_choices_v3':
        return 200,dict(status='success',enabled=True,contract='agent-choices-v3-business',rows=[dict(addr='موقع اختباري',phone='770000012',agentId='TEST-SW-01',directorate=d['directorate'],name='اختبار عامل الخدمة',type='showroom',revision=2,status='ACTIVE')])
    return 403,dict(status='error',code='UNEXPECTED_REQUEST')
get=m.Handler.do_GET
def restricted(self):
    if disconnected.exists():return self.reply(503,{'status':'error','code':'OFFLINE'})
    return get(self)
m.Handler.do_GET=restricted
m.Handler.transport=staticmethod(isolated)
sys.argv=['START_FIELD.py','--no-browser']
sys.exit(m.main())
