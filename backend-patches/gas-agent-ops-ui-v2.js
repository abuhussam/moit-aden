/* Operations UI: open only for an authenticated admin; no production writes until explicit approval. */
(function(){
'use strict';
const by=id=>document.getElementById(id),E=GasAgentRecoveryV2,X=GasAgentExcelV2;
const modal=by('ga2Dialog');if(!modal)return;
const fields=E.FIELDS,labels={name:'الاسم',addr:'العنوان',phone:'الجوال',phone2:'الجوال الثاني',notes:'الملاحظات',coverage:'التغطية',type:'التصنيف',status:'الاعتماد'};
const kinds={ADD:'إضافة',UPDATE:'تحديث',ENRICH_MISSING:'استكمال',UNCHANGED:'مطابق',REVIEW_CONFLICT:'مراجعة',INVALID:'غير صالح',EXCLUDED:'مستبعد'};
let token='',registry=[],plan=null,wb=null,choices=[],busy=false,view='registry',activeEdit=null,batch=null;
const approved=new Map();
function node(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;}
const current=()=>modal.open&&token&&token===window.__moitOpsToken;
const msg=t=>{by('ga2Message').textContent=t;};
const allButtons=()=>[...modal.querySelectorAll('button,input,select')].filter(n=>n.id!=='ga2Close');
function setBusy(x){busy=x;for(const n of allButtons()){if(x){n.dataset.ga2Disabled=n.disabled?'1':'0';n.disabled=true;}else if(n.dataset.ga2Disabled!==undefined){n.disabled=n.dataset.ga2Disabled==='1';delete n.dataset.ga2Disabled;}}by('ga2Close').disabled=x;}
async function req(action,data={},ms=45000){
 if(!current())throw Error('يلزم جلسة غرفة العمليات');const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),ms);
 try{const res=await fetch(getBakedUrl(),{method:'POST',signal:ctrl.signal,body:JSON.stringify({action,...data})});const j=await res.json();
 if(!current())throw Error('تغيرت جلسة الإدارة');if(!res.ok||j.status!=='success'){const err=Error(j.error||'تعذر تأكيد الخدمة');err.code=j.code||'';throw err;}return j;}finally{clearTimeout(tm);}
}
function db(){return new Promise((ok,no)=>{const r=indexedDB.open('moit-gas-agent-v2-outbox',1);r.onupgradeneeded=()=>r.result.createObjectStore('jobs');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(Error('مخزن الاستئناف مشغول'));});}
async function store(mode,val){const d=await db();try{return await new Promise((ok,no)=>{const tx=d.transaction('jobs',mode==='get'?'readonly':'readwrite'),s=tx.objectStore('jobs'),r=mode==='get'?s.get('admin'):mode==='put'?s.put(val,'admin'):s.delete('admin');tx.oncomplete=()=>ok(r.result);tx.onabort=tx.onerror=()=>no(tx.error||r.error);});}finally{d.close();}}
function selectOptions(n,options){n.replaceChildren();for(const [v,t] of options){const op=node('option',t);op.value=v;n.append(op);}}
function show(mode){view=mode;by('ga2ExcelBox').hidden=mode!=='excel';by('ga2EditBox').hidden=mode!=='edit';by('ga2PlanActions').hidden=mode!=='plan';by('ga2List').replaceChildren();by('ga2Summary').textContent='';}
function table(headers){const t=node('table',null,'w-full text-xs text-right border-collapse');const h=node('thead'),r=node('tr');for(const a of headers)r.append(node('th',a,'p-2 border bg-slate-100 whitespace-nowrap'));h.append(r);t.append(h);const body=node('tbody');t.append(body);by('ga2List').append(t);return body;}
function cell(tr,t){tr.append(node('td',t,'p-2 border align-top break-words'));}
function editAgent(a,dir){show('edit');activeEdit=a||null;by('ga2EditDir').value=a?.directorate||dir||E.DIRS[0];by('ga2EditDir').disabled=!!a;for(const f of fields)by('ga2Edit_'+f).value=a?.[f]??(f==='type'?'agent':f==='status'?'ACTIVE':'');by('ga2Summary').textContent=a?'تعديل معرف ثابت: '+a.agentId:'إضافة وكيل جديد';}
function registryView(){show('registry');const q=E.strict(by('ga2Search').value),di=by('ga2Filter').value;const body=table(['المديرية','اسم الوكيل','الجوال','العنوان','الحالة','الإجراء']);
 for(const a of registry){if(di&&a.directorate!==di||q&&!E.strict([a.name,a.phone,a.phone2,a.addr].join(' ')).includes(q))continue;const tr=node('tr');cell(tr,a.directorate);cell(tr,a.name);cell(tr,[a.phone,a.phone2].filter(Boolean).join(' / '));cell(tr,a.addr);cell(tr,a.status==='ACTIVE'?'نشط':'غير نشط');const td=node('td'),b=node('button','تعديل','px-2 py-1 rounded bg-slate-100');b.type='button';b.addEventListener('click',()=>editAgent(a));td.append(b);tr.append(td);body.append(tr);}
 by('ga2Summary').textContent='السجل المركزي: '+registry.length+' | المعروض: '+body.children.length;
}
async function load(){const r=await req('agent_registry_read');if(r.centralWriteContract!=='gas-agent-v2'||!r.enabled||!Array.isArray(r.rows))throw Error('الإصدار الخلفي الجديد غير مفعل؛ لم يتم إجراء أي تغيير');registry=r.rows;registryView();}
function planView(p,keep=false){
 if(!keep){plan=p;approved.clear();}
 show('plan');const di=by('ga2Filter').value,q=E.strict(by('ga2Search').value);
 by('ga2Summary').textContent=Object.entries(p.counts||{}).map(([k,v])=>(kinds[k]||k)+': '+v).join(' | ')+' | مستبعدات المصدر: '+(p.rejected?.length||0);
 const body=table(['اختيار','المديرية / الاسم','النتيجة','قبل ← بعد / الدليل','اعتماد الجديد']);
 for(const r of p.rows||[]){if(di&&r.directorate!==di||q&&!E.strict(r.name).includes(q))continue;
 const tr=node('tr');const td=node('td'),ch=node('input');ch.type='checkbox';ch.disabled=!r.ticket;ch.checked=!!approved.get(r.index)?.selected;
 ch.addEventListener('change',()=>approved.set(r.index,{...approved.get(r.index),selected:ch.checked}));td.append(ch);tr.append(td);
 cell(tr,r.directorate+' / '+r.name);cell(tr,(kinds[r.kind]||r.kind)+(r.issues?.length?' — '+r.issues.join(', '):''));
 const d=node('td',null,'p-2 border align-top');for(const f of r.changes||[]){d.append(node('div',labels[f]+': '+(r.before?.[f]||'غير مرصود')+' ← '+(r.desired?.[f]||'غير مرصود')));}
 if(r.candidate?.observedPhones?.length)d.append(node('div','الهواتف المرصودة: '+r.candidate.observedPhones.join(' / ')));
 if(r.candidate?.observedAddresses?.length)d.append(node('div','العناوين المرصودة: '+r.candidate.observedAddresses.join(' / ')));
 if(r.candidate?.evidence?.length){const det=node('details');det.append(node('summary','أدلة التقارير: '+r.candidate.evidence.length));for(const e of r.candidate.evidence){det.append(node('div',[e.date,e.reportId,'صف '+e.row,e.raw?.status,e.raw?.notes].filter(Boolean).join(' | ')));}d.append(det);}
 if(r.kind==='REVIEW_CONFLICT'){const a=registry.find(x=>x.agentId===r.agentId);const b=node('button',a?'مراجعة السجل القائم':'مراجعة وإضافة يدوية','rounded bg-amber-100 px-2 py-1');b.type='button';b.addEventListener('click',()=>{if(a)editAgent(a);else {editAgent(null,r.directorate);by('ga2Edit_name').value=r.name;by('ga2Edit_addr').value=r.candidate?.addr||'';by('ga2Edit_phone').value=r.candidate?.phone||'';by('ga2Edit_phone2').value=r.candidate?.phone2||'';by('ga2Edit_type').value=r.candidate?.type||'agent';}});d.append(b);}
 tr.append(d);
 const st=node('td');if(r.kind==='ADD'&&!r.desired?.status){const sel=node('select');selectOptions(sel,[['','حدد الاعتماد'],['ACTIVE','نشط'],['INACTIVE','غير نشط']]);sel.value=approved.get(r.index)?.status||'';sel.addEventListener('change',()=>approved.set(r.index,{...approved.get(r.index),status:sel.value}));st.append(sel);}else st.textContent=r.desired?.status||'—';tr.append(st);body.append(tr);
 }
 if(p.rejected?.length){const det=node('details');det.append(node('summary','الصفوف المستبعدة ('+p.rejected.length+')'));for(const r of p.rejected)det.append(node('div',[r.reason,r.directorate,r.date,r.reportId,r.row].filter(Boolean).join(' | ')));by('ga2List').append(det);}
}
function renderMapping(){
 const sheet=choices.find(x=>x.name===by('ga2Sheet').value);if(!sheet)return;
 selectOptions(by('ga2Header'),sheet.headers.map((h,i)=>[String(i),'صف '+(h.header+1)+' — '+h.score+' أعمدة']));
 mapping();
}
function mapping(){
 const c=choices.find(x=>x.name===by('ga2Sheet').value),h=c?.headers[Number(by('ga2Header').value||0)];const box=by('ga2Mapping');box.replaceChildren();if(!h){msg('لم تُكتشف ترويسة؛ استخدم نموذج Excel أو اختر ورقة صحيحة');return;}
 const sheet=wb.Sheets[c.name],r=XLSX.utils.decode_range(sheet['!ref']),row=r.s.r+h.header;
 for(const f of Object.keys(X.aliases)){const label=node('label',labels[f]||({directorate:'المديرية',agentId:'المعرف'}[f]));const sel=node('select');sel.dataset.field=f;
 const opts=[['','غير محدد']];for(let j=r.s.c;j<=r.e.c;j++){const v=sheet[XLSX.utils.encode_cell({r:row,c:j})]?.v;opts.push([String(j-r.s.c),XLSX.utils.encode_col(j)+' — '+String(v??'')]);}
 selectOptions(sel,opts);sel.value=h.cols[f]??'';label.append(sel);box.append(label);}
 if(h.duplicates.length)msg('ترويسات مكررة؛ راجع تعيين الأعمدة');
}
async function run(fn){if(busy||!current())return;setBusy(true);try{await fn();}catch(e){msg(e.message||'تعذر التنفيذ');}finally{setBusy(false);}}
function verifyReceipt(j,item){const a=j.agent,t=item.ticket||item.payload;const desired=item.ticket?{...t.desired,status:t.desired.status||item.approvedStatus}:t.agent;
 if(!a||a.operationId!==t.operationId||a.revision!==t.baseRevision+1||!a.agentId||t.agentId&&a.agentId!==t.agentId||a.directorate!==(t.directorate||desired.directorate))throw Error('إيصال غير مطابق');
 for(const f of fields)if(E.str(a[f])!==E.str(desired[f])&&!(f==='name'&&E.strict(a[f])===E.strict(desired[f])))throw Error('محتوى الإيصال غير مطابق: '+f);
}
async function processBatch(alreadyLocked=false){
 if(!batch||!Array.isArray(batch.items))throw Error('لا توجد دفعة');
 const work=async()=>{for(let start=0;start<batch.items.length;){const item=batch.items[start++];if(!current())throw Error('تغيرت الجلسة؛ الدفعة محفوظة للاستئناف');if(item.state==='done'||item.state==='conflict')continue;
 if(item.ticket){
 const chunk=[item];while(start<batch.items.length&&chunk.length<20){const n=batch.items[start];if(!n.ticket||n.state==='done'||n.state==='conflict')break;chunk.push(n);start++;}
 // The same approved operations are durably retained until ALL receipts are validated.
 try{const result=await req('gas_agent_v2_batch_apply',{items:chunk.map(x=>({ticket:x.ticket,signature:x.signature,approvedStatus:x.approvedStatus,approved:true}))},90000);
 if(result.contract==='gas-agent-batch-v22-rejected'){if(!Array.isArray(result.operationIds)||result.operationIds.length!==chunk.length||chunk.some((x,i)=>x.ticket.operationId!==result.operationIds[i]))throw Error('رد الرفض غير مطابق');chunk.forEach(x=>{x.state='conflict';x.error=result.error||'تعارض في الدفعة؛ أعد المعاينة';});await store('put',batch);msg('لم تُكتب الدفعة المتعارضة؛ راجع المعاينة');continue;}
 if(result.contract!=='gas-agent-batch-v22'||!Array.isArray(result.receipts)||result.receipts.length!==chunk.length)throw Error('إيصالات الدفعة غير مكتملة');
 chunk.forEach((x,i)=>verifyReceipt(result.receipts[i],x));chunk.forEach((x,i)=>{const a=result.receipts[i].agent;x.state='done';x.receipt={agentId:a.agentId,revision:a.revision,operationId:a.operationId};});
 await store('put',batch);msg('تم تأكيد '+batch.items.filter(x=>x.state==='done').length+' من '+batch.items.length);
 }catch(e){await store('put',batch);throw Error('الدفعة محفوظة للاستئناف؛ لم يتم اعتبار أي طلب غير مؤكد ناجحاً: '+e.message);}
 continue;
 }
 let j;try{const t=item.ticket||item.payload;
 // Always query the same operation before any retry. PREPARED resumes with the same ID.
 const status=await req('gas_agent_v2_status',{operationId:t.operationId});
 if(status.found&&status.state==='COMMITTED')j=status;
 else j=item.ticket?await req('gas_agent_v2_apply',{ticket:t,signature:item.signature,approvedStatus:item.approvedStatus,approved:true}):await req('gas_agent_v2_write',item.payload);
 verifyReceipt(j,item);item.state='done';item.receipt={agentId:j.agent.agentId,revision:j.agent.revision,operationId:j.agent.operationId};
 }catch(e){if(['REVISION_CONFLICT','DUPLICATE_AGENT','PLAN_EXPIRED','INVALID_PLAN','VALIDATION_ERROR','FORBIDDEN','OPERATION_CONFLICT','IDENTITY_REVIEW','PHONE_CONFLICT'].includes(e.code)){item.state='conflict';item.error=e.message;}else{item.state='pending';await store('put',batch);throw e;}}
 await store('put',batch);const done=batch.items.filter(x=>x.state==='done').length;msg('تم تأكيد '+done+' من '+batch.items.length+'؛ التعارضات '+batch.items.filter(x=>x.state==='conflict').length);
 }};
 if(alreadyLocked)await work();else {if(!navigator.locks)throw Error('هذا المتصفح لا يدعم حماية التزامن؛ استخدم متصفحاً حديثاً');return navigator.locks.request('moit-gas-agent-v2-admin',{ifAvailable:true},async lock=>{if(!lock)throw Error('دفعة أخرى تعمل في تبويب آخر');batch=await store('get');if(!batch)throw Error('لا توجد دفعة');return processBatch(true);});}
 const conflicts=batch.items.filter(x=>x.state==='conflict');
 const done=batch.items.filter(x=>x.state==='done').length,total=batch.items.length;
 if(!conflicts.length){await store('delete');batch=null;}else{await store('put',batch);}
 await load();if(typeof syncFromCloud==='function')await syncFromCloud();msg('الحفظ المركزي المؤكد: '+done+'/'+total+' | يحتاج مراجعة: '+conflicts.length+(conflicts.length?' — '+conflicts.map(x=>x.error).join('؛ '):''));
}
async function startBatch(items){if(!navigator.locks)throw Error('يتطلب الاستيراد متصفحاً حديثاً يدعم قفل التبويبات');await navigator.locks.request('moit-gas-agent-v2-admin',{ifAvailable:true},async lock=>{if(!lock)throw Error('دفعة أخرى تعمل في تبويب آخر');const old=await store('get');if(old)throw Error('توجد دفعة سابقة؛ استأنفها أو أغلق التعارضات أولاً');batch={items,createdAt:Date.now()};await store('put',batch);await processBatch(true);});}
by('ga2Open').addEventListener('click',async()=>{if(modal.open||!window.__moitOpsToken)return;token=window.__moitOpsToken;modal.showModal();msg('جاري التحقق من الخدمة...');await run(async()=>{await load();batch=await store('get');msg(batch?'توجد دفعة محفوظة؛ استخدم استئناف الدفعة':'السجل المركزي جاهز');});});
by('ga2Close').addEventListener('click',()=>{if(!busy){modal.close();token='';registry=[];plan=null;wb=null;choices=[];approved.clear();by('ga2List').replaceChildren();by('ga2Mapping').replaceChildren();by('ga2File').value='';}});
modal.addEventListener('cancel',e=>{e.preventDefault();by('ga2Close').click();});
by('ga2Registry').addEventListener('click',()=>run(load));
by('ga2Search').addEventListener('input',()=>{if(!busy){if(view==='registry')registryView();else if(view==='plan')planView(plan,true);}});
by('ga2Filter').addEventListener('change',()=>{if(!busy){if(view==='registry')registryView();else if(view==='plan')planView(plan,true);}});
by('ga2New').addEventListener('click',()=>editAgent(null,by('ga2Filter').value));
by('ga2Legacy').addEventListener('click',()=>run(async()=>{show('legacy');const j=await req('gas_agent_v2_legacy_review');by('ga2Summary').textContent='مرشحات الأجهزة: '+j.total+' | أول '+j.rows.length;const b=table(['المديرية','الاسم / المصدر','البيانات المرصودة','النتيجة','المراجعة']);for(const r of j.rows){const tr=node('tr');cell(tr,r.directorate);cell(tr,r.candidate.name+' | '+r.actor);cell(tr,[r.candidate.phone,r.candidate.phone2,r.candidate.addr].filter(Boolean).join(' | '));cell(tr,[r.kind,...r.issues].join(' | '));const td=node('td');const edit=node('button','مراجعة البيانات','rounded bg-amber-100 p-1');edit.type='button';edit.addEventListener('click',()=>{const a=registry.find(a=>a.directorate===r.directorate&&E.strict(a.name)===E.strict(r.candidate.name));editAgent(a||null,r.directorate);if(!a){for(const f of ['name','addr','phone','phone2','notes','coverage'])by('ga2Edit_'+f).value=r.candidate[f]||'';}});const resolve=node('button','إغلاق بعد المراجعة','rounded bg-slate-100 p-1');resolve.type='button';resolve.addEventListener('click',()=>run(async()=>{const reason=prompt('سبب إغلاق المراجعة بعد التأكد من السجل المركزي');if(!reason)return;await req('gas_agent_v2_legacy_resolve',{offerId:r.offerId,reason});tr.remove();msg('تم توثيق قرار المراجعة؛ لم يُحذف أي وكيل');}));td.append(edit,resolve);tr.append(td);b.append(tr);}}));
by('ga2History').addEventListener('click',()=>run(async()=>{show('history');const j=await req('gas_agent_v2_history');by('ga2Summary').textContent='آخر '+j.rows.length+' عملية من '+j.total;const body=table(['الوقت','المنفذ / المصدر','المديرية','الحالة','قبل / بعد','الاستعادة']);for(const r of j.rows){const tr=node('tr');cell(tr,r.createdAt);cell(tr,[r.actor,r.source,r.reason].filter(Boolean).join(' / '));cell(tr,r.directorate);cell(tr,r.state);cell(tr,JSON.stringify(r.before)+' ← '+JSON.stringify(r.after));const td=node('td');if(r.before&&r.state==='COMMITTED'){const restore=node('button','معاينة الاستعادة','rounded bg-amber-100 p-1');restore.type='button';restore.addEventListener('click',()=>run(async()=>{const p=await req('gas_agent_v2_restore_plan',{operationId:r.operationId});if(!confirm('استعادة القيم السابقة للوكيل '+p.current.name+'؟ ستسجل مراجعة جديدة ولن يحذف التاريخ.'))return;await startBatch([{ticket:p.ticket,signature:p.signature,approvedStatus:'',state:'pending'}]);}));td.append(restore);}tr.append(td);body.append(tr);}}));
by('ga2Historical').addEventListener('click',()=>run(async()=>{msg('معاينة التقارير للقراءة فقط...');const j=await req('gas_agent_v2_plan',{source:'historical'},90000);planView(j);msg('لم يُحفظ أي سجل. اختر الصفوف وحدد اعتماد الجديد.');}));
by('ga2Template').addEventListener('click',()=>run(async()=>{XLSX.writeFile(X.exportBook(XLSX,[]),'نموذج_سجل_الوكلاء.xlsx');}));
by('ga2Export').addEventListener('click',()=>run(async()=>{await load();XLSX.writeFile(X.exportBook(XLSX,registry),'سجل_الوكلاء_المركزي.xlsx');}));
by('ga2File').addEventListener('change',()=>run(async()=>{const f=by('ga2File').files?.[0];if(!f)return;if(!/\.xlsx$/i.test(f.name)||f.size>5*1024*1024)throw Error('ملف xlsx بحد أقصى 5 MB');wb=XLSX.read(new Uint8Array(await f.arrayBuffer()),{type:'array',cellFormula:true,cellNF:true});choices=X.inspect(wb,XLSX);show('excel');selectOptions(by('ga2Sheet'),choices.filter(c=>c.headers.length).map(c=>[c.name,c.name]));if(!by('ga2Sheet').options.length)throw Error('لا توجد ترويسة معروفة');renderMapping();msg('اختر الورقة والمديرية عند الحاجة وراجع تعيين الأعمدة');}));
by('ga2Sheet').addEventListener('change',renderMapping);by('ga2Header').addEventListener('change',mapping);
by('ga2Analyze').addEventListener('click',()=>run(async()=>{const c=choices.find(x=>x.name===by('ga2Sheet').value),h=c?.headers[Number(by('ga2Header').value||0)];if(!h)throw Error('اختر ترويسة');const cols={};for(const s of by('ga2Mapping').querySelectorAll('select'))if(s.value!=='')cols[s.dataset.field]=Number(s.value);
 const parsed=X.parse(wb,XLSX,c.name,h.header,cols,by('ga2DefaultDir').value);const j=await req('gas_agent_v2_plan',{source:'excel',candidates:parsed.candidates});j.rejected=parsed.excluded;planView(j);msg('معاينة فقط — لم يتم حفظ البيانات');}));
