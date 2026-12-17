'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {v341AssessRegistry,v341Redacted}=require('./v341-registry-assessment.cjs');
function enhanceAnalytics(s){
 const recovery=fs.readFileSync(path.join(__dirname,'../backend-patches/gas-agent-recovery-v2.js'),'utf8');
 const predicates=['str','strict','absent','safe','personName'].map(k=>{const line=recovery.split('\n').filter(x=>x.startsWith('const '+k+'='));assert.equal(line.length,1,'server name predicate '+k);return line[0];});
 const code='const v341ServerName=(()=>{\n'+predicates.join('\n')+'\nreturn personName;})();\n'+v341AssessRegistry.toString()+'\n'+v341Redacted.toString()+'\nfunction v341Assess(input,authorized){return v341AssessRegistry(input,gasRegistryV24Snapshot,v341ServerName,authorized);}\n';
 const anchor='return Object.freeze({VERSION,PRICE_CATALOG_REVISION,';
 assert.equal(s.split(anchor).length,2);return s.replace(anchor,()=>code+'return Object.freeze({v341Assess,v341Redacted,VERSION,PRICE_CATALOG_REVISION,');
}
function enhance(html){
 const swap=(a,b)=>{assert.equal(html.split(a).length,2,'V341 anchor '+a.slice(0,110));html=html.replace(a,()=>b);};
 swap('v54RegistryReadSeq=0,v54RegistryModel=null;','v54RegistryReadSeq=0,v54RegistryModel=null,v341Assessment=null,v341PartialModel=null;');
 swap('v34RegistryFlight=null;v54RegistryModel=null;','v34RegistryFlight=null;v54RegistryModel=null;v341Assessment=null;v341PartialModel=null;');
 swap('if(v54AgentRegistry.token!==token){v54RegistryModel=null;','if(v54AgentRegistry.token!==token){v341Assessment=null;v341PartialModel=null;v54RegistryModel=null;');
 swap('const next=MoitAnalytics.gasRegistryV24Snapshot(x);',[
 'if(seq<v34RegistryAcceptedSeq)return false;',
 'const assessment=MoitAnalytics.v341Assess(x,true);assessment.verifiedAt=new Date().toISOString();',
 'v341Assessment=assessment;v341PartialModel=null;',
 'if(!assessment.officialReady){',
 ' v54AgentRegistry.stale=true;v54AgentRegistry.lastIssue=assessment.receivedRows!==null&&assessment.quarantined.length?"INVALID_REGISTRY":assessment.state==="PARTIAL"?"STALE_OR_PARTIAL_REGISTRY":"READ_UNAVAILABLE";',
 ' if(assessment.acceptedRows.length){const subset=MoitAnalytics.gasRegistryV24Snapshot({enabled:true,rows:assessment.acceptedRows});',
 ' if(subset.ready){v341PartialModel={...subset,ready:false,count:null,issues:Object.keys(assessment.reasonCounts),rows:subset.rows.map(a=>({...a,source:"partial"})),resolve:()=>({kind:"UNIDENTIFIED",reason:"REGISTRY_PARTIAL_UNVERIFIED",agent:null})};}}',
 ' return false;',
 '}',
 'const next=MoitAnalytics.gasRegistryV24Snapshot(x);'
 ].join('\n'));
 swap('v54AgentRegistry.lastIssue=\'STALE_OR_PARTIAL_REGISTRY\';return false;}','v54AgentRegistry.lastIssue=\'STALE_OR_PARTIAL_REGISTRY\';v341Assessment.state="STALE";v341Assessment.officialReady=false;v341Assessment.sourceComplete=false;v341Assessment.reasonCounts.PARTIAL_OR_STALE_RESPONSE=1;return false;}');
 // The partial model is intentionally confined to reporting, never administrative edits.
 swap('const s=v54GasSnapshot();\n      const data=MoitAnalytics.gasRegistryV24Analytics(sourceReports,s,','const official=v54GasSnapshot(),s=official.ready?official:(v54AgentRegistry.token===window.__moitOpsToken&&window.__moitOpsToken&&v341PartialModel?v341PartialModel:official);\n      const data=MoitAnalytics.gasRegistryV24Analytics(sourceReports,s,');
 swap("const registrySource=!s.ready?'السجل المركزي غير متاح':","const registrySource=!s.ready?(s.rows.length?'سجل جزئي للعرض فقط — غير معتمد للتقرير الرسمي':'السجل المركزي غير متاح'):");
 swap("a.source==='central'?(a.status==='ACTIVE'?'مركزي — نشط':'مركزي — غير نشط'):'مرشح غير معتمد'","a.source==='central'?(a.status==='ACTIVE'?'مركزي — نشط':'مركزي — غير نشط'):a.source==='partial'?'مقبول للعرض الجزئي فقط':'مرشح غير معتمد'");
 swap("d.registryCount===null?'السجل المركزي غير متاح.':'السجل: '","d.registryCount===null?(d.allDb.length?'سجل جزئي — '+d.allDb.length+' صفاً للعرض فقط؛ الإجمالي الرسمي غير متاح.':'السجل المركزي غير متاح.'):'السجل: '");
 swap("v54SetAgentRegistry(undefined,seq);throw e;","v54SetAgentRegistry(undefined,seq);throw e;");
 // The admin full read is authoritative; embedded read_data registries lack
 // the dedicated response contract and cannot replace or invalidate it.
 const embedded="if(typeof v54SetAgentRegistry==='function')v54SetAgentRegistry(data.agentRegistry,registrySeq);";
 assert.equal(html.split(embedded).length,3);html=html.replaceAll(embedded,"if(typeof v34ReadRegistry==='function'&&window.__moitOpsToken)void v34ReadRegistry().catch(()=>{});");
 swap('        v54SetAgentRegistry(undefined,registrySeq);','        /* report transport failure is not a registry response */');
 const readStart=html.indexOf('function v34ReadRegistry(){'),readEnd=html.indexOf('async function gasEnsureRegistryForExport',readStart);
 assert(readStart>=0&&readEnd>readStart,'V341 registry coordinator');
 html=html.slice(0,readStart)+String.raw`function v34ReadRegistry(){
 const token=window.__moitOpsToken;
 if(!token)return Promise.reject(Error('AUTH_REQUIRED'));
 if(v34RegistryFlight?.token===token)return v34RegistryFlight.promise;
 if(v34RegistryFlight)v34RegistryFlight.controller.abort();
 const seq=++v54RegistryReadSeq,controller=new AbortController(),started=Date.now(),timer=setTimeout(()=>controller.abort(),25000);
 const entry={token,controller,promise:null};
 entry.promise=(async()=>{
  let processed=false,reason='READ_UNAVAILABLE';
  const current=()=>token===window.__moitOpsToken&&!controller.signal.aborted&&seq>=v34RegistryAcceptedSeq;
  const delay=ms=>new Promise((resolve,reject)=>{if(controller.signal.aborted)return reject(Error('ABORTED'));let handle;const abort=()=>{clearTimeout(handle);reject(Error('ABORTED'));};controller.signal.addEventListener('abort',abort,{once:true});handle=setTimeout(()=>{controller.signal.removeEventListener('abort',abort);resolve();},ms);});
  try{
   for(let attempt=0;attempt<3;attempt++){
    if(!current())throw Error('SESSION_OR_ABORT');
    let res,j;
    try{res=await fetch(getBakedUrl(),{method:'POST',signal:controller.signal,body:JSON.stringify({action:'agent_registry_read'})});}
    catch(e){reason=controller.signal.aborted?'TIMEOUT_OR_ABORT':'NETWORK';if(!current()||attempt===2||!(e instanceof TypeError))throw e;await delay(150*(2**attempt)+Math.floor(Math.random()*100));continue;}
    if(!current())throw Error('SESSION_OR_ABORT');
    if((res.status===429||res.status>=500)&&attempt<2){reason='TRANSIENT_HTTP';await delay(150*(2**attempt)+Math.floor(Math.random()*100));continue;}
    try{j=await res.json();}catch(e){reason='INVALID_ENVELOPE';throw e;}
    if(!current())throw Error('SESSION_OR_ABORT');
    if(!res.ok){reason=j?.code==='AUTH_REQUIRED'?'AUTH_REQUIRED':'INVALID_ENVELOPE';throw Error(reason);}
    processed=true;
    if(!v54SetAgentRegistry(j,seq)){if(v341Assessment)v341Assessment.elapsedMs=Date.now()-started;throw Error('REGISTRY_NOT_COMPLETE');}
    if(v341Assessment)v341Assessment.elapsedMs=Date.now()-started;
    return j;
   }
   throw Error('READ_UNAVAILABLE');
  }catch(e){
   if(!processed&&token===window.__moitOpsToken&&seq>=v34RegistryAcceptedSeq){
    v54SetAgentRegistry(undefined,seq);if(v341Assessment){v341Assessment.reasonCounts={[reason]:1};v341Assessment.elapsedMs=Date.now()-started;}
   }
   throw e;
  }finally{clearTimeout(timer);if(v34RegistryFlight===entry)v34RegistryFlight=null;}
 })();
 v34RegistryFlight=entry;
 return entry.promise;
}
`+html.slice(readEnd);
 // Keep a masked diagnostics summary available only in the authenticated page.
 swap('let gasRegistryRefreshFlight=null;',String.raw`let gasRegistryRefreshFlight=null;
function v341DiagnosticSummary(){
 if(!window.__moitOpsToken||v54AgentRegistry.token!==window.__moitOpsToken)return null;
 const d=MoitAnalytics.v341Redacted(v341Assessment);
 if(!d)return null;
 if(v54AgentRegistry.stale&&v54GasSnapshot().ready){d.state='STALE';d.officialReady=false;}
 return d;
}
function v341Health(){
 const d=v341DiagnosticSummary();
 if(!d)return '';
 return ' | المستلم: '+(d.receivedRows??'غير متاح')+' | المقبول: '+d.acceptedRows+' | المعزول: '+d.quarantinedRows+' | '+Object.entries(d.reasonCounts).map(([k,n])=>k+': '+n).join('، ');
}
async function v341ShowDiagnostics(){
 const token=window.__moitOpsToken;if(!token)return;
 await gasRefreshRegistryUI(true);
 if(token!==window.__moitOpsToken)return;
 const dlg=document.getElementById('v341Diagnostics'),pre=dlg.querySelector('pre');
 pre.textContent=JSON.stringify(v341DiagnosticSummary()||{state:'UNAVAILABLE'},null,2);dlg.showModal();
}
`);
 swap("  return ready;\n }).catch(()=>false)","  if(status)status.textContent+=v341Health();\n  return ready;\n }).catch(()=>false)");
 swap('<div id="v33GasRegistryStatus"','<button id="v341DiagnosticsBtn" type="button" class="rounded-lg bg-slate-700 text-white px-3 py-2 text-xs font-bold">تشخيص السجل</button><div id="v33GasRegistryStatus"');
 swap("document.getElementById('v33GasRegistryRetry')?.addEventListener('click',()=>void gasRefreshRegistryUI(true));","document.getElementById('v33GasRegistryRetry')?.addEventListener('click',()=>void gasRefreshRegistryUI(true));document.getElementById('v341DiagnosticsBtn')?.addEventListener('click',()=>void v341ShowDiagnostics());");
 // Keep existing direct test/API call semantics. UI calls the preflight first and passes
 // the immutable result to the generator only after checking session/cancellation.
 swap('async function gasExport(kind,o,token){','async function v341Preflight(kind,o,token,filters=v34GasFilters(),cancelled=()=>false){');
 swap(' const filters=v34GasFilters();\n const ready=await gasRefreshRegistryUI();',' const ready=await gasRefreshRegistryUI();');
 swap(" const registryFresh=ready&&navigator.onLine&&!v54AgentRegistry.stale;"," if(cancelled()||token!==window.__moitOpsToken)return;\n const registryFresh=ready&&navigator.onLine&&!v54AgentRegistry.stale;");
 swap(" if(kind==='excel'){\n  saveStyledWorkbook(d.sections.map"," return v34Freeze({kind,o,d,title,subtitle});\n}\nfunction v341Generate(prepared,token){\n if(!prepared||token!==window.__moitOpsToken)return;\n const {kind,o,d,title,subtitle}=prepared;\n if(kind==='excel'){\n  saveStyledWorkbook(d.sections.map");
 swap("let gasRegistryRefreshFlight=null;\nfunction v341DiagnosticSummary",String.raw`let v341ExportFlight=null;
async function gasExport(kind,o,token){const prepared=await v341Preflight(kind,o,token);return v341Generate(prepared,token);}
async function v341StartExport(button,kind,o,token){
 if(v341ExportFlight||!token||token!==window.__moitOpsToken)return;
 const filters=Object.freeze({...v34GasFilters()}),options=Object.freeze({...o});
 const dlg=document.getElementById('v341Checking'),flight={cancelled:false};
 const cancel=()=>{flight.cancelled=true;};v341ExportFlight=flight;
 dlg.addEventListener('cancel',cancel);dlg.addEventListener('close',cancel);
 try{
  dlg.showModal();
  const prepared=await v341Preflight(kind,options,token,filters,()=>flight.cancelled);
  dlg.removeEventListener('close',cancel);if(dlg.open)dlg.close();
  if(!prepared||flight.cancelled||token!==window.__moitOpsToken)return;
  await window.moitVisualInline551(button,kind,()=>{if(!flight.cancelled&&token===window.__moitOpsToken)return v341Generate(prepared,token);});
 }finally{
  dlg.removeEventListener('cancel',cancel);dlg.removeEventListener('close',cancel);
  if(dlg.open)dlg.close();if(v341ExportFlight===flight)v341ExportFlight=null;
  if(token===window.__moitOpsToken&&button.isConnected)button.focus();
 }
}
let gasRegistryRefreshFlight=null;
function v341DiagnosticSummary`);
 for(const k of ['word','pdf','excel']){
  swap("window.moitVisualInline551(this,'"+k+"',()=>gasExport('"+k+"',o,token))","void v341StartExport(this,'"+k+"',o,token)");
 }
 // A second click cannot reopen options while preflight is in progress.
 const old="if(window.MoitVisual551.busy()||document.getElementById('v33GasExportOptions').open)return;";
 assert.equal(html.split(old).length,4);html=html.replaceAll(old,"if(v341ExportFlight||window.MoitVisual551.busy()||document.getElementById('v33GasExportOptions').open)return;");
 const extra='<dialog id="v341Diagnostics" dir="rtl" aria-labelledby="v341DiagTitle" style="width:min(94vw,620px);max-height:85vh;padding:20px;border:1px solid #cbd5e1;border-radius:16px"><h2 id="v341DiagTitle">تشخيص السجل — للقراءة فقط</h2><p>ملخص منزوّع الهوية. لا يحتوي على أسماء أو أرقام أو معرفات.</p><pre dir="ltr" style="white-space:pre-wrap;overflow:auto;background:#f1f5f9;padding:12px"></pre><form method="dialog"><button autofocus>إغلاق</button></form></dialog><dialog id="v341Checking" dir="rtl" aria-labelledby="v341CheckTitle" style="width:min(92vw,440px);padding:24px;border-radius:16px;border:1px solid #cbd5e1"><h2 id="v341CheckTitle">جارٍ التحقق من السجل ونطاق التقرير</h2><p role="status">التحقق يسبق تجهيز المستند.</p><form method="dialog"><button autofocus value="cancel">إلغاء</button></form></dialog>';
 swap('<dialog id="v33GasExportOptions"',extra+'<dialog id="v33GasExportOptions" aria-label="محتويات تقرير الغاز"');
 const css='<style id="v341ExportStyle">#v33GasExportOptions{box-shadow:0 18px 64px #0f172a35;padding:0!important;border-radius:18px!important}#v33GasExportOptions form{padding:20px}#v33GasExportOptions h2{background:#102a4e;color:white;margin:-20px -20px 14px;padding:17px 20px;border-radius:17px 17px 0 0}#v33GasExportOptions label{border-bottom:1px solid #e2e8f0;min-height:36px}#v33GasExportOptions button{min-height:36px;cursor:pointer}#v33GasExportOptions [data-v34-scope]{border-right:4px solid #b58c3c;border-radius:6px}#v33GasExportOptions :focus-visible,#v341Checking :focus-visible,#v341Diagnostics :focus-visible{outline:3px solid #0d9488;outline-offset:3px}#v33GasExportOptions form>div:last-child{position:sticky;bottom:0;background:white;padding:9px 0;border-top:1px solid #cbd5e1}dialog::backdrop{background:#0f172a66}</style>';
 const head=html.indexOf('</head>');assert(head>0&&head<html.indexOf('<body'),'document head boundary');html=html.slice(0,head)+css+html.slice(head);
 return html;
}
module.exports={enhance,enhanceAnalytics};
