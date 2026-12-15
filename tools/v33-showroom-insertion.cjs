'use strict';
const assert=require('node:assert/strict');
// Shared pure insertion plan; no credentials, network, report write or registry write.
function plan({scope,registry,rows,limit=500,normalize}){
 const unavailable={state:'UNKNOWN',add:[],existing:0,conflicts:0};
 if(!scope||!registry||registry.dir!==scope||registry.enabled!==true||registry.contract!=='gas-agent-v2'||!Number.isFinite(registry.readAt)||!Array.isArray(registry.rows)||!Array.isArray(rows)||typeof normalize!=='function')return unavailable;
 const ids=new Set(),showrooms=[];
 for(const a of registry.rows){
  if(!a||a.directorate!==scope||typeof a.agentId!=='string'||!a.agentId||typeof a.name!=='string'||!a.name.trim()||!['ACTIVE','INACTIVE'].includes(a.status)||!['agent','showroom'].includes(a.type)||!Number.isSafeInteger(a.revision)||a.revision<1||ids.has(a.agentId))return unavailable;
  ids.add(a.agentId);
  const key=normalize(a.name);if(!key)return unavailable;
  if(a.status==='ACTIVE'&&a.type==='showroom')showrooms.push(a);
 }
 const existingIds=new Set(),legacyNames=new Set(),empty=[];
 for(let i=0;i<rows.length;i++){
  const r=rows[i];if(r.agentId)existingIds.add(r.agentId);
  else if(r.agent&&normalize(r.agent))legacyNames.add(normalize(r.agent));
  if(r.empty===true)empty.push(i);
 }
 let existing=0,conflicts=0;
 const add=[];
 for(const sh of showrooms){
  if(existingIds.has(sh.agentId)){existing++;continue;}
  // An unresolved legacy name is never silently attached or duplicated.
  // Different already identified entities are not merged by name.
  if(legacyNames.has(normalize(sh.name))){conflicts++;continue;}
  add.push({agentId:sh.agentId,revision:sh.revision,name:sh.name,addr:typeof sh.addr==='string'?sh.addr:'',phone:typeof sh.phone==='string'?sh.phone:'',type:'showroom'});
 }
 if(rows.length>limit||add.length>empty.length+Math.max(0,limit-rows.length))return {state:'CAPACITY',add:[],existing,conflicts,needed:add.length,available:rows.length>limit?0:empty.length+Math.max(0,limit-rows.length)};
 return {state:showrooms.length?'READY':'CONFIRMED_EMPTY',existing,conflicts,add:add.map((x,i)=>({...x,reuse:empty[i]??null}))};
}
function districtHandler(){
 const dir=document.getElementById('directorateSelect')?.value||'',date=document.getElementById('visitDateInput')?.value||'',generation=v54DirRegistrySeq;
 if(!dir||!date){showToast('حدد المديرية وتاريخ الكشف أولاً','⚠️');return;}
 if(window.__moitDirectSubmitBusy||document.querySelector('main')?.inert)return;
 if(document.getElementById('v54GasZeroConfirmed')?.checked){showToast('ألغ تأكيد عدم التوزيع صراحةً قبل إدراج المعارض','⚠️');return;}
 if(window.__loadedReportExtra?.opsGasAuthority){showToast('كشف معتمد من غرفة العمليات؛ استخدم مسار تعديل الغاز المحمي عند توفره','⚠️');return;}
 const tbody=document.getElementById('gasTbody'),nodes=Array.from(tbody.rows),registry=v33PublicRuntime.visible(dir);
 const fields=['agent','loc','phone','qty','status','notes'];
 const value=(tr,k)=>tr.querySelector('.gas-'+k)?.value??'';
 const model=nodes.map(tr=>{
  const values=Object.fromEntries(fields.map(k=>[k,value(tr,k)])),snapshot=tr._gasSnapshot;
  // Unknown snapshot metadata, even when no name is displayed, is protected.
  const extra=!!snapshot&&Object.keys(snapshot).some(k=>{
   const v=snapshot[k];if(v===null||v===undefined||v==='')return false;
   return !(k==='status'&&v==='صرف طبيعي');
  });
  const invalid=Array.from(tr.querySelectorAll('input')).some(x=>x.validity.badInput);
  const unknown=Array.from(tr.querySelectorAll('input,select,textarea')).some(x=>!fields.some(k=>x.classList.contains('gas-'+k))&&(x.type==='checkbox'||x.type==='radio'?x.checked:!!x.value));
  return {...values,agentId:snapshot?.agentId,empty:!extra&&!invalid&&!unknown&&!tr._v3ContactSelection&&fields.every(k=>k==='status'?values[k]==='صرف طبيعي'||values[k]==='':values[k]==='')};
 });
 // Use existing strict identity normalization, never a fuzzy or address match.
 const identityModel=MoitAnalytics.gasRegistryV24Snapshot(registry);
 if(!identityModel.ready){showToast('تعذر التحقق من هويات السجل؛ يلزم تحديث القائمة','⚠️');return;}
 // Use the existing strict identity model; additionally fold variants only
 // to flag unresolved legacy conflicts, never to assign an identity.
 const norm=s=>identityModel.strict(s).replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/\s/g,'');
 const result=v33ShowroomPlan({scope:dir,registry,rows:model,normalize:norm});
 if(result.state==='UNKNOWN'){showToast('السجل المؤكد غير متاح؛ يمكنك إدخال الصف يدويًا أو تحديث القائمة','⚠️');return;}
 if(result.state==='CAPACITY'){showToast('لا يمكن إدراج الدفعة كاملة: المطلوب '+result.needed+' والمتاح '+result.available+'؛ لم تتغير الصفوف','⚠️');return;}
 if(result.state==='CONFIRMED_EMPTY'){showToast('لا توجد معارض نشطة في آخر سجل مؤكد للمديرية','ℹ️');return;}
 if(!result.add.length){showToast('الموجود سابقًا: '+result.existing+' | بحاجة للمراجعة: '+result.conflicts,'ℹ️');return;}
 if(document.getElementById('directorateSelect')?.value!==dir||document.getElementById('visitDateInput')?.value!==date||generation!==v54DirRegistrySeq||v33PublicRuntime.visible(dir)!==registry){showToast('تغير نطاق السجل؛ أعد المحاولة','⚠️');return;}
 const created=[];let appended=0;
 try{
  // Create new rows with the original append and contact helpers. Do not
  // mutate any existing meaningful row, including explicit zero.
  for(const entry of result.add){
   const index=entry.reuse===null?nodes.length+(++appended):entry.reuse+1;
   const tr=appendGasRow(index,{agent:entry.name,agentId:entry.agentId,agentRevision:entry.revision,qty:'',status:'معرض الشركة',notes:'بيع مباشر'});
   created.push({entry,tr});
   v3ApplySelectedAgentContact(tr,{...entry,source:'central'});
   tr.querySelector('.gas-status').value='معرض الشركة';
   applyGasRowVisualStyle(tr);
  }
 }catch(e){for(const x of created)x.tr.remove();showToast('تعذر تجهيز المعارض؛ لم تتغير الصفوف السابقة','⚠️');return;}
 for(const x of created)if(x.entry.reuse!==null)nodes[x.entry.reuse].replaceWith(x.tr);
 recalculateKPIs();updateGasStatusSummaries();
 // Notify the existing draft capture path once; no central write.
 tbody.dispatchEvent(new Event('input',{bubbles:true}));
 showToast('المضاف: '+created.length+' | الموجود سابقًا: '+result.existing+' | بحاجة للمراجعة: '+result.conflicts,'🏢');
}
function enhance(html){
 const label='🏢 معرض الشركة (200)';
 assert.equal(html.split(label).length,2,'old showroom label anchor');
 html=html.replace(label,'🏢 إدراج معارض الشركة');
 const start=html.indexOf("      document.getElementById('addShowroomGasRowBtn')?.addEventListener('click', () => {");
 const end=html.indexOf("      refreshGasAgentsDatalist();",start);
 assert(start>0&&end>start&&html.slice(start,end).includes("showrooms.forEach(sh =>"));
 html=html.slice(0,start)+"      const v33ShowroomPlan=("+plan.toString()+");\n      document.getElementById('addShowroomGasRowBtn')?.addEventListener('click',"+districtHandler.toString()+");\n"+html.slice(end);
 return html;
}
module.exports={plan,enhance};