by('ga2SelectSafe').addEventListener('click',()=>{if(!plan||busy)return;for(const r of plan.rows)if(r.ticket)approved.set(r.index,{...approved.get(r.index),selected:true});planView(plan,true);});
by('ga2ApproveActive').addEventListener('click',()=>{if(!plan||busy||!confirm('هل تعتمد الوكلاء الجدد المحددين كنشطين في السجل؟'))return;for(const r of plan.rows)if(r.kind==='ADD'&&approved.get(r.index)?.selected&&!r.desired?.status)approved.set(r.index,{selected:true,status:'ACTIVE'});planView(plan,true);});
by('ga2Apply').addEventListener('click',()=>run(async()=>{const items=[];for(const r of plan?.rows||[]){const choice=approved.get(r.index);if(!r.ticket||!choice?.selected)continue;if(r.kind==='ADD'&&!r.desired.status&&!choice.status)throw Error('حدد اعتماد جميع الوكلاء الجدد المختارين');items.push({ticket:r.ticket,signature:r.signature,approvedStatus:choice.status||'',state:'pending'});}if(!items.length)throw Error('اختر سجلاً آمناً واحداً على الأقل');if(!confirm('اعتماد '+items.length+' عملية إضافة أو تحديث فقط؟ لن يتم حذف أي وكيل.'))return;await startBatch(items);}));
by('ga2Resume').addEventListener('click',()=>run(async()=>{batch=await store('get');if(batch){await processBatch();return;}const pending=await req('gas_agent_v2_recover_batch',{preview:true});if(!pending.count){msg('لا توجد عمليات معلقة على الجهاز أو الخادم');return;}if(!confirm('توجد '+pending.count+' عملية سبق اعتمادها ولم يتأكد حفظها. استئنافها من سجل الخادم دون إنشاء عمليات جديدة؟'))return;const result=await req('gas_agent_v2_recover_batch',{approved:true,operationIds:pending.operationIds},90000);if(result.contract!=='gas-agent-batch-v22'||!Array.isArray(result.receipts)||result.receipts.length!==pending.count||result.receipts.some((x,i)=>x.agent?.operationId!==pending.operationIds[i]))throw Error('إيصالات الاسترداد غير مكتملة؛ أعد الاستئناف');await load();if(typeof syncFromCloud==='function')await syncFromCloud();msg('تم تأكيد '+result.receipts.length+' عملية من سجل الخادم');}));
by('ga2ResolveBatch').addEventListener('click',()=>run(async()=>{if(!navigator.locks)throw Error('قفل التبويبات غير متاح');await navigator.locks.request('moit-gas-agent-v2-admin',{ifAvailable:true},async lock=>{if(!lock)throw Error('دفعة أخرى تعمل في تبويب آخر');batch=await store('get');if(!batch)return;if(batch.items.some(x=>x.state==='pending'))throw Error('استأنف العمليات المعلقة أولاً؛ لا يجوز إلغاء طلب غير محسوم');if(!confirm('إنهاء متابعة التعارضات بعد الاطلاع عليها؟ لن يُحذف أي سجل من الخادم.'))return;await store('delete');batch=null;msg('تم إغلاق الدفعة المحلية؛ يمكن إعادة المعاينة');});}));
by('ga2EditForm').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const agent={directorate:by('ga2EditDir').value};for(const f of fields)agent[f]=by('ga2Edit_'+f).value.trim();for(const f of ['phone','phone2']){if(!activeEdit||E.str(activeEdit[f])!==agent[f]){const p=E.phoneParts(agent[f]);if(!p.valid||p.values.length>1)throw Error('راجع '+labels[f]);agent[f]=p.values[0]||'';}}if(!E.personName(agent.name)||!E.dir(agent.directorate))throw Error('اسم أو مديرية غير صالحة');if(activeEdit&&fields.every(f=>E.str(activeEdit[f])===agent[f])){msg('لا توجد تغييرات');return;}if(!confirm('تأكيد حفظ بيانات الوكيل المركزي؟'))return;await startBatch([{payload:{directorate:agent.directorate,agent,agentId:activeEdit?.agentId||null,baseRevision:activeEdit?.revision||0,operationId:'AGV2-'+crypto.randomUUID()},state:'pending'}]);});});
// Refresh registry only; never overwrite report drafts or trigger providers.
let opsRegistryFlight=false,opsRegistryAt=0,opsRegistryToken='';
async function opsRegistryPoll(force=false){const t=window.__moitOpsToken;if(!t||!navigator.onLine||document.visibilityState!=='visible'||opsRegistryFlight||busy)return;if(!force&&t===opsRegistryToken&&Date.now()-opsRegistryAt<45000)return;opsRegistryFlight=true;opsRegistryAt=Date.now();opsRegistryToken=t;try{const post=async(action,data={})=>{if(t!==window.__moitOpsToken)throw Error('SESSION');const ctrl=new AbortController(),tm=setTimeout(()=>ctrl.abort(),25000);try{const r=await fetch(getBakedUrl(),{method:'POST',signal:ctrl.signal,body:JSON.stringify({action,...data})});const j=await r.json();if(t!==window.__moitOpsToken||!r.ok||j.status!=='success')throw Error('SYNC');return j;}finally{clearTimeout(tm);}};const j=await post('agent_registry_read');if(j.centralWriteContract!=='gas-agent-v2'||!j.enabled)return;v54SetAgentRegistry(j);if(modal.open&&current()&&view==='registry'){registry=j.rows;registryView();}if(typeof renderGasAnalyticsPanel==='function'&&document.getElementById('subrep-gas_analytics')&&!document.getElementById('subrep-gas_analytics').classList.contains('hidden'))renderGasAnalyticsPanel();if(navigator.locks)await navigator.locks.request('moit-gas-ops-legacy',{ifAvailable:true},async lock=>{if(!lock)return;let sent=0;const map=getOpsCustomGasMap();for(const di of E.DIRS)for(const x of (Array.isArray(map[di])?map[di]:[])){if(sent>=4||t!==window.__moitOpsToken)return;if(!x?.name)continue;const a={directorate:di};for(const f of fields)a[f]=f==='status'?'':E.str(x[f]);const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(a)));const k='moit-gas-v2-ops-receipt:'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');if(localStorage.getItem(k))continue;const r=await post('gas_agent_v2_legacy_offer',{directorate:di,agent:a});if(r.offerId){localStorage.setItem(k,r.offerId);sent++;}}});}catch(_){}finally{opsRegistryFlight=false;}}
setInterval(()=>{if(modal.open&&token!==window.__moitOpsToken&&!busy)by('ga2Close').click();opsRegistryPoll();},15000);window.addEventListener('online',()=>{opsRegistryPoll(true);if(current()&&!busy)run(async()=>{batch=await store('get');if(batch?.items?.some(x=>x.ticket&&x.state==='pending'))await processBatch();});});document.addEventListener('visibilitychange',()=>opsRegistryPoll(true));window.addEventListener('moit-gas-ops-session',()=>opsRegistryPoll(true));
selectOptions(by('ga2Filter'),[['','جميع المديريات'],...E.DIRS.map(d=>[d,d])]);selectOptions(by('ga2DefaultDir'),[['','اختر عند غياب العمود'],...E.DIRS.map(d=>[d,d])]);selectOptions(by('ga2EditDir'),E.DIRS.map(d=>[d,d]));
})();
