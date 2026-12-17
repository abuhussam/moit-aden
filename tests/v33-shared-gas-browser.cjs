'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{chromium,firefox}=require('playwright');
const {fixture,origin}=require('./protected-navigation-browser.cjs');
const out='v33-shared-gas-evidence';fs.mkdirSync(out,{recursive:true});
const D='المعلا',T='2026-12-10',C='v33-gas-collaboration-v1',stable=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(stable).join(',')+']':'{'+Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}',hash=x=>crypto.createHash('sha256').update(stable(x)).digest('hex');
(async()=>{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
 const profile=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'v33-editor-'));
 let ctx;
 const checks=[],writes=[],errors=[],journal=new Map(),reports=new Map();
 let brokenHead=false,checksBeforeWrite=0,dropResponse=false,conflict=false;
 const add=(id,x)=>{assert(x,id);checks.push(id)};
 const head=(d,t)=>reports.get(d+'|'+t)||{status:'success',contract:C,directorate:d,visitDate:t,reportFound:false,reportId:null,revision:0,gasFound:false,gasState:'NOT_FOUND_CONFIRMED',gasRows:[],gasStation:'',gasTotal:null,observation:null,gasHash:hash([d,t]),authority:null,metadata:null};
 async function launch(){
 ctx=await engine.launchPersistentContext(profile,{headless:true,serviceWorkers:'block',viewport:{width:1366,height:900}});
 await ctx.route('**/*',async route=>{
 const q=route.request(),u=new URL(q.url());if(q.method()==='POST'&&u.hostname==='script.google.com'){
 const b=q.postDataJSON(),role=b.sessionToken==='navigation-fixture'?'admin':b.sessionToken==='district-fixture'?'directorate':'';
 if(b.action==='read_data'&&role==='directorate'){
 const h=head(D,T);return route.fulfill({json:{status:'success',schemaVersion:'v53-integrity',reports:[{directorate:D,visitDate:T,reportId:h.reportId,revision:h.revision,prices:{f1:200},gasRows:h.gasRows,gasStation:h.gasStation,gasTotal:h.gasTotal,extraDataJson:JSON.stringify({priceCatalogRevision:'v54.9',violations:{v18:3},observationStates:{gasTotal:'observedZero'}})}],evidenceRows:[]}});
 }
 if(b.action==='verify_dir_pin')return route.fulfill({json:{status:'success',valid:true,directorate:b.directorate,sessionToken:'district-fixture'}});
 if(b.action==='agent_registry_choices_v3')return route.fulfill({json:{status:'success',enabled:true,contract:'agent-choices-v3',rows:[]}});
 if(b.action==='agent_registry_read'){
 const rows=['معرض أول','معرض ثان','وكيل تجريبي','معرض متوقف','معرض آخر'].map((name,i)=>({name,directorate:i===4?'التواهي':D,agentId:'REGISTRY_'+i,type:i===2?'agent':'showroom',status:i===3?'INACTIVE':'ACTIVE',revision:3,addr:'عنوان '+i,phone:'77000000'+i}));
 return route.fulfill({json:{status:'success',enabled:true,centralWriteContract:'gas-agent-v2',rows}});
 }
 if(b.action==='gas_section_read_v33'||b.action==='gas_section_patch_v33'||b.action==='operation_status'){
 assert(role,'authenticated gas request');
 if(role==='directorate'&&b.directorate)assert.equal(b.directorate,D);
 if(b.action==='operation_status')checksBeforeWrite++;
 if(b.action==='gas_section_read_v33'&&brokenHead){
  const h={...head(b.directorate,b.visitDate)};delete h.gasTotal;
  return route.fulfill({json:h});
 }
 if(b.action==='gas_section_read_v33')return route.fulfill({json:head(b.directorate,b.visitDate)});
 if(b.action==='operation_status')return route.fulfill({json:journal.has(b.operationId)?{status:'success',found:true,state:'COMMITTED',receipt:journal.get(b.operationId)}:{status:'success',found:false,state:'NOT_FOUND'}});
 const {sessionToken,operationId,...p}=b,old=head(p.directorate,p.visitDate);
 if(conflict||p.baseRevision!==old.revision||p.baseGasHash!==old.gasHash)return route.fulfill({json:{status:'error',code:'REVISION_CONFLICT'}});
 const rows=structuredClone(old.gasRows);
 for(const c of p.changes){if(c.kind==='add')rows.push({...c.fields,gasRowId:'ROW-'+rows.length});else if(c.kind==='update')Object.assign(rows.find(r=>r.gasRowId===c.rowId),c.fields);else rows.splice(rows.findIndex(r=>r.gasRowId===c.rowId),1);}
 const next={...old,reportFound:true,reportId:old.reportId||'REPORT-FIXTURE',revision:old.revision+1,gasFound:true,gasState:'FOUND',gasRows:rows,gasStation:p.gasStation??old.gasStation,gasTotal:rows.some(r=>r.qty===null)?null:rows.reduce((a,r)=>a+r.qty,0),observation:rows.some(r=>r.qty===null)?'partial':'observed',authority:{operationId,revision:old.revision+1},gasHash:hash([operationId,rows])};
 const receipt={status:'success',state:'COMMITTED',contract:C,section:'gas',operationId,directorate:p.directorate,visitDate:p.visitDate,revision:next.revision,reportId:next.reportId,payloadHash:hash({...p,source:role}),auditLogged:true,evidenceFailedCount:0,gasHash:next.gasHash};
 reports.set(p.directorate+'|'+p.visitDate,next);journal.set(operationId,receipt);writes.push({role,p,operationId});
 if(dropResponse){dropResponse=false;return route.abort('failed');}return route.fulfill({json:receipt});
 }}
 return fixture(route);
 });
 }
 try{
 await launch();
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
 await page.goto(origin+'/ops.html',{waitUntil:'domcontentloaded'});await page.locator('#opsEntryPinInput').fill('2468');await page.locator('#opsEntryUnlockBtn').click();await page.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture'&&!document.getElementById('btnCloudSync').disabled);
 await page.locator('#v33OpenGasEditor').evaluate(e=>e.click());
 const ready=async(p,state)=>p.waitForFunction(s=>document.getElementById('v33GasStatus').dataset.state===s&&!document.getElementById('v33GasCommit').disabled,state,{timeout:30000});
 await ready(page,'NOT_FOUND_CONFIRMED');
 add('v18-partial-maps-and-explicit-zero',await page.evaluate(()=>{
  const v=normalizeReport({directorate:'التواهي',visitDate:'2026-12-01',violations:{v18:3,v1:7},extraDataJson:JSON.stringify({violations:{v1:0,v17:1}}),violationsTotal:4});
  return v.violations.v18===3&&v.violations.v1===0&&v.violations.v17===1&&v.violTotal===4;
 }));
 const historic=await page.evaluate(()=>{
  const base={directorate:'التواهي',visitDate:'2026-12-01'};
  const map={v1:'2',v18:'3'},test=normalizeReport({...base,extraDataJson:JSON.stringify({violations:map}),violationsTotal:5});
  const old=normalizeReport({...base,violations:{v17:2},violationsTotal:2});
  const zero=normalizeReport({...base,extraData:{violations:{v18:0}},violationsTotal:0});
  return test.violations.v18==='3'&&test.violTotal===5&&old.violations.v17===2&&!('v18' in old.violations)&&zero.violations.v18===0&&MoitAnalytics.metric(zero,'violTotal').state==='observedZero';
 });
 add('ops-v18-new-old-and-zero',historic);
 add('admin-opens-manual-editor',await page.locator('#v33GasEditor').isVisible());
 add('eight-scopes',await page.locator('#v33GasDir option').count()===8);
 await page.locator('#v33GasDir').selectOption(D);await ready(page,'NOT_FOUND_CONFIRMED');await page.locator('#v33GasDate').fill(T);await page.locator('#v33GasDate').dispatchEvent('change');await ready(page,'NOT_FOUND_CONFIRMED');
 await page.locator('#v33GasAdd').click();const row=page.locator('#v33GasRows tr').first();
 await row.locator('[data-field="agent"]').fill('وكيل اختبار');await page.locator('#v33GasStation').fill('محطة اختبار');await page.locator('#v33GasReason').fill('إنشاء اختباري');
 add('missing-quantity-not-zero',await row.locator('[data-field="qty"]').inputValue()===''&&(await page.locator('#v33GasTotal').innerText()).includes('غير مرصودة'));
 await row.getByRole('button',{name:'100',exact:true}).click();add('explicit-quantity-button',await row.locator('[data-field="qty"]').inputValue()==='100');
 await row.locator('[data-field="qty"]').fill('');await page.locator('#v33GasSaveLocal').click();await ready(page,'LOCAL_DURABLE');
 await page.locator('#v33GasClose').click();await page.locator('#v33GasEditor').waitFor({state:'hidden'});await page.reload({waitUntil:'domcontentloaded'});
 if(await page.locator('#opsEntryUnlockBtn').isVisible()){await page.locator('#opsEntryPinInput').fill('2468');await page.locator('#opsEntryUnlockBtn').click();}
 await page.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture');
 await page.locator('#v33OpenGasEditor').evaluate(e=>e.click());await ready(page,'NOT_FOUND_CONFIRMED');
 await page.locator('#v33GasDir').selectOption(D);await ready(page,'NOT_FOUND_CONFIRMED');await page.locator('#v33GasDate').fill(T);await page.locator('#v33GasDate').dispatchEvent('change');await ready(page,'OFFLINE_CACHED');
 add('draft-restores-after-reload',await page.locator('#v33GasRows tr').count()===1&&await page.locator('#v33GasRows [data-field="agent"]').inputValue()==='وكيل اختبار');
 dropResponse=true;await page.locator('#v33GasCommit').click();await ready(page,'PENDING');add('lost-response-not-confirmed',writes.length===1&&await page.locator('#v33GasRows [data-field="qty"]').isDisabled());
 await page.locator('#v33GasCommit').click();await ready(page,'FOUND');
 add('same-operation-no-second-write',writes.length===1&&head(D,T).revision===1&&head(D,T).gasTotal===null);
 await page.locator('#v33GasClose').click();await page.locator('#v33GasEditor').waitFor({state:'hidden'});
 const district=await ctx.newPage();district.on('pageerror',e=>errors.push(String(e)));district.on('dialog',d=>d.accept());
 await district.goto(origin+'/index.html?v3Primary=1',{waitUntil:'domcontentloaded'});await district.waitForFunction(()=>!document.querySelector('main').inert&&document.querySelectorAll('.price-input').length===89);
 await district.evaluate(({d,t})=>{const el=document.getElementById('directorateSelect');el.value=d;el._moitPreviousScope=d;el.dispatchEvent(new Event('change',{bubbles:true}));const date=document.getElementById('visitDateInput');date.value=t;date.dispatchEvent(new Event('change',{bubbles:true}));},{d:D,t:T});
 await district.locator('#v33OpenGasEditor').evaluate(e=>e.click());await district.locator('#dirPinGateInput').fill('2468');await district.locator('#dirPinGateConfirmBtn').click();await ready(district,'FOUND');
 add('district-scope-locked-and-existing-row',await district.locator('#v33GasDir').isDisabled()&&await district.locator('#v33GasDate').isDisabled()&&await district.locator('#v33GasRows [data-field="agent"]').inputValue()==='وكيل اختبار');
 await district.locator('#v33GasRows [data-field="qty"]').fill('0');await district.locator('#v33GasReason').fill('تعديل اختباري');await district.locator('#v33GasCommit').click();await ready(district,'FOUND');
 add('district-explicit-zero-partial-patch',writes.length===2&&writes[1].role==='directorate'&&writes[1].p.intent==='edit'&&writes[1].p.changes.length===1&&writes[1].p.changes[0].fields.qty===0&&head(D,T).gasTotal===0);
 await district.locator('#v33GasRows [data-field="qty"]').fill('20');await district.locator('#v33GasReason').fill('تعارض اختباري');conflict=true;await district.locator('#v33GasCommit').click();await ready(district,'CONFLICT');
 add('conflict-keeps-draft-and-central-row',await district.locator('#v33GasRows [data-field="qty"]').inputValue()==='20'&&writes.length===2&&head(D,T).gasTotal===0);
 await district.locator('#v33GasRead').click();await ready(district,'FOUND');
 await district.locator('#v33Recover').click();await ready(district,'RECOVERED');
 add('scoped-recovery-after-conflict',await district.locator('#v33GasRows [data-field="qty"]').inputValue()==='20');
 await district.locator('#v33GasRead').click();await ready(district,'FOUND');
 await district.locator('#v33GasUseInDistrict').click();
 await district.waitForFunction(()=>!document.getElementById('v33GasEditor').open);
 const handoff=await district.evaluate(()=>collectFullFormState());
 add('current-report-gas-and-v18-handoff',handoff.cloudReportId===head(D,T).reportId&&handoff.cloudRevision===head(D,T).revision&&Number(handoff.prices.f1)===200&&String(handoff.violations.v18)==='3'&&String(handoff.gasRows[0].qty)==='0');
 conflict=false;
 const stage=await page.evaluate(async({d,t})=>window.v33ImportReviewedGas(d,t,'محطة اختبار',[{agent:'وكيل اختبار',qty:40,status:'صرف طبيعي'}],()=>true),{d:D,t:T});
 add('import-review-no-write',stage==='REVIEW'&&writes.length===2);
 await page.locator('#v33GasCommit').click();await ready(page,'FOUND');
 add('import-is-scoped-update',writes.length===3&&writes[2].p.changes.length===1&&writes[2].p.changes[0].kind==='update'&&head(D,T).gasTotal===40);
 // Verify the real controls with a mixed, scoped synthetic registry.
 await page.waitForFunction(()=>document.getElementById('v33GasAgents').options.length===3);
 await page.locator('#v33Find').fill('اول');
 add('arabic-search',await page.locator('#v33GasAgents option:not([hidden])').count()===1);
 await page.locator('#v33Find').fill('');
 await page.locator('#v33GasAgents').selectOption(['REGISTRY_0','REGISTRY_2']);
 for(const width of [360,390,768,1024,1366]){
  await page.setViewportSize({width,height:850});
  add('selected-details-'+width,await page.locator('#v33SelectedNames').evaluate(e=>
   !e.hidden&&e.children.length===2&&e.textContent.includes('معرض أول')&&e.textContent.includes('وكيل تجريبي')&&
   e.scrollWidth<=e.clientWidth+1&&e.clientWidth>0&&e.getBoundingClientRect().right<=innerWidth+1));
  if(width===360)await page.locator('#v33GasEditor').screenshot({path:path.join(out,name+'-selection.png')});
 }
 await page.locator('#v33GasAddAgents').click();
 const items=page.locator('#v33GasRows tr');
 add('multiple-agents-selected',await items.count()===3);
 await items.nth(1).locator('[data-field=loc]').fill('عنوان يدوي');
 await items.nth(1).locator('[data-field=phone]').fill('770123456');
 for(let i=0;i<2;i++)await page.locator('#v33GasInsertShowrooms').click();
 const dump=()=>page.locator('#v33GasRows tr').evaluateAll(rs=>rs.map(r=>Object.fromEntries([...r.querySelectorAll('[data-field]')].map(e=>[e.dataset.field,e.value]))));
 const observed=await dump();
 add('selected-agent-contacts',observed[2].loc==='عنوان 2'&&observed[2].phone==='770000002');
 add('only-active-scope-showrooms-once',observed.length===4&&observed[3].agent==='معرض ثان'&&observed[3].status==='معرض الشركة'&&observed[3].qty===''&&observed[3].loc==='عنوان 1'&&observed[3].phone==='770000001');
 add('manual-contact-and-history-unchanged',observed[1].loc==='عنوان يدوي'&&observed[1].phone==='770123456'&&observed[0].qty==='40');
 await items.last().getByRole('button',{name:'200',exact:true}).click();
 add('explicit-showroom-quantity',(await dump())[3].qty==='200');
 await page.locator('#v33GasSaveLocal').click();await ready(page,'LOCAL_DURABLE');
 const savedRows=await dump();
 // Simulate storage refusing writes until the operator has freed space.
 await page.evaluate(()=>{
  const original=IDBDatabase.prototype.transaction;
  window.restoreTransactions=()=>{IDBDatabase.prototype.transaction=original;};
  IDBDatabase.prototype.transaction=function(stores,mode,...rest){
   if(this.name.startsWith('MOIT_V33_GasEditor_Protected_')&&mode==='readwrite')throw new DOMException('test','QuotaExceededError');
   return original.call(this,stores,mode,...rest);
  };
 });
 await page.locator('#v33GasDir').selectOption('التواهي');await ready(page,'ERROR');
 add('failed-switch-restores-scope',await page.locator('#v33GasDir').inputValue()===D&&await page.locator('#v33GasDate').inputValue()===T&&JSON.stringify(savedRows)===JSON.stringify(await dump()));
 await page.evaluate(()=>window.restoreTransactions());
 await page.locator('#v33GasRead').click();await ready(page,'FOUND');
 const samples=[];
 for(const size of [30,100,500]){
  const prior=head(D,T);
  reports.set(D+'|'+T,{...prior,revision:prior.revision+1,gasRows:Array.from({length:size},(_,i)=>({agent:'وكيل اختبار '+i,qty:1,gasRowId:'SAMPLE-'+i,status:'صرف طبيعي'})),gasHash:hash([size]),gasTotal:size});
  await page.locator('#v33GasRead').click();await ready(page,'FOUND');
  const times=await page.evaluate(n=>{
   const a=document.querySelectorAll('#v33GasRows [data-field=qty]'),times=[];
   if(a.length!==n)throw Error('invalid fixture rows');
   for(let i=0;i<30;i++){
    const t=performance.now();a[n-1].value=String(i);a[n-1].dispatchEvent(new Event('input',{bubbles:true}));
    if(!document.getElementById('v33GasTotal').textContent.endsWith(String(n-1+i)))throw Error('wrong total');
    times.push(performance.now()-t);
   }
   return times;
  },size);
  samples.push({size,times,p95:[...times].sort((a,b)=>a-b)[28]});
  if(size===30)for(const width of [360,390,768,1024,1366]){
   await page.setViewportSize({width,height:850});
   await page.locator('#v33GasEditor').screenshot({path:path.join(out,name+'-gas-'+width+'.png')});
  }
  await page.locator('#v33GasRead').click();await ready(page,'FOUND');
 }
 fs.writeFileSync(path.join(out,name+'-totals.json'),JSON.stringify({sourceSha:process.env.GITHUB_SHA,samples}));
 add('quantity-correct-and-p95-under-100ms',samples.every(x=>x.p95<=100));
 await page.setViewportSize({width:1366,height:900});
 const previous=await dump();brokenHead=true;
 await page.locator('#v33GasRead').click();await ready(page,'ERROR');
 add('incomplete-head-refused',JSON.stringify(await dump())===JSON.stringify(previous)&&writes.length===3);
 brokenHead=false;
 await page.locator('#v33GasDate').fill('2026-12-09');await page.locator('#v33GasDate').dispatchEvent('change');await ready(page,'NOT_FOUND_CONFIRMED');
 await page.locator('#v33GasAdd').click();
 await items.first().locator('[data-field=agent]').fill('وكيل يوم سابق');
 await items.first().locator('[data-field=qty]').fill('١٢');
 await page.locator('#v33GasReason').fill('اختبار حفظ');
 await page.locator('#v33GasStation').fill('محطة');
 const n=checksBeforeWrite;
 await page.evaluate(()=>{
  const orig=IDBDatabase.prototype.transaction;
  window.restoreTransactions=()=>{IDBDatabase.prototype.transaction=orig;};
  IDBDatabase.prototype.transaction=function(s,m,...rest){
   if(this.name.startsWith('MOIT_V33_GasEditor_Protected_')&&m==='readwrite')throw new DOMException('test','QuotaExceededError');
   return orig.call(this,s,m,...rest);
  };
 });
 for(let i=0;i<2;i++){
  await page.locator('#v33GasCommit').click();await ready(page,'PENDING');
  add('no-dispatch-without-durable-pending-'+i,n===checksBeforeWrite&&writes.length===3);
 }
 await page.evaluate(()=>window.restoreTransactions());
 await page.locator('#v33GasCommit').click();await ready(page,'FOUND');
 add('no-prior-scope-selection',await page.locator('#v33SelectedNames').evaluate(e=>e.hidden&&!e.textContent));
 add('single-retry-after-space-recovery',writes.length===4&&head(D,'2026-12-09').gasTotal===12&&head(D,T).gasTotal===500);
 // Reopen a clean cached report but inject an incomplete current read.
 await page.locator('#v33GasClose').click();await page.locator('#v33GasEditor').waitFor({state:'hidden'});
 brokenHead=true;
 const denied=await page.evaluate(async d=>{
  try{return await window.v33ImportReviewedGas(d,'2026-12-09','محطة',[{agent:'وكيل يوم سابق',qty:91,status:'صرف طبيعي'}],()=>true);}
  catch(e){return e.code;}
 },D);
 add('failed-read-never-stages-import',denied==='GAS_HEAD_REQUIRED'&&writes.length===4&&(await dump())[0].qty==='12');
 brokenHead=false;
 await page.locator('#v33GasClose').click();await page.locator('#v33GasEditor').waitFor({state:'hidden'});
 const ambiguous=await page.evaluate(async d=>{
  try{return await window.v33ImportReviewedGas(d,'2026-12-09','محطة',['أحمد','احمد'].map(agent=>({agent,qty:1,status:'صرف طبيعي'})),()=>true);}
  catch(e){return e.code;}
 },D);
 add('ambiguous-import-keeps-report',ambiguous==='AMBIGUOUS_IDENTITY'&&writes.length===4&&(await dump()).length===1&&(await dump())[0].qty==='12');
 await page.locator('#v33GasClose').click();await page.locator('#v33GasEditor').waitFor({state:'hidden'});
 await page.locator('#v33OpenGasEditor').evaluate(e=>e.click());await ready(page,'FOUND');
 add('authorized-readback-previous-day',(await dump())[0].agent==='وكيل يوم سابق'&&(await dump())[0].qty==='12'&&await page.locator('#v33GasStation').inputValue()==='محطة');
 const previousDay='2026-12-09',saved=head(D,previousDay),key=D+'|'+previousDay;
 reports.set(key,{...saved,metadata:{lastOperationId:'TEST'},gasTotal:99});
 await page.locator('#v33GasRead').click();await ready(page,'ERROR');
 add('mismatched-gas-total-refused',(await dump())[0].qty==='12');
 reports.set(key,saved);brokenHead=true;
 await items.first().locator('[data-field=qty]').fill('17');
 await page.locator('#v33GasReason').fill('تعديل محلي');
 const pre=checksBeforeWrite;
 await page.locator('#v33GasCommit').click();await ready(page,'ERROR');
 add('failed-refresh-no-dispatch',writes.length===4&&checksBeforeWrite===pre&&(await dump())[0].qty==='17');
 brokenHead=false;
 reports.set(key,{...saved,revision:saved.revision+1,gasHash:hash(['changed'])});
 await page.locator('#v33GasCommit').click();await ready(page,'CONFLICT');
 add('changed-revision-held',writes.length===4&&checksBeforeWrite===pre&&(await dump())[0].qty==='17');
 await page.locator('#v33GasSaveLocal').click();await ready(page,'LOCAL_DURABLE');
 await ctx.close();await launch();
 const reopened=await ctx.newPage();
 reopened.on('pageerror',e=>errors.push(String(e)));reopened.on('dialog',d=>d.accept());
 await reopened.goto(origin+'/ops.html',{waitUntil:'domcontentloaded'});
 if(await reopened.locator('#opsEntryUnlockBtn').isVisible()){await reopened.locator('#opsEntryPinInput').fill('2468');await reopened.locator('#opsEntryUnlockBtn').click();}
 await reopened.waitForFunction(()=>window.__moitOpsToken==='navigation-fixture');
 await reopened.locator('#v33OpenGasEditor').evaluate(e=>e.click());await ready(reopened,'NOT_FOUND_CONFIRMED');
 await reopened.locator('#v33GasDir').selectOption(D);await ready(reopened,'NOT_FOUND_CONFIRMED');
 await reopened.locator('#v33GasDate').fill(previousDay);await reopened.locator('#v33GasDate').dispatchEvent('change');await ready(reopened,'OFFLINE_CACHED');
 add('restart-editor-scope-and-fields',await reopened.locator('#v33GasRows [data-field=qty]').inputValue()==='17'&&await reopened.locator('#v33GasStation').inputValue()==='محطة'&&await reopened.locator('#v33GasReason').inputValue()==='تعديل محلي');
 await reopened.locator('#v33GasCommit').click();await ready(reopened,'CONFLICT');
 add('restart-conflict-no-write',writes.length===4&&checksBeforeWrite===pre);
 await reopened.evaluate(()=>{window.__moitOpsToken='';window.dispatchEvent(new Event('moit-session-cleared'));});
 await reopened.locator('#v33GasEditor').waitFor({state:'hidden'});
 add('expired-editor-purged',await reopened.locator('#v33GasRows tr').count()===0&&await reopened.locator('#v33GasAgents option').count()===0&&await reopened.locator('#v33GasReason').inputValue()==='');
 assert.deepEqual(errors,[]);console.log('V33_SHARED_GAS_PASS '+name+' '+checks.length);
 }finally{fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({name,checks,writes,errors,scope:'real browser, synthetic server only'},null,2));await ctx?.close();fs.rmSync(profile,{recursive:true,force:true});}
}})().catch(e=>{console.error(e);process.exitCode=1});
