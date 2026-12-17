'use strict';
// Actual opt-in connected G2 package. All gateway POSTs are intercepted.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),{chromium,firefox}=require('playwright');
const dir=path.resolve(process.argv[2]),origin='http://127.0.0.1:8765',out='v33-g2-evidence',A='صيرة (كريتر)',B='التواهي';
fs.mkdirSync(out,{recursive:true});
const server=cp.spawn('python3',['-B','-c',"import sys, START_FIELD as m; m.Handler.transport=staticmethod(lambda *_:(503,{'status':'error','code':'TEST_NETWORK_BLOCKED'})); sys.exit(m.main())",'--no-browser'],{cwd:dir,stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function qualify(name,engine){
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'moit-v33-g2-')),checks=[],posts=[],errors=[];
 let ctx,p,mode='business',networkDown=false,successful=0,holdA=false,releaseA,revisionA=1,nameA='وكيل اختبار أ';
 const add=(id,x)=>{assert(x,id);checks.push(id);};
 async function launch(){
  ctx=await engine.launchPersistentContext(profile,{headless:true,serviceWorkers:'block',viewport:{width:1366,height:900}});
  await ctx.route('**/*',async route=>{
   const q=route.request(),u=new URL(q.url());
   if(q.method()==='GET'&&u.origin===origin)return route.continue();
   if(q.method()!=='POST'||u.href!==origin+'/__moit_field_cloud')return route.abort();
   const body=q.postDataJSON(),scope=body.directorate;
   posts.push({action:body.action,scope:[A,B].includes(scope)?scope:'other',hasSession:!!body.sessionToken});
   if(body.action==='agent_registry_choices_v3'){
    assert.deepEqual(Object.keys(body).sort(),['action','directorate']);
    if(networkDown)return route.abort('failed');
    if(mode==='disabled')return route.fulfill({json:{status:'error',code:'FEATURE_DISABLED'}});
    const revision=scope===A?revisionA:1;
    if(scope===A&&holdA){holdA=false;await new Promise(resolve=>releaseA=resolve);}
    successful++;
    return route.fulfill({json:{status:'success',enabled:true,contract:mode==='business'?'agent-choices-v3-business':'agent-choices-v3',rows:[A,B].includes(scope)?[{directorate:scope,agentId:scope===A?'G2_A':'G2_B',name:scope===A?nameA:'وكيل اختبار ب',revision,status:'ACTIVE',type:'showroom',...(mode==='business'?{addr:'عنوان اصطناعي',phone:'770000001'}:{})}]:[]}});
   }
   if(body.action==='read_data')return route.fulfill({json:{status:'success',schemaVersion:'v53-integrity',syncMeta:{days:String(body.days),truncated:false},reports:[],evidenceRows:[]}});
   return route.fulfill({json:{status:'error',code:'FIXTURE_READ_ONLY'}});
  });
  p=ctx.pages()[0]||await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.dismiss());
  await p.goto(origin+'/index.html?v3Primary=1',{waitUntil:'domcontentloaded'});
  await boot();
 }
 async function boot(){await p.waitForFunction(()=>!!window.MoitV33PublicRegistry&&window.MoitV3Primary&&!document.querySelector('main').inert&&document.querySelectorAll('.price-input').length===89);}
 async function select(dir){await p.evaluate(d=>{const el=document.getElementById('directorateSelect');el.value=d;el._moitPreviousScope=d;el.dispatchEvent(new Event('change',{bubbles:true}));},dir);await p.evaluate(()=>refreshCentralGasAgents(false,true));}
 async function choice(){return p.evaluate(()=>getGasAgentsForDirectorate(document.getElementById('directorateSelect').value).filter(a=>String(a.agentId).startsWith('G2_')).map(a=>({id:a.agentId,phone:a.phone,addr:a.addr})));}
 async function wait(id){await p.waitForFunction(id=>getGasAgentsForDirectorate(document.getElementById('directorateSelect').value).some(a=>a.agentId===id),id);}
 try{
  await launch();await select(A);await wait('G2_A');
  add('live-business-authorized',(await choice())[0].phone==='770000001');
  await select(B);await wait('G2_B');
  add('scope-B-isolated',(await choice()).length===1&&(await choice())[0].id==='G2_B');
  // A delayed valid response for A may update only its own durable scope,
  // never the currently displayed B list. The application must remain usable.
  await select(A);revisionA=2;holdA=true;releaseA=null;
  await p.evaluate(()=>{void refreshCentralGasAgents(false,true);});
  for(let i=0;i<100&&!releaseA;i++)await delay(20);assert(releaseA,'delayed A request not started');
  await select(B);await wait('G2_B');releaseA();
  await p.waitForFunction(scope=>v33PublicRuntime.visible(scope)?.rows?.[0]?.revision===2,A);
  add('late-A-response-never-replaces-visible-B',(await choice()).length===1&&(await choice())[0].id==='G2_B');
  // Hold A while the user changes scope twice. Returning to A must reuse
  // its one pending request and must never paint an agent from B.
  await select(A);holdA=true;releaseA=null;revisionA=4;
  const startCount=posts.filter(x=>x.scope===A&&x.action==='agent_registry_choices_v3').length;
  await p.evaluate(()=>{void refreshCentralGasAgents(false,true);});
  for(let i=0;i<100&&!releaseA;i++)await delay(20);assert(releaseA,'delayed ABA');
  await select(B);await wait('G2_B');
  await p.evaluate(d=>{const el=document.getElementById('directorateSelect');el.value=d;el._moitPreviousScope=d;el.dispatchEvent(new Event('change',{bubbles:true}));window.finishA=refreshCentralGasAgents(false,true);},A);
  releaseA();await p.evaluate(()=>window.finishA);
  await p.waitForFunction(d=>v33PublicRuntime.visible(d)?.rows[0]?.revision===4,A);
  add('rapid-a-b-a-single-flight',posts.filter(x=>x.scope===A&&x.action==='agent_registry_choices_v3').length===startCount+1&&(await choice()).length===1&&(await choice())[0].id==='G2_A');
  add('rapid-a-b-a-stored-both',await p.evaluate(async([a,b])=>{
   const list=await new Promise((resolve,reject)=>{
    const req=indexedDB.open(MoitV33PublicRegistry.DB);req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{const db=req.result,q=db.transaction('snapshots').objectStore('snapshots').getAll();q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);db.close();};
   });
   return [a,b].every((d,i)=>list.some(r=>r.directorate===d&&r.rows.length===1&&r.rows[0].agentId===(i?'G2_B':'G2_A')&&r.rows[0].revision===(i?1:4)));
  },[A,B]));
  await ctx.setOffline(true);await p.waitForFunction(()=>!navigator.onLine);
  await select(A);await wait('G2_A');add('offline-A-B-A',(await choice()).length===1&&(await choice())[0].id==='G2_A');
  await ctx.setOffline(false);await p.waitForFunction(()=>navigator.onLine);networkDown=true;const before=successful;
  // Owner has authorized only server-projected business data. Verify a
  // new document and a closed/reopened profile, then exercise the original
  // names-only assertions under an explicit server downgrade.
  const contact=async id=>{const a=await choice();return a.length===1&&a[0].id===id&&a[0].addr==='عنوان اصطناعي'&&a[0].phone==='770000001';};
  // select() dispatches change, which schedules a real IndexedDB transaction.
  // A cached choice can be ready before that transaction. Do not race the
  // beforeunload guard or accept a prompt to discard an unsaved form.
  await p.waitForFunction(()=>MoitV3Primary.info().confirmed);
  add('business-scope-autosave-before-reload',await p.evaluate(()=>MoitV3Primary.isCurrentDurable(collectFullFormState())));
  const businessResponse=await p.reload({waitUntil:'domcontentloaded'});
  assert(businessResponse?.ok()&&businessResponse.request().isNavigationRequest());
  await boot();await select(A);await wait('G2_A');
  add('authorized-business-reload',await contact('G2_A'));
  await ctx.close();ctx=null;await launch();await ctx.setOffline(true);await p.waitForFunction(()=>!navigator.onLine);
  for(const [dir,id] of [[B,'G2_B'],[A,'G2_A'],[B,'G2_B']]){
   await select(dir);await wait(id);assert(await contact(id),'reopened offline contact '+id);
  }
  add('both-scopes-offline-reopened-business',successful===before);
  await p.evaluate(()=>{const e=document.getElementById('gasTbody');for(let a=e;a;a=a.parentElement)if(a.tagName==='DETAILS')a.open=true;e.scrollIntoView({block:'center'});});
  const replay=await p.evaluate(()=>{
   const tb=document.getElementById('gasTbody');tb.replaceChildren();appendGasRow(null);
   document.getElementById('addShowroomGasRowBtn').click();
   const r=collectFullFormState().gasRows[0];
   const tr=tb.rows[0];tr.querySelector('.gas-loc').value='موقع يدوي';tr.querySelector('.gas-phone').value='770000099';
   const a={source:'central',agentId:r.agentId,name:r.agent,revision:1,addr:r.loc,phone:r.phone};
   v3ApplySelectedAgentContact(tr,a);const manual=collectFullFormState().gasRows[0];
   v3ApplySelectedAgentContact(tr,{...a,agentId:'G2_OTHER',name:'بدون اتصال',addr:'',phone:''});
   return {r,manual,other:{loc:tr.querySelector('.gas-loc').value,phone:tr.querySelector('.gas-phone').value}};
  });
  add('offline-showroom-business-fields',replay.r.agentId==='G2_B'&&replay.r.loc==='عنوان اصطناعي'&&replay.r.phone==='770000001'&&replay.r.qty==='');
  add('manual-contacts-retained',replay.manual.loc==='موقع يدوي'&&replay.manual.phone==='770000099');
  add('new-identity-no-old-contact',!replay.other.loc&&!replay.other.phone);
  await p.screenshot({path:path.join(out,name+'-offline-status.png')});
  mode='names';networkDown=false;await ctx.setOffline(false);await p.waitForFunction(()=>navigator.onLine);
  await p.waitForFunction(d=>v33PublicRuntime.visible(d)?.envelope?.contract==='agent-choices-v3',B);
  add('auto-reconnect-scoped-names',successful>before&&(await choice())[0]?.phone==='');
  networkDown=true;const namesBefore=successful;
  const noStoredContacts=await p.evaluate(async()=>{
   const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(MoitV33PublicRegistry.DB);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
   try{const list=await new Promise((resolve,reject)=>{const r=db.transaction('snapshots').objectStore('snapshots').getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    return list.length>=2&&list.every(s=>s.contract===MoitV33PublicRegistry.NAMES&&s.rows.every(a=>!('addr' in a)&&!('phone' in a)));
   }finally{db.close();}
  });
  add('names-downgrade-scrubs-disk',noStoredContacts);
  const nonce='old-'+Date.now();await p.evaluate(n=>window.__g2Old=n,nonce);
  await p.waitForFunction(()=>MoitV3Primary.info().confirmed);
  const response=await p.reload({waitUntil:'domcontentloaded'});assert(response?.ok()&&response.request().isNavigationRequest());await boot();assert.equal(await p.evaluate(n=>window.__g2Old===n,nonce),false);
  await select(A);await wait('G2_A');add('real-reload-local-names-no-contacts',(await choice())[0].phone===''&&(await choice())[0].addr==='');
  await ctx.close();ctx=null;await launch();await select(B);await wait('G2_B');
  add('browser-reopen-local-scope',(await choice()).length===1&&(await choice())[0].id==='G2_B'&&(await choice())[0].phone==='');
  add('offline-no-successful-network-read',successful===namesBefore);
  const localShowroom=await p.evaluate(()=>{
   const t=document.getElementById('gasTbody');t.replaceChildren();const protectedRow=appendGasRow(null,{qty:'0',notes:'ملاحظة محفوظة'});
   const before=collectFullFormState().gasRows[0];const btn=document.getElementById('addShowroomGasRowBtn');btn.click();
   const first=collectFullFormState().gasRows;btn.click();const second=collectFullFormState().gasRows;
   return {label:btn.textContent,first,second,before,protectedNode:t.rows[0]===protectedRow};
  });
  add('showroom-label-replaced',localShowroom.label.includes('إدراج معارض الشركة')&&!localShowroom.label.includes('200'));
  add('offline-showroom-identity-no-contact-leak',localShowroom.first.length===2&&localShowroom.first[1].agentId==='G2_B'&&localShowroom.first[1].agentRevision===1&&localShowroom.first[1].status==='معرض الشركة'&&localShowroom.first[1].qty===''&&localShowroom.first[1].loc===''&&localShowroom.first[1].phone==='');
  add('protected-nameless-zero-row-exact',localShowroom.protectedNode&&JSON.stringify(localShowroom.first[0])===JSON.stringify(localShowroom.before));
  add('repeat-showroom-insertion-idempotent',JSON.stringify(localShowroom.first)===JSON.stringify(localShowroom.second));
  await p.screenshot({path:path.join(out,name+'-showrooms.png')});
  const guards=await p.evaluate(()=>{
   const tb=document.getElementById('gasTbody'),button=document.getElementById('addShowroomGasRowBtn'),zero=document.getElementById('v54GasZeroConfirmed');
   tb.replaceChildren();appendGasRow(null);const before=JSON.stringify(collectFullFormState().gasRows);
   const oldZero=zero.checked,oldExtra=window.__loadedReportExtra;
   zero.checked=true;button.click();const zeroProtected=JSON.stringify(collectFullFormState().gasRows)===before;
   zero.checked=false;window.__loadedReportExtra={...oldExtra,opsGasAuthority:{operationId:'SYNTHETIC',revision:1}};
   button.click();const authorityProtected=JSON.stringify(collectFullFormState().gasRows)===before;
   zero.checked=oldZero;window.__loadedReportExtra=oldExtra;return {zeroProtected,authorityProtected};
  });
  add('showroom-explicit-zero-authority-guard',guards.zeroProtected);
  add('showroom-central-protected-authority-guard',guards.authorityProtected);
  const capacity=await p.evaluate(()=>{
   const t=document.getElementById('gasTbody');t.replaceChildren();
   for(let i=0;i<500;i++)appendGasRow(null,{agent:'صف اصطناعي '+i,qty:'0'});
   const before=JSON.stringify(collectFullFormState().gasRows);document.getElementById('addShowroomGasRowBtn').click();
   const same=before===JSON.stringify(collectFullFormState().gasRows)&&t.rows.length===500;
   t.replaceChildren();appendGasRow(null);return same;
  });
  add('showroom-capacity-no-partial-write',capacity);

  const violation=await p.evaluate(()=>{
   const label='عدم وجود سجل تجاري',original=collectFullFormState();
   const historical={...original,violations:{v1:'2'},logRows:[]};
   applyFullFormState(historical,{primaryLocal:true});
   const historicalBlank=document.querySelector('[data-viol-id="v18"]').value==='';
   const target={...original,violations:{v1:'2',v18:'3'},logRows:[{firm:'منشأة اختبار',type:label,proc:'',status:'قيد المتابعة',photos:[]}]};
   applyFullFormState(target,{primaryLocal:true});
   const after=collectFullFormState(),counter=document.querySelector('[data-viol-id="v18"]');
   const select=document.getElementById('moit567QuickViolationType');
   const options=[...document.getElementById('v33ViolationTypes').options];
   const total=document.getElementById('kpiViolationsTotal').textContent;
   const detail=after.logRows.some(r=>r.firm==='منشأة اختبار'&&r.type===label&&!r.proc);
   counter.value='0';counter.dispatchEvent(new Event('input',{bubbles:true}));
   const explicitZero=collectFullFormState().violations.v18==='0';
   applyFullFormState(original,{primaryLocal:true});
   return {historicalBlank,count:VIOLATIONS_LIST.length,old:after.violations.v1,newValue:after.violations.v18,quick:[...select.options].some(o=>o.value==='v18'&&o.textContent===label),detailed:options.some(o=>o.value===label),detail,total,explicitZero};
  });
  add('v18-historical-absence-not-zero',violation.historicalBlank&&violation.explicitZero);
  add('v18-one-catalog-18-types-and-options',violation.count===18&&violation.quick&&violation.detailed);
  add('v18-counter-and-detail-roundtrip',violation.old==='2'&&violation.newValue==='3'&&violation.detail&&violation.total==='5');
  add('local-visible-stale-not-fresh',await p.locator('#v3GasAgentSync').evaluate(e=>e.dataset.state==='stale'));
  mode='business';networkDown=false;await select(A);await wait('G2_A');
  await p.evaluate(()=>{const t=document.getElementById('gasTbody');t.replaceChildren();appendGasRow(null);document.getElementById('addShowroomGasRowBtn').click();const row=t.rows[0];row.querySelector('.gas-qty').value='123';row.querySelector('.gas-notes').value='ملاحظة يدوية';row.querySelector('.gas-loc').value='عنوان يدوي';});
  const observed=await p.evaluate(()=>collectFullFormState().gasRows);
  add('showroom-live-contacts-and-stable-id',observed.length===1&&observed[0].agentId==='G2_A'&&observed[0].phone==='770000001');
  nameA='معرض اختبار أ بعد التعديل';revisionA=5;await select(A);await wait('G2_A');
  await p.evaluate(()=>document.getElementById('addShowroomGasRowBtn').click());
  add('renamed-showroom-keeps-exact-observed-row',JSON.stringify(observed)===JSON.stringify(await p.evaluate(()=>collectFullFormState().gasRows)));
  mode='names';await select(B);await wait('G2_B');
  add('names-downgrade',(await choice())[0].phone==='');
  networkDown=true;await select(A);await wait('G2_A');
  add('global-live-contact-scrub',(await choice())[0].phone===''&&(await choice())[0].addr==='');
  mode='disabled';networkDown=false;await select(B);
  await p.waitForFunction(()=>!getGasAgentsForDirectorate(document.getElementById('directorateSelect').value).some(a=>String(a.agentId).startsWith('G2_')));
  networkDown=true;await select(A);
  add('revocation-clears-other-scope',(await choice()).length===0);
  await ctx.close();ctx=null;await launch();await select(B);
  add('revocation-survives-reopen',(await choice()).length===0);
  add('no-management-auth-or-production-write',posts.every(x=>['read_data','agent_registry_choices_v3','gas_station_read_v1'].includes(x.action))&&posts.filter(x=>x.action==='agent_registry_choices_v3').every(x=>!x.hasSession));
  await require('./v33-extended.cjs').exportsCheck(p,out,name);add('v18-word-excel-share-files',true);
  assert.deepEqual(errors,[]);
  console.log('G2_CONNECTED_PASS '+name+' '+checks.length+' checks');
 }catch(e){console.error('G2_CONNECTED_FAILURE',name,String(e));throw e;}
 finally{if(ctx)await ctx.close();fs.rmSync(profile,{recursive:true,force:true});fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({sourceSha:process.env.GITHUB_SHA,browser:name,checks,posts,errors},null,2));}
}
(async()=>{try{let ready=false;for(let i=0;i<80;i++){try{const r=await fetch(origin+'/__moit_field_health');if(r.ok){ready=true;break;}}catch{}await delay(100);}assert(ready,'gateway startup');const errors=[];for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){try{await qualify(name,engine);await require('./v33-offline-roundtrip.cjs')(engine,name,origin,out);await require('./v33-extended.cjs').measure(engine,name,origin,out);}catch(e){errors.push(name+': '+e);}}assert.deepEqual(errors,[]);
 const stopped=new Promise(r=>server.once('close',r));server.kill();await stopped;
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  try{await require('./v33-sw-field.cjs')(engine,name,origin,out,dir);}catch(e){errors.push(name+': '+e.stack);}
 }
 assert.deepEqual(errors,[]);}finally{if(!server.killed)server.kill();}})().catch(e=>{console.error(e);process.exitCode=1});
