'use strict';
const assert=require('node:assert/strict');
function stationUI(admin){
 const by=id=>document.getElementById(id),panel=by('moitStationPanel'),status=by('moitStationStatus'),name=by('moitStationName'),add=by('moitStationAdd'),list=by('moitStationList'),select=by('gasStationSelect'),ocr=by('gasOcrStationInput');
 let snapshot=null,flight=null,busy=false,epoch=0,readAt=0;
 const say=(s,error=false)=>{status.textContent=s;status.style.color=error?'#991b1b':'#166534';};
 const key=n=>String(n).normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/\s+/g,' ').trim().toLowerCase();
 function validate(j){
  if(j?.status!=='success'||j.contract!=='gas-source-stations-v1'||!Number.isSafeInteger(j.revision)||j.revision<0||!Array.isArray(j.rows)||j.rows.length<8)throw Error(j?.code||'STATION_RESPONSE_INVALID');
  const ids=new Set(),keys=new Set();
  for(const r of j.rows){if(!r||typeof r.id!=='string'||ids.has(r.id)||typeof r.name!=='string'||!r.name.trim()||!Number.isSafeInteger(r.revision)||r.revision<1||!Array.isArray(r.aliases))throw Error('STATION_RESPONSE_INVALID');ids.add(r.id);for(const n of [r.name,...r.aliases]){if(typeof n!=='string'||!key(n)||keys.has(key(n)))throw Error('STATION_RESPONSE_INVALID');keys.add(key(n));}}
  return j;
 }
 function render(){
  if(!snapshot)return;
  if(select){const old=select.value,placeholder=select.options[0]?.textContent||'اختر المحطة';const options=[new Option(placeholder,'')];for(const r of snapshot.rows)options.push(new Option(r.name,r.name));if(old&&!options.some(o=>o.value===old))options.push(new Option(old+' (اسم محفوظ سابقاً)',old));select.replaceChildren(...options);select.value=old;}
  if(ocr){let dl=by('moitStationDatalist');if(!dl){dl=document.createElement('datalist');dl.id='moitStationDatalist';ocr.after(dl);ocr.setAttribute('list',dl.id);}dl.replaceChildren(...snapshot.rows.map(r=>new Option(r.name,r.name)));}
  if(admin&&list&&!list.contains(document.activeElement)){list.replaceChildren();for(const r of snapshot.rows){const line=document.createElement('div'),label=document.createElement('input'),btn=document.createElement('button');line.style.cssText='display:flex;gap:6px;align-items:center;margin:5px 0';label.value=r.name;label.maxLength=80;label.setAttribute('aria-label','اسم '+r.name);label.style.cssText='flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:8px;padding:6px';btn.type='button';btn.textContent='حفظ الاسم';btn.disabled=busy;btn.addEventListener('click',()=>void write('gas_station_rename_v1',label.value,r));line.append(label,btn);list.append(line);}}
 }
 async function post(body){if(location.protocol==='file:')throw Error('شغّل START_PREVIEW.bat');if(!navigator.onLine)throw Error('لا يوجد اتصال');const url=document.querySelector('meta[name=moit-v54-production-endpoint]')?.content;if(!url)throw Error('STATION_ENDPOINT');const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),35000);try{const res=await fetch(url,{method:'POST',body:JSON.stringify(body),signal:ac.signal});const j=await res.json();if(!res.ok||j.status!=='success')throw Error(j.code||'STATION_REQUEST_FAILED');return validate(j);}finally{clearTimeout(timer);}}
 function accept(j){if(snapshot&&j.revision<snapshot.revision)return false;const changed=!snapshot||snapshot.revision!==j.revision;snapshot=j;readAt=Date.now();if(changed)render();return true;}
 async function refresh(force=false){if(busy)return;if(flight)return flight;if(!force&&Date.now()-readAt<15000)return;if(location.protocol==='file:'){say('شغّل ملف START_PREVIEW.bat للاتصال',true);return;}if(!navigator.onLine){say('غير متصل — القائمة الحالية محفوظة في النموذج',true);return;}const seq=epoch;flight=(async()=>{try{const j=await post({action:'gas_station_read_v1'});if(seq===epoch&&!busy){accept(j);say('تم تحديث المحطات المشتركة: '+j.rows.length);}}catch(e){if(seq===epoch&&!busy)say('تعذر تحديث المحطات ['+e.message+']',true);}finally{flight=null;}})();return flight;}
 async function write(action,value,row){
  if(busy)return;const n=String(value).trim().replace(/\s+/g,' ');if(n.length<2||n.length>80){say('أدخل اسم المحطة (2–80 حرفاً)',true);return;}
  busy=true;epoch++;add.disabled=true;say('جارٍ الحفظ في السجل المركزي…');
  try{
   const originalDate=by('visitDateInput')?.value,originalSelection=select?.value;let body={action,name:n};if(admin){if(!window.__moitOpsToken)throw Error('سجل الدخول إلى غرفة العمليات');if(row)Object.assign(body,{stationId:row.id,baseRevision:row.revision});}
   else{const dir=by('directorateSelect')?.value;if(!dir)throw Error('اختر المديرية');if(!moitDirSession(dir))await window.promptCloudPinBeforeSubmit(dir,'توثيق إضافة محطة مشتركة');if(dir!==by('directorateSelect')?.value||!moitDirSession(dir))throw Error('لم يتم توثيق المديرية');body.directorate=dir;}
   const j=await post(body);const selected=j.rows.find(r=>r.id===j.selectedId);if(!selected)throw Error('STATION_RECEIPT_INVALID');accept(j);
   if(!admin&&select&&body.directorate===by('directorateSelect')?.value&&originalDate===by('visitDateInput')?.value&&originalSelection===select.value){select.value=selected.name;select.dispatchEvent(new Event('change',{bubbles:true}));}
   name.value='';say('تم الحفظ المركزي: '+selected.name+' — متاح لجميع المديريات');
  }catch(e){say('لم يتأكد الحفظ ['+e.message+'] — حدّث القائمة قبل إعادة المحاولة',true);}
  finally{busy=false;add.disabled=false;if(admin&&list.contains(document.activeElement))document.activeElement.blur();render();}
 }
 add.addEventListener('click',()=>void write('gas_station_add_v1',name.value));
 name.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add.click();}});
 panel.addEventListener('toggle',()=>{if(panel.open)void refresh(true);});
 list?.addEventListener('focusout',()=>queueMicrotask(()=>{if(!list.contains(document.activeElement))render();}));
 by('moitStationRefresh').addEventListener('click',()=>void refresh(true));
 select?.addEventListener('focus',()=>void refresh());
 by('directorateSelect')?.addEventListener('change',()=>void refresh());
 window.addEventListener('online',()=>void refresh(true));window.addEventListener('focus',()=>void refresh());
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
 const timer=setInterval(()=>{if(!document.hidden)void refresh();},60000);
 window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
 window.MoitStationRegistry={names:()=>snapshot?snapshot.rows.map(r=>r.name):[],resolve:n=>snapshot?.rows.find(r=>[r.name,...r.aliases].some(a=>key(a)===key(n)))?.name||n,refresh};
 void refresh(true);
}
function enhance(html,admin){
 function once(a,b){assert.equal(html.split(a).length,2,'station anchor '+a.slice(0,80));html=html.replace(a,()=>b);}
 const markup='<details id="moitStationPanel" class="no-print" style="margin:7px 0;padding:8px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;color:#0f2942;font-size:12px"><summary style="cursor:pointer;font-weight:800">'+(admin?'🏭 إدارة المحطات المصدرية المشتركة':'➕ إضافة محطة جديدة')+'</summary><div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><input id="moitStationName" maxlength="80" placeholder="اسم المحطة" aria-label="اسم المحطة الجديدة" style="min-width:120px;flex:1;border:1px solid #cbd5e1;border-radius:8px;padding:6px"><button id="moitStationAdd" type="button" style="background:#0d6e6e;color:white;border-radius:8px;padding:6px 10px;font-weight:800">إضافة</button><button id="moitStationRefresh" type="button" style="border:1px solid #cbd5e1;border-radius:8px;padding:6px">تحديث</button></div><div id="moitStationStatus" role="status" aria-live="polite" style="margin-top:5px"></div>'+(admin?'<div id="moitStationList"></div><small>تعديل الاسم فقط؛ الحذف ممنوع، والأسماء التاريخية محفوظة.</small>':'')+'</details>';
 if(admin){
  once(" if(body.action!=='admin_verify_pin'){"," if(body.action==='gas_station_read_v1'){body={action:'gas_station_read_v1'};}else if(body.action!=='admin_verify_pin'){");
  const a='        <!-- v47: بطاقة الوكلاء الموقفين والتغطيات المجمّعة لعموم عدن -->';once(a,markup+'\n'+a);
 }else{
  once(" if(body.action==='agent_registry_choices_v3'){"," if(body.action==='gas_station_read_v1'){body={action:'gas_station_read_v1'};}else if(body.action==='agent_registry_choices_v3'){");
  once("'change_dir_pin','agent_registry_choices_v3'].includes(body.action)","'change_dir_pin','agent_registry_choices_v3','gas_station_read_v1'].includes(body.action)");
  const a='              <option value="محطة أخرى">محطة أخرى</option>\n            </select>';once(a,a+'\n'+markup);
  once('r.gasStation===station&&r.reportId','(window.MoitStationRegistry?.resolve(r.gasStation)||r.gasStation)===(window.MoitStationRegistry?.resolve(station)||station)&&r.reportId');
  const old="['منشأة البريقة','محطة جعولة','محطة العريش','محطة بئر أحمد','محطة روان','إنماء','الحسوة','محطة أخرى']";
  once(old+'.includes(stationOut)',"Array.from(document.getElementById('gasStationSelect').options,o=>o.value).includes(window.MoitStationRegistry?.resolve(stationOut)||stationOut)");
  once("?stationOut:'';","?(window.MoitStationRegistry?.resolve(stationOut)||stationOut):'';");
  once("['','منشأة البريقة','محطة جعولة','محطة العريش','محطة بئر أحمد','محطة روان','إنماء','الحسوة','محطة أخرى'].forEach","Array.from(document.getElementById('gasStationSelect').options,o=>o.value).forEach");
 }
 const at=html.lastIndexOf('</body>');assert(at>0);return html.slice(0,at)+'<script id="moit-shared-stations">document.addEventListener("DOMContentLoaded",()=>('+stationUI.toString()+')('+admin+'));</script>\n'+html.slice(at);
}
module.exports={enhance};
