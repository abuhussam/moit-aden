/* District durable outbox and legacy recovery. Does not write report drafts. */
(function(){
'use strict';
const by=id=>document.getElementById(id),E=GasAgentRecoveryV2;
const dirNow=()=>by('directorateSelect')?.value||'';
const endpoint=()=>document.querySelector('meta[name=moit-v54-production-endpoint]')?.content||'';
const badge=t=>{const n=by('ga2DistrictStatus');if(n)n.textContent=t;};
let flight=null,lastTick=0,waitUntil=0;
function db(){return new Promise((ok,no)=>{const r=indexedDB.open('moit-gas-agent-district-v2',1);r.onupgradeneeded=()=>{r.result.createObjectStore('jobs',{keyPath:'operationId'});r.result.createObjectStore('legacy');};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('مخزن الوكلاء مشغول'));});}
async function tx(store,mode,fn){const d=await db();try{return await new Promise((ok,no)=>{const t=d.transaction(store,mode),s=t.objectStore(store);let result;try{result=fn(s);}catch(e){t.abort();no(e);return;}t.oncomplete=()=>ok(typeof result==='function'?result():result?.result);t.onabort=t.onerror=()=>no(t.error||Error('تعذر حفظ الطلب المحلي'));});}finally{d.close();}}
const getJobs=()=>tx('jobs','readonly',s=>s.getAll()),getJob=id=>tx('jobs','readonly',s=>s.get(id));
const saveJob=j=>tx('jobs','readwrite',s=>s.put(j));
async function enqueue(p){const old=await getJob(p.operationId);if(old){if(JSON.stringify(old.payload)!==JSON.stringify(p))throw Error('معرف العملية مستخدم لطلب مختلف');return old;}const j={operationId:p.operationId,directorate:p.directorate,payload:p,fingerprint:await hash(p),state:'pending',createdAt:Date.now()};await tx('jobs','readwrite',s=>s.add(j));return j;}
async function req(dir,token,action,extra={}){
 if(dir!==dirNow()||token!==moitDirSession(dir)||!navigator.onLine)throw Error('لا توجد جلسة متصلة للمديرية');
 const c=new AbortController(),timer=setTimeout(()=>c.abort(),30000);
 try{const res=await fetch(endpoint(),{method:'POST',signal:c.signal,body:JSON.stringify({action,directorate:dir,sessionToken:token,...extra})});const j=await res.json();
 if(dir!==dirNow()||token!==moitDirSession(dir))throw Error('تغير نطاق الجلسة');
 if(!res.ok||j.status!=='success'){const er=Error(j.error||'تعذر تأكيد الخادم');er.code=j.code||'';throw er;}return j;
 }finally{clearTimeout(timer);}
}
function receipt(j,p){const a=j.agent;if(!a||!a.agentId||a.operationId!==p.operationId||a.directorate!==p.directorate||a.revision!==p.baseRevision+1||p.agentId&&a.agentId!==p.agentId)throw Error('إيصال الوكيل غير مطابق');
 for(const f of E.FIELDS)if(E.str(a[f])!==E.str(p.agent[f])&&!(f==='name'&&E.strict(a[f])===E.strict(p.agent[f])))throw Error('محتوى الإيصال غير مطابق: '+f);return a;}
async function hash(v){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(v)));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function offerLegacy(dir,token){
 const map=getCustomGasAgentsMap(),items=Array.isArray(map[dir])?map[dir]:[];let sent=0;
 for(const x of items){if(sent>=4||dir!==dirNow()||token!==moitDirSession(dir))break;if(!x||!x.name)continue;
 const a={directorate:dir};for(const f of E.FIELDS)a[f]=f==='status'?'':E.str(x[f]);const key=dir+'|'+await hash(a);
 const prior=await tx('legacy','readonly',s=>s.get(key));if(prior?.offerId||prior?.error)continue;
 try{const j=await req(dir,token,'gas_agent_v2_legacy_offer',{agent:a});if(!j.offerId||!['UNCHANGED','REVIEW','RESOLVED'].includes(j.state))throw Error('إيصال ترحيل غير مطابق');await tx('legacy','readwrite',s=>s.put({offerId:j.offerId,state:j.state},key));sent++;}catch(e){if(e.code==='VALIDATION_ERROR'||e.code==='LIMIT'){await tx('legacy','readwrite',s=>s.put({error:e.message},key));continue;}throw e;}
 }
}
async function run(dir,force=false){
 if(flight)return flight;const token=moitDirSession(dir);
 if(!navigator.onLine||!token||dir!==dirNow()||!endpoint()||window.__moitDirectSubmitBusy)return;
 if(!force&&(Date.now()<waitUntil||Date.now()-lastTick<45000))return;
 if(!navigator.locks){badge('الطلبات محفوظة محلياً بانتظار متصفح يدعم المزامنة الآمنة');return;}
 lastTick=Date.now();
 flight=navigator.locks.request('moit-gas-agent-v2:'+dir,{ifAvailable:true},async lock=>{
 if(!lock)return;try{
 const r=await req(dir,token,'agent_registry_read');if(r.centralWriteContract!=='gas-agent-v2'||!r.enabled)throw Error('عقد الحفظ المركزي الجديد غير مفعل');
 if(r.rows.some(a=>a.directorate!==dir))throw Error('استجابة نطاق غير صالحة');
 // Registry refresh is scoped and never modifies gas report form values.
 if(dir===dirNow()&&token===moitDirSession(dir)){v54DirRegistry={dir,token,enabled:true,rows:r.rows,contract:r.centralWriteContract};refreshGasAgentsDatalist();}
 const jobs=(await getJobs()).filter(j=>j.directorate===dir&&j.state==='pending').slice(0,5);let changed=false;
 for(const job of jobs){if(dir!==dirNow()||token!==moitDirSession(dir))break;try{
 const p=job.payload,st=await req(dir,token,'gas_agent_v2_status',{operationId:p.operationId});
 const j=st.found&&st.state==='COMMITTED'?st:await req(dir,token,'gas_agent_v2_write',p);
 const a=receipt(j,p);job.state='done';job.receipt={agentId:a.agentId,revision:a.revision,operationId:a.operationId};delete job.payload;await saveJob(job);changed=true;
 }catch(e){if(['VALIDATION_ERROR','REVISION_CONFLICT','DUPLICATE_AGENT','OPERATION_CONFLICT','PENDING_AGENT_OPERATION','FORBIDDEN'].includes(e.code)){job.state='conflict';job.error=e.message;await saveJob(job);}else throw e;}}
 await offerLegacy(dir,token);
 if(changed)await refreshCentralGasAgents(false);
 const left=(await getJobs()).filter(j=>j.directorate===dir);badge('مركزي '+(v54DirRegistry?.rows?.length??r.rows.length)+' | معلق '+left.filter(j=>j.state==='pending').length+' | مراجعة '+left.filter(j=>j.state==='conflict').length);
 waitUntil=0;
 }catch(e){waitUntil=Date.now()+60000;badge('تعذر تأكيد المزامنة؛ الطلبات المحلية محفوظة — '+(e.message||'أعد الاتصال'));}
 });
 try{await flight;}finally{flight=null;}
}
window.queueGasAgentV2=async function(p){
 if(!p||p.directorate!==dirNow()||p.agent?.directorate!==p.directorate||!p.operationId)throw Error('نطاق طلب غير صالح');
 if(!E.personName(p.agent.name))throw Error('اسم الوكيل غير صالح');for(const k of ['phone','phone2']){const old=v54DirRegistry?.rows?.find(a=>a.agentId===p.agentId);if(!old||E.str(old[k])!==E.str(p.agent[k])){const n=E.phoneParts(p.agent[k]);if(!n.valid||n.values.length>1)throw Error('رقم الجوال يحتاج مراجعة');p.agent[k]=n.values[0]||'';}}
 const prior=await getJob(p.operationId);if(prior?.state==='done'){if(prior.fingerprint!==await hash(p))throw Error('معرف عملية مستخدم لبيانات أخرى');return prior;}
 const saved=await enqueue(p);badge('بانتظار تأكيد الحفظ المركزي');if(saved.state==='pending')await run(p.directorate,true);return await getJob(p.operationId)||saved;
};
window.gasAgentV2SyncNow=()=>run(dirNow(),true);
const schedule=()=>{if(document.visibilityState==='visible')run(dirNow()).catch(()=>{});};
window.addEventListener('online',()=>run(dirNow(),true).catch(()=>{}));
window.addEventListener('moit-gas-agent-session',()=>run(dirNow(),true).catch(()=>{}));
document.addEventListener('visibilitychange',schedule);
by('directorateSelect')?.addEventListener('change',()=>run(dirNow(),true).catch(()=>{}));
setInterval(schedule,45000);schedule();
})();
