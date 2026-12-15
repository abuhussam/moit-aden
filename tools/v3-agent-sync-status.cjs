'use strict';
const assert=require('node:assert/strict');
function v3AgentSyncView({dir,state,online,registry,localFile,dependenciesReady}){
 if(localFile)return {kind:'file',title:'التشغيل المحلي غير صحيح',detail:'شغّل START_PREVIEW.bat بدلاً من فتح index.html مباشرة.',help:'استخدم http://127.0.0.1:8765/index.html?v3Primary=1'};
 if(!dependenciesReady)return {kind:'error',title:'ملفات النظام غير مكتملة',detail:'تعذر تحميل محرك النظام؛ أعد فك الحزمة كاملة وشغّل ملف التشغيل.',help:''};
 if(!dir)return {kind:'idle',title:'اختر المديرية لمزامنة الوكلاء',detail:'',help:''};
 const confirmed=!!registry&&registry.dir===dir&&registry.enabled===true&&registry.contract==='gas-agent-v2'&&Number.isFinite(registry.readAt);
 const count=confirmed?registry.rows.filter(a=>a.status==='ACTIVE'&&a.name).length:null;
 const at=confirmed?new Intl.DateTimeFormat('ar-YE',{timeZone:'Asia/Aden',hour:'2-digit',minute:'2-digit',hour12:true}).format(registry.readAt):'';
 const detail=[dir,count===null?'':'الوكلاء النشطون: '+count,at?'آخر مزامنة: '+at:''].filter(Boolean).join(' | ');
 const permission=confirmed&&registry.token?'جلسة موثقة؛ الإدارة وفق صلاحياتها':confirmed&&registry.envelope?.contract==='agent-choices-v3-business'?'قراءة واختيار فقط؛ الاسم والعنوان والجوال التجاري؛ الإدارة تتطلب التوثيق':'قراءة واختيار فقط؛ الأسماء متاحة، التفاصيل تتطلب التوثيق؛ الإدارة تتطلب التوثيق';
 if(!online||state==='OFFLINE')return {kind:confirmed?'stale':'offline',title:'غير متصل بالإنترنت'+(confirmed?' — قائمة سابقة':''),detail,help:permission+' | التحديث تلقائي عند عودة الاتصال'};
 if(state==='LOADING')return {kind:'loading',title:'جارٍ مزامنة الوكلاء…',detail,help:permission};
 if(confirmed&&['FRESH','EMPTY_CONFIRMED'].includes(state))return {kind:'fresh',title:count?'تمت مزامنة الوكلاء بنجاح':'تمت المزامنة — لا يوجد وكلاء نشطون',detail,help:permission+' | الاتصال بالخادم مؤكد'};
 if(confirmed)return {kind:'stale',title:'بيانات سابقة — تعذر تأكيد التحديث',detail,help:permission+' | أعد تحديث السجل'};
 return {kind:state==='NO_SCOPE'?'idle':'error',title:state==='NO_SCOPE'?'بانتظار مزامنة الوكلاء':'تعذرت مزامنة الوكلاء',detail,help:'يمكن متابعة الإدخال اليدوي؛ أعد تحديث السجل'};
}
function v3RenderAgentSync(){
 const dir=document.getElementById('directorateSelect')?.value||'',token=moitDirSession(dir);
 const registry=v54DirRegistry?.dir===dir&&v54DirRegistry.token===token?v54DirRegistry:null;
 const view=v3AgentSyncView({dir,state:v3RegistryState,online:navigator.onLine,registry,localFile:location.protocol==='file:',dependenciesReady:typeof MoitAnalytics!=='undefined'&&typeof MoitClosure!=='undefined'});
 for(const id of ['v3DirectorateAgentSync','v3GasAgentSync']){
  const el=document.getElementById(id);if(!el)continue;
  el.dataset.state=view.kind;
  for(const k of ['title','detail','help']){const node=el.querySelector('[data-sync-'+k+']');if(node&&node.textContent!==view[k])node.textContent=view[k];}
 }
}

function v3AgentConnectivity(){
 let wasOffline=!navigator.onLine,timer=null,budget=0,scope='',busy=false;
 const diag={events:[],lastFailure:null,lastSuccess:null};
 function record(kind,code=''){
  diag.events.push({kind,code,at:Date.now(),online:navigator.onLine,state:v3RegistryState});
  if(diag.events.length>40)diag.events.shift();
 }
 function cancel(){if(timer!==null)clearTimeout(timer);timer=null;budget=0;}
 function failure(e){const raw=String(e?.code||e?.message||''),code=/^[A-Z][A-Z_0-9]{2,64}$/.test(raw)?raw:e?.name==='AbortError'?'TIMEOUT':e?.name==='TypeError'?'NETWORK':'READ_FAILED';diag.lastFailure={code,at:Date.now()};record('failure',code);}
 function success(){diag.lastFailure=null;diag.lastSuccess=Date.now();record('success');}
 function offline(){
  wasOffline=true;cancel();record('offline');
  ++v54DirRegistrySeq;const previous=v3RegistryFlight;v3RegistryFlight=null;if(previous)previous.controller.abort();
  v3RegistryState='OFFLINE';refreshGasAgentsDatalist();
 }
 function schedule(delay){
  if(timer!==null||budget<=0)return;
  timer=setTimeout(()=>{timer=null;void attempt();},delay);
 }
 async function attempt(){
  if(busy){schedule(500);return;}
  if(!navigator.onLine){wasOffline=true;cancel();return;}
  const dir=document.getElementById('directorateSelect')?.value||'';
  if(!dir||dir!==scope||location.protocol==='file:'){cancel();return;}
  if(budget<=0)return;
  budget--;busy=true;record('reconnect_attempt');
  try{
   await refreshCentralGasAgents(false,true);
   if(dir!==scope||!navigator.onLine)return;
   if(['FRESH','EMPTY_CONFIRMED'].includes(v3RegistryState)){cancel();return;}
   const code=diag.lastFailure?.code;
   if(code&&!['NETWORK','TIMEOUT','FIELD_NETWORK','FIELD_DNS','FIELD_TLS','FIELD_TIMEOUT','FIELD_UPSTREAM_HTTP','SERVER_BUSY','READ_FAILED','OFFLINE'].includes(code)){cancel();return;}
   schedule(budget===2?1200:budget===1?2500:5000);
  }finally{busy=false;}
 }
 function online(){
  if(!navigator.onLine)return;
  // Coalesce online, focus, and polling notifications for the same transition.
  if(!wasOffline&&(busy||timer!==null))return;
  wasOffline=false;scope=document.getElementById('directorateSelect')?.value||'';
  cancel();if(!scope||location.protocol==='file:')return;
  budget=4;record('online');schedule(250);
 }
 function observe(){
  if(!navigator.onLine&&!wasOffline)offline();
  else if(navigator.onLine&&wasOffline)online();
 }
 function scopeChanged(){cancel();scope='';wasOffline=!navigator.onLine;diag.lastFailure=null;diag.lastSuccess=null;}
 window.addEventListener('online',online);window.addEventListener('offline',offline);
 window.addEventListener('focus',observe);document.addEventListener('visibilitychange',observe);
 // Firefox can miss a connectivity event. This checks only a local boolean;
 // it never polls the server while a connection is stable.
 const watcher=setInterval(observe,1000);
 window.addEventListener('pagehide',()=>{cancel();clearInterval(watcher);},{once:true});
 return {failure,success,scopeChanged,diagnostics:()=>JSON.parse(JSON.stringify({...diag,budget,busy,wasOffline}))};
}

const css='<style id="moit-v3-agent-sync-css">'+
'.moit-v3-agent-sync{--sync:#475569;--syncbg:#f1f5f9;display:flex;align-items:flex-start;gap:8px;max-width:100%;margin-top:6px;padding:7px 9px;border:1px solid currentColor;border-radius:10px;background:var(--syncbg);color:var(--sync);font-size:11px;line-height:1.55;text-align:right;overflow-wrap:anywhere}'+
'.moit-v3-sync-dot{width:9px;height:9px;margin-top:4px;border-radius:50%;background:var(--sync);flex:0 0 9px}.moit-v3-sync-copy{display:flex;min-width:0;flex-direction:column;gap:1px}.moit-v3-sync-copy strong{font-weight:900;font-size:11.5px}.moit-v3-sync-copy span:empty{display:none}'+
'.moit-v3-agent-sync[data-state="fresh"]{--sync:#166534;--syncbg:#ecfdf5}.moit-v3-agent-sync[data-state="loading"]{--sync:#1d4ed8;--syncbg:#eff6ff}.moit-v3-agent-sync[data-state="loading"] .moit-v3-sync-dot{animation:moitV3SyncPulse 1.15s ease-in-out infinite}'+
'.moit-v3-agent-sync[data-state="stale"],.moit-v3-agent-sync[data-state="offline"]{--sync:#92400e;--syncbg:#fffbeb}.moit-v3-agent-sync[data-state="error"],.moit-v3-agent-sync[data-state="file"]{--sync:#991b1b;--syncbg:#fef2f2}@keyframes moitV3SyncPulse{50%{opacity:.35;transform:scale(.78)}}'+
'@media(prefers-reduced-motion:reduce){.moit-v3-agent-sync .moit-v3-sync-dot{animation:none!important}}#v3GasAgentSync{margin:5px 0 0}@media print{.moit-v3-agent-sync{display:none!important}}</style>';
function markup(id){return '<div id="'+id+'" class="moit-v3-agent-sync no-print" data-state="idle" dir="rtl" role="status" aria-live="polite" aria-atomic="true"><span class="moit-v3-sync-dot" aria-hidden="true"></span><div class="moit-v3-sync-copy"><strong data-sync-title>اختر المديرية لمزامنة الوكلاء</strong><span data-sync-detail></span><span data-sync-help></span></div></div>';}
function enhance(s){
 function once(a,b){assert.equal(s.split(a).length,2,'sync status anchor missing/ambiguous: '+a.slice(0,90));s=s.replace(a,()=>b);}
 const head=s.indexOf('</head>');assert(head>0&&head<s.indexOf('<body'),'actual head boundary missing');
 s=s.slice(0,head)+css+"<script id=\"moit-v3-file-mode-notice\">document.addEventListener('DOMContentLoaded',function(){if(location.protocol!=='file:')return;for(const id of ['v3DirectorateAgentSync','v3GasAgentSync']){const el=document.getElementById(id);if(!el)continue;el.dataset.state='file';el.querySelector('[data-sync-title]').textContent='التشغيل المحلي غير صحيح';el.querySelector('[data-sync-detail]').textContent='شغّل START_PREVIEW.bat بعد فك الحزمة كاملة، ولا تفتح index.html مباشرة.';el.querySelector('[data-sync-help]').textContent='http://127.0.0.1:8765/index.html?v3Primary=1';}});</script>"+'\n'+s.slice(head);
 once('          <button id="dirInlineCloudHistBtn"',markup('v3DirectorateAgentSync')+'\n          <button id="dirInlineCloudHistBtn"');
 once('              <span id="gasDirAgentsCountBadge"',markup('v3GasAgentSync')+'\n              <span id="gasDirAgentsCountBadge"');
 once('    function refreshGasAgentsDatalist() {',v3AgentSyncView.toString()+'\n'+v3RenderAgentSync.toString()+'\n'+v3AgentConnectivity.toString()+'\n    function refreshGasAgentsDatalist() {\n      v3RenderAgentSync();\n      if(typeof MoitAnalytics===\'undefined\'||typeof MoitClosure===\'undefined\')return;');
 once('    function updateGasStatusSummaries() {','    function updateGasStatusSummaries() {\n      if(typeof MoitAnalytics===\'undefined\'){v3RenderAgentSync();return;}');
 once("      v3RegistryState='LOADING';\n      const timer=setTimeout(()=>controller.abort(),30000);","      v3RegistryState='LOADING';\n      refreshGasAgentsDatalist();\n      const timer=setTimeout(()=>controller.abort(),30000);");
 once("      if(!dir)return;\n      const token=moitDirSession(dir);","      if(!dir){v3RenderAgentSync();return;}\n      if(location.protocol==='file:'){v3RenderAgentSync();return;}\n      if(!navigator.onLine){v3RegistryState='OFFLINE';refreshGasAgentsDatalist();return;}\n      const token=moitDirSession(dir);");
 once("window.addEventListener('online',()=>{void refreshCentralGasAgents(false);});","window.__moitV3AgentConnectivity=v3AgentConnectivity();");
 once("document.getElementById('directorateSelect')?.addEventListener('change',()=>{v3InvalidateRegistry();","document.getElementById('directorateSelect')?.addEventListener('change',()=>{window.__moitV3AgentConnectivity?.scopeChanged();v3InvalidateRegistry();");
 once("v3RegistryState=rows.length?'FRESH':'EMPTY_CONFIRMED';refreshGasAgentsDatalist();return envelope;","v3RegistryState=rows.length?'FRESH':'EMPTY_CONFIRMED';window.__moitV3AgentConnectivity?.success();refreshGasAgentsDatalist();return envelope;");
 once("}catch(e){if(current()){v3RegistryState=","}catch(e){if(current()){window.__moitV3AgentConnectivity?.failure(e);v3RegistryState=");
 once("          v3RegistryState=j.enabled===true?(j.rows.length?'FRESH':'EMPTY_CONFIRMED'):'ERROR';","          v3RegistryState=j.enabled===true?(j.rows.length?'FRESH':'EMPTY_CONFIRMED'):'ERROR';\n          if(j.enabled===true)window.__moitV3AgentConnectivity?.success();");
 once("          if(v3RegistryCurrent(dir,token,seq)){\n            v3RegistryState=","          if(v3RegistryCurrent(dir,token,seq)){\n            window.__moitV3AgentConnectivity?.failure(e);v3RegistryState=");
 once('async function refreshCentralGasAgents(authenticate=false) {','async function refreshCentralGasAgents(authenticate=false,force=false) {');
 once('v3ReadPublicGasAgents(dir,authenticate?0:120000)','v3ReadPublicGasAgents(dir,authenticate||force?0:120000)');
 once('v3ReadCentralGasAgents(dir,token,authenticate?0:120000)','v3ReadCentralGasAgents(dir,token,authenticate||force?0:120000)');
 return s;
}
function selfTest(){
 const dir='الشيخ عثمان',r={dir,enabled:true,contract:'gas-agent-v2',readAt:Date.UTC(2026,11,15,9,5),token:'',rows:[{status:'ACTIVE',name:'اسم اختبار'},{status:'INACTIVE',name:'غير نشط'}]},base={dir,online:true,registry:r,localFile:false,dependenciesReady:true,state:'FRESH'},v=x=>v3AgentSyncView({...base,...x});
 assert.equal(v({}).kind,'fresh');assert(v({}).detail.includes('الوكلاء النشطون: 1'));assert(v({}).help.includes('قراءة واختيار فقط'));
 assert.equal(v({state:'LOADING'}).kind,'loading');assert.equal(v({state:'ERROR'}).kind,'stale');assert.equal(v({online:false}).kind,'stale');
 assert.equal(v({registry:null,state:'ERROR'}).kind,'error');assert.equal(v({registry:null,online:false}).kind,'offline');
 assert.equal(v({registry:{...r,dir:'المعلا'}}).kind,'error');assert.equal(v({registry:{...r,rows:[]},state:'EMPTY_CONFIRMED'}).kind,'fresh');
 assert.equal(v({localFile:true}).kind,'file');assert.equal(v({dependenciesReady:false}).kind,'error');assert.equal(v({dir:''}).kind,'idle');
 assert(v({registry:{...r,token:'fixture'}}).help.includes('جلسة موثقة'));assert(!JSON.stringify(v({registry:{...r,token:'fixture'}})).includes('fixture'));
 console.log('PASS V3 agent sync indicator states, scope, active count, permission, file mode and missing dependencies');
}
module.exports={enhance,selfTest,v3AgentSyncView};
if(require.main===module)selfTest();
