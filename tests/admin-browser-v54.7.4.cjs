'use strict';
// Actual ops.html in Chromium and Firefox. Every Apps Script request is fulfilled
// locally with synthetic data. No Google API, Gemini or production mutation.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const crypto=require('node:crypto');
const sectionOnly=process.env.MOIT_ADMIN_SECTIONS_ONLY==='1';
const stable=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(stable).join(',')+']':'{'+Object.keys(x).sort().filter(k=>x[k]!==undefined).map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';
const dist=path.resolve(__dirname,'../hosting-dist');
const allow=new Set(fs.readdirSync(dist));
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1)||'ops.html';
 if(req.method!=='GET'||!allow.has(name)){res.writeHead(404);return res.end();}
 const mime=name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':name.endsWith('.png')?'image/png':'application/octet-stream';
 res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,name)));
});
let checks=0;const check=(v,l)=>{assert.ok(v,l);checks++;};
async function main(){
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const browser=await engine.launch({headless:true});
  try{
  for(const [width,height] of (sectionOnly?[[360,800],[390,844],[768,1024],[1440,900]]:process.env.MOIT_PADDLE_ONLY==='1'?[[390,844]]:[[360,800],[390,844],[768,1024],[1440,900]])){
   const context=await browser.newContext({viewport:{width,height},serviceWorkers:'block'});
   let dirs=[],mode='legacy',keys=[{idx:0,masked:'••••ABCD'}],hold=null,pinSaved=false,added=false,removed=false,toggled=false,unsupported=false;
   const actions=[],errors=[];let sectionRows=new Map(),sectionReceipts=new Map(),sectionWrites=0,loseAck=false,conflict=false,badReceipt=false,lastPatch=null;
   const fxRows=new Map(),fxHistory=new Map();let fxEnabled=false,fxWrites=0,fxStaleRead=false,fxLoseAck=false,fxLastPatch=null;
   const fxKeys=['usdBuy','usdSell','sarBuy','sarSell'],fxContract='v56.4-admin-fx-v1',fxObs=value=>({state:'observed',value}),fxMissing=()=>({state:'missing',value:null});
   const fxRow=(d,dt)=>fxRows.get(d+'|'+dt)||{directorate:d,visitDate:dt,reportState:'missing',revision:0,fxRecordId:null,editable:true,values:Object.fromEntries(fxKeys.map(k=>[k,fxMissing()])),adminFields:[]};
   const token='fixture-session',syntheticKey='AQ.'+'S'.repeat(24);
   const pool=()=>({status:'success',count:keys.length,keys:keys.map((k,i)=>mode==='modern'?{idx:i,masked:k.masked,enabled:k.enabled!==false,keyRef:'fixture-ref-'+i}:{idx:i,masked:k.masked}),activeModel:'auto',...(mode==='modern'?{poolStatus:{configuredLimits:{rpm:5,rpd:20},observedGenerationRequestsLastMinute:4,observedGenerationRequestsToday:34,quotaVerified:false,telemetry:{completed:2,success:2,failed:0}}}:{})});
   const bounded=p=>{let t;return Promise.race([p,new Promise((_,reject)=>{t=setTimeout(()=>reject(Error('synthetic request did not start')),15000);})]).finally(()=>clearTimeout(t));};
   const arm=()=>{let enter,release;const h={entered:new Promise(r=>enter=r),gate:new Promise(r=>release=r)};h.enter=enter;h.release=release;hold=h;return h;};
   await context.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin===origin&&req.method()==='GET')return route.continue();
    if(req.method()==='GET'&&['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname))return route.continue();
    if(url.hostname!=='script.google.com'||req.method()!=='POST')return route.abort();
    let d;try{d=JSON.parse(req.postData()||'{}');}catch(_){return route.abort();}
    actions.push(d.action);
    const send=j=>route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(j)});
    if(d.action==='admin_verify_pin')return send(d.adminPin==='2468'?{status:'success',valid:true,sessionToken:token}:{status:'error',code:'INVALID_ADMIN_PIN'});
    if(d.sessionToken!==token)return send({status:'error',code:'FORBIDDEN'});
    if(d.action==='read_data'){
      const fxObservations=fxEnabled?[...fxRows.entries()].filter(([key,r])=>!sectionRows.has(key)&&fxKeys.some(k=>r.values[k].state==='observed')).map(([key,r])=>({directorate:r.directorate,visitDate:r.visitDate,fxRecordId:r.fxRecordId,revision:r.revision,source:'admin-fx',adminFields:r.adminFields,...Object.fromEntries(fxKeys.map(k=>[k,r.values[k].value]))})):[];
      return send({status:'success',schemaVersion:'v53-integrity',reports:sectionOnly?[...sectionRows.values()]:[],fxObservations,evidenceRows:[],campaignRows:[],campaigns:[],exclusions:[],syncMeta:{days:d.days||'all'}});
    }
    // Synthetic transport only: does not certify the private deployed server.
    if(sectionOnly&&d.action==='admin_fx_read'){
      if(!fxEnabled)return send({status:'error',code:'UNKNOWN_ACTION'});
      const rr=dirs.map(dir=>fxRow(dir,d.visitDate));
      if(fxStaleRead){fxStaleRead=false;const r=rr.find(x=>x.revision>1);if(r)rr[rr.indexOf(r)]={...r,revision:r.revision-1};}
      return send({status:'success',contract:fxContract,unit:'YER_PER_UNIT',visitDate:d.visitDate,rows:rr});
    }
    if(sectionOnly&&d.action==='admin_fx_history'){
      const r=fxRow(d.directorate,d.visitDate);
      return send({status:'success',contract:fxContract,directorate:d.directorate,visitDate:d.visitDate,fxRecordId:r.fxRecordId,revision:r.revision,entries:fxHistory.get(d.directorate+'|'+d.visitDate)||[]});
    }
    if(sectionOnly&&d.action==='admin_section_patch'&&d.section==='fx'){
      if(!fxEnabled)return send({status:'error',code:'UNKNOWN_ACTION'});
      const key=d.directorate+'|'+d.visitDate,r=fxRow(d.directorate,d.visitDate),cached=sectionReceipts.get(d.operationId);
      if(cached)return send(cached);
      if(d.baseRevision!==r.revision||d.fxRecordId!==r.fxRecordId)return send({status:'error',code:'REVISION_CONFLICT'});
      if(!d.changes||!Object.keys(d.changes).length||Object.entries(d.changes).some(([k,v])=>!fxKeys.includes(k)||v!==null&&(!Number.isFinite(v)||v<=0)))return send({status:'error',code:'VALIDATION_ERROR'});
      fxLastPatch=d;
      const canonical={action:d.action,directorate:d.directorate,visitDate:d.visitDate,baseRevision:d.baseRevision,section:d.section,fxRecordId:d.fxRecordId,changes:d.changes,reason:d.reason||'',restoreOf:d.restoreOf||null};
      const payloadHash=crypto.createHash('sha256').update(stable(canonical)).digest('hex'),before={},after={};
      for(const [k,v] of Object.entries(d.changes)){before[k]=r.values[k];after[k]=v===null?fxMissing():fxObs(v);}
      const next={...r,revision:r.revision+1,fxRecordId:r.fxRecordId||'FX-'+crypto.createHash('sha256').update(key).digest('hex').slice(0,32),originalValues:r.originalValues||r.values,values:{...r.values,...after},adminFields:[...new Set([...r.adminFields,...Object.keys(after)])]};
      fxRows.set(key,next);fxWrites++;
      fxHistory.set(key,[...(fxHistory.get(key)||[]),{operationId:d.operationId,revision:next.revision,actor:'fixture admin',at:'2026-12-02T10:00:00Z',before,after}]);
      const report=sectionRows.get(key);if(report)for(const [k,v] of Object.entries(d.changes))report[k]=v;
      const ack={status:'success',contract:fxContract,state:'COMMITTED',section:'fx',operationId:d.operationId,directorate:d.directorate,visitDate:d.visitDate,fxRecordId:next.fxRecordId,revision:next.revision,payloadHash,auditLogged:true};
      sectionReceipts.set(d.operationId,ack);if(fxLoseAck){fxLoseAck=false;return route.abort();}return send(ack);
    }
    if(sectionOnly&&d.action==='admin_section_read'){
      const r=sectionRows.get(d.directorate+'|'+d.visitDate),prev=[...sectionRows.values()].filter(r=>r.directorate===d.directorate&&r.visitDate<d.visitDate).sort((a,b)=>b.visitDate.localeCompare(a.visitDate))[0];
      return send({status:'success',contract:'v56.2-admin-sections-v1',directorate:d.directorate,visitDate:d.visitDate,found:!!r,revision:r?.revision||0,reportId:r?.reportId||null,prices:r?.prices||{},gasRows:r?.gasRows||[],gasStation:r?.gasStation||'',gasTotal:r?.gasTotal??null,previous:prev?{visitDate:prev.visitDate,prices:prev.prices}:null});
    }
    if(sectionOnly&&d.action==='operation_status'){
      const j=sectionReceipts.get(d.operationId);return send(j?{status:'success',found:true,state:'COMMITTED',operationId:d.operationId,receipt:j,payloadHash:j.payloadHash}:{status:'success',found:false,state:'NOT_FOUND'});
    }
    if(sectionOnly&&d.action==='admin_section_patch'){
      lastPatch=d;const key=d.directorate+'|'+d.visitDate,old=sectionRows.get(key),cached=sectionReceipts.get(d.operationId);
      if(cached)return send(cached);
      if(conflict||d.baseRevision!==(old?.revision||0)){conflict=false;return send({status:'error',code:'REVISION_CONFLICT',error:'تغير التقرير'});}
      const canonical={action:d.action,section:d.section,directorate:d.directorate,visitDate:d.visitDate,baseRevision:d.baseRevision,...(d.section==='prices'?{changes:d.changes}:{gasStation:d.gasStation.trim(),gasRows:d.gasRows,gasTotal:d.gasTotal})};
      const payloadHash=crypto.createHash('sha256').update(stable(canonical)).digest('hex');
      const next={...(old||{directorate:d.directorate,visitDate:d.visitDate,reportId:'REP-FIXTURE-'+(sectionRows.size+1),prices:{},gasRows:[],gasTotal:null,notes:'preserve me',extraDataJson:'{"priceCatalogRevision":"v54.9"}'}),revision:d.baseRevision+1};
      if(d.section==='prices')next.prices={...next.prices,...d.changes};else Object.assign(next,{gasRows:d.gasRows,gasStation:d.gasStation,gasTotal:d.gasTotal});
      sectionRows.set(key,next);sectionWrites++;
      const j={status:'success',state:'COMMITTED',operationId:d.operationId,reportId:next.reportId,revision:next.revision,directorate:d.directorate,visitDate:d.visitDate,section:d.section,payloadHash,auditLogged:true,evidenceFailedCount:0};
      sectionReceipts.set(d.operationId,j);if(loseAck){loseAck=false;return route.abort();}if(badReceipt){badReceipt=false;return send({...j,payloadHash:'0'.repeat(64)});}return send(j);
    }
    if(d.action==='admin_get_dir_pins')return send({status:'success',dirPins:Object.fromEntries(dirs.map(x=>[x,'CONFIGURED']))});
    if(d.action==='admin_set_dir_pin'){pinSaved=d.newPin==='4567'&&d.directorate===dirs[0];return send(pinSaved?{status:'success',dirPins:Object.fromEntries(dirs.map(x=>[x,'CONFIGURED']))}:{status:'error',code:'INVALID_PIN'});}
    if(d.action==='admin_get_gemini_keys'){
     const h=hold;hold=null;if(h){h.enter();await h.gate;}
     if(mode==='network')return route.abort();
     if(mode==='expired')return send({status:'error',code:'AUTH_REQUIRED'});
     if(mode==='empty')return send({status:'success',keys:[],count:0});
     if(mode==='malformed')return send({status:'success',keys:[],count:5});
     return send(pool());
    }
    if(d.action==='admin_add_gemini_key'){added=d.apiKey===syntheticKey;if(added)keys.push({masked:'••••WXYZ'});return send(added?pool():{status:'error',code:'INVALID_KEY'});}
    if(d.action==='admin_remove_gemini_key'){removed=d.idx===1&&keys.length===2;if(removed)keys.splice(1,1);return send(removed?pool():{status:'error',code:'INVALID_KEY'});}
    if(d.action==='admin_test_gemini_keys')return send({status:'success',count:keys.length,healthyCount:keys.length});
    if(d.action==='admin_set_gemini_key_enabled'){if(unsupported)return send({status:'error',code:'UNKNOWN_ACTION'});toggled=d.keyRef==='fixture-ref-0'&&typeof d.enabled==='boolean';if(toggled)keys[0].enabled=d.enabled;return send(toggled?pool():{status:'error',code:'INVALID_KEY'});}
    return send({status:'error',code:'UNKNOWN_ACTION'});
   });
   const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.setDefaultTimeout(25000);
   // A deterministic fixture lifecycle: seed before authentication, let the
   // application's own initial sync finish, and only then drive the UI.
   const navigations=[],documentRequests=[],failedResources=[];
   page.on('framenavigated',f=>{if(f===page.mainFrame())navigations.push(f.url());});
   page.on('request',r=>{if(r.isNavigationRequest()&&r.frame()===page.mainFrame())documentRequests.push(new URL(r.url()).pathname);});
   page.on('requestfailed',r=>{const u=new URL(r.url());if(r.isNavigationRequest()||u.origin===origin)failedResources.push({path:u.pathname,reason:r.failure()?.errorText||''});});
   const syncReady=()=>page.waitForFunction(()=>window.__moitOpsToken==='fixture-session'&&document.getElementById('syncDot')?.classList.contains('bg-emerald-400')&&!document.getElementById('btnCloudSync')?.disabled&&document.getElementById('syncStatusText')?.textContent.includes('تمت المزامنة'));
   const assertNav=(expected,stage)=>{check(navigations.length===expected,'unexpected page navigation '+stage+' '+JSON.stringify(navigations));check(documentRequests.length===expected,'unexpected document request '+stage+' '+JSON.stringify(documentRequests));};
   const click=id=>page.evaluate(id=>document.getElementById(id).click(),id);
   const waitText=(id,part)=>page.waitForFunction(([id,part])=>document.getElementById(id)?.textContent.includes(part),[id,part]);
   const waitIdle=()=>page.waitForFunction(()=>!opsAdminJobs.keys&&!opsAdminJobs.pins);
   const n=action=>actions.filter(x=>x===action).length;
   try{
    await page.goto(origin+'/ops.html',{waitUntil:'load',timeout:60000});
    await page.waitForFunction(()=>typeof MoitAi547==='object'&&typeof MoitAnalytics==='object'&&typeof tailwind==='object'&&typeof loadOpsGeminiKeysPool==='function',null,{timeout:20000});
    dirs=await page.evaluate(()=>ADEN_8_DIRS.slice());check(dirs.length===8,'eight districts '+name);
    await click('btnOpenOpsPins');check(await page.locator('#opsPinsModal').evaluate(e=>e.classList.contains('hidden')),'unauthenticated modal denied');
    const district=dirs[0],date='2026-12-02',key=district+'|'+date;
    if(sectionOnly){
      page.on('dialog',d=>d.accept());
      sectionRows.set(key,{directorate:district,visitDate:date,reportId:'REP-FIXTURE-OLD',revision:1,prices:{f1:37000,f2:40000},gasTotal:123,gasRows:[{agent:'existing',qty:123,status:'صرف طبيعي'}],gasStation:'روان',notes:'preserve me',extraDataJson:'{"priceCatalogRevision":"v54.9"}'});
    }
    await page.locator('#opsEntryPinInput').fill('2468');await click('opsEntryUnlockBtn');
    await page.waitForFunction(()=>window.__moitOpsToken==='fixture-session');
    if(sectionOnly){
      await syncReady();
      assertNav(1,'initial synchronization');
      check(await page.evaluate(([d,t])=>allReports.some(r=>r.directorate===d&&r.visitDate===t&&r.prices.f1===37000),[district,date]),'initial sync has exact fixture');
      await page.locator('[data-tab="price-register"]').click();
      await page.locator('#prMode').selectOption('day');
      await page.locator('#prFrom').fill(date);
      await page.waitForFunction(()=>document.querySelector('#prMatrix tbody td.pr-district')?.textContent.includes('37,000'));
      assertNav(1,'before first price interaction');
      // Real pointer interaction: no forced click and no DOM click fallback.
      const firstCell=page.locator('#prMatrix tbody tr').first().locator('td.pr-district').first();
      await firstCell.click();
      check(await page.locator('#v562CellDialog').isVisible(),'pointer opened exact cell');
      check(await page.locator('#v562CellDir').inputValue()===district&&await page.locator('#v562CellDate').inputValue()===date,'first cell scope');
      await page.locator('#v562CellRows input').waitFor();
      check(await page.locator('#v562CellRows input').inputValue()==='37000','exact cell price '+name);
      check(await page.locator('#v562CellDir').isDisabled()&&await page.locator('#v562CellDate').isDisabled(),'scope immutable');
      const geometry=await page.locator('#v562CellDialog').evaluate(e=>{const b=e.getBoundingClientRect();return {x:b.x,r:b.right,y:b.y,b:b.bottom,w:innerWidth,h:innerHeight};});
      check(geometry.x>=-1&&geometry.r<=geometry.w+1&&geometry.y>=-1&&geometry.b<=geometry.h+1,'dialog fits viewport');
      await page.locator('#v562CellRows input').fill('0');check(await page.locator('#v562CellSave').isDisabled(),'zero invalid');
      await page.locator('#v562CellRows input').fill('٣٨٬٠٠٠');await page.locator('#v562CellSave').click();
      await page.waitForFunction(()=>!document.getElementById('v562CellDialog').open);
      check(sectionRows.get(key).prices.f1===38000&&sectionRows.get(key).prices.f2===40000&&sectionRows.get(key).gasTotal===123,'exact price patch preserves gas');
      check(!lastPatch.pin&&!lastPatch.adminPin&&lastPatch.sessionToken===token,'admin session without district PIN');
      // Every directorate column must be reachable with normal pointer clicks, including missing readings.
      for(let k=1;k<dirs.length;k++){
        const cell=page.locator('#prMatrix tbody tr').first().locator('td.pr-district').nth(k);
        await cell.click();await page.locator('#v562CellRows input').waitFor();
        check(await page.locator('#v562CellDir').inputValue()===dirs[k]&&await page.locator('#v562CellDate').inputValue()===date,'pointer scope column '+k);
        check(await page.locator('#v562CellRows input').inputValue()==='','missing is not zero');
        await page.locator('#v562CellClose').click();await page.waitForFunction(()=>!document.getElementById('v562CellDialog').open);
      }
      // A far row remains reachable after horizontal and vertical scrolling.
      await page.locator('#prMatrix tbody tr').last().locator('td.pr-district').last().click();
      await page.locator('#v562CellRows input').waitFor();check(await page.locator('#v562CellRows input').getAttribute('data-price-id')==='pf1','last row exact item');
      await page.locator('#v562CellClose').click();await page.waitForFunction(()=>!document.getElementById('v562CellDialog').open);
      await page.locator('[data-tab="admin-sections"]').click();await page.locator('#v562FullDir').selectOption(district);await page.locator('#v562FullDate').fill('2026-12-03');await page.locator('#v562FullLoad').click();
      await page.waitForFunction(()=>document.querySelectorAll('#v562FullRows input').length===89);
      check(await page.locator('#v562FullRows [data-price-id="f1"]').inputValue()==='38000','new day previous price');
      await page.locator('#v562FullSearch').fill('السنابل');check(await page.locator('#v562FullRows tr:visible').count()===5,'search filter');await page.locator('#v562FullSearch').fill('');
      await page.locator('#v562FullRows [data-price-id="f1"]').fill('39000');loseAck=true;
      await page.locator('#v562FullSave').click();await page.waitForFunction(()=>sessionStorage.getItem('MOIT_V562_ADMIN_PENDING_V1')&&document.getElementById('v562FullSave').textContent.includes('التحقق')&&!document.getElementById('v562FullSave').disabled);
      check(sectionRows.get(district+'|2026-12-03').prices.f1===39000,'lost ACK committed once');const nWrites=sectionWrites;
      assertNav(1,'before intentional recovery reload');
      await page.reload({waitUntil:'load'});
      await page.locator('#opsEntryPinInput').fill('2468');await click('opsEntryUnlockBtn');await syncReady();
      assertNav(2,'after intentional recovery reload');
      await page.locator('#v562PendingRetry').click();await page.waitForFunction(()=>!sessionStorage.getItem('MOIT_V562_ADMIN_PENDING_V1'));
      check(sectionWrites===nWrites,'reload recovery status only');
      await page.locator('[data-tab="admin-sections"]').click();await page.locator('#v562FullDir').selectOption(district);await page.locator('#v562FullDate').fill(date);await page.locator('#v562FullLoad').click();await page.waitForFunction(()=>document.querySelectorAll('#v562FullRows input').length===89);
      await page.locator('#v562FullRows [data-price-id="f1"]').fill('41000');conflict=true;await page.locator('#v562FullSave').click();
      await page.waitForFunction(()=>document.getElementById('v562FullStatus').textContent.includes('تغير التقرير'));
      check(sectionRows.get(key).prices.f1===38000&&!await page.evaluate(()=>sessionStorage.getItem('MOIT_V562_ADMIN_PENDING_V1')),'stale revision rejected');
      check(await page.locator('#v562FullRows [data-price-id="f1"]').inputValue()==='41000' && await page.locator('#v562FullSave').isDisabled(),'conflict preserves the draft for review and prevents stale writes');
      await page.locator('#v562FullGas').click();await page.locator('#gasOcrModal').waitFor({state:'visible'});
      check(await page.locator('#gasOcrDirSelect').inputValue()===district&&await page.locator('#gasOcrDateInput').inputValue()===date,'gas scope selected before file');
      const png=new (require('pngjs').PNG)({width:320,height:420});png.data.fill(255);
      await page.locator('#gasPaddleMode56').check();await page.locator('#gasOcrFileInput').setInputFiles({name:'test.png',mimeType:'image/png',buffer:require('pngjs').PNG.sync.write(png)});
      await page.waitForFunction(()=>!document.getElementById('gasPaddleJson56').disabled);
      const raw={res:{parsing_res_list:[{block_label:'text',block_content:'مديرية المعلا\nالتاريخ 2026-12-04\nمحطة (روان)'},{block_label:'table',block_content:'<table><tr><td>اسم الوكيل</td><td>الكمية</td><td>الحالة</td></tr><tr><td>وكيل اختبار</td><td>٠</td><td>موقف</td></tr><tr><td>الإجمالي</td><td>٠</td><td></td></tr></table>'}]}};
      await page.locator('#gasPaddleJson56').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(raw))});
      await page.waitForFunction(()=>document.querySelectorAll('#gasOcrRowsBody [data-ocr-f="qty"]').length===1);
      check(await page.locator('#gasOcrDirSelect').inputValue()===district&&await page.locator('#gasOcrDateInput').inputValue()===date,'OCR cannot silently override selected scope');
      check(await page.locator('#v562GasScopeNote').innerText().then(s=>s.includes('يختلف')),'scope mismatch visible');
      await page.locator('#commitGasOcrBtn').click();await page.waitForFunction(()=>document.getElementById('gasOcrModal').classList.contains('hidden'));
      check(sectionRows.get(key).gasTotal===0&&sectionRows.get(key).prices.f1===38000&&sectionRows.get(key).notes==='preserve me','gas replaced only gas');
      // Actual UI with synthetic backend, not production acceptance.
      await page.locator('[data-tab="admin-sections"]').click();
      await page.locator('#v564FxTab').click();
      await waitText('v564FxStatus','غير مفعّلة');
      check(await page.locator('#v564FxRows article').count()===0&&fxWrites===0,'FX old server fails closed');
      fxEnabled=true;
      const originalFx={usdBuy:fxObs(1000),usdSell:fxObs(1100.125),sarBuy:fxMissing(),sarSell:fxObs(300)};
      fxRows.set(key,{...fxRow(district,date),reportState:'received',revision:1,fxRecordId:'FX-FIXTURE-BASE',values:originalFx,originalValues:originalFx});
      const independentKey=dirs[1]+'|'+date;
      fxRows.set(independentKey,{...fxRow(dirs[1],date),revision:1,fxRecordId:'FX-'+crypto.createHash('sha256').update(independentKey).digest('hex').slice(0,32),values:{usdBuy:fxMissing(),usdSell:fxObs(1300.375),sarBuy:fxMissing(),sarSell:fxMissing()},adminFields:['usdSell']});
      sectionRows.get(key).usdSell=1100.125;sectionRows.get(key).usdBuy=1000;sectionRows.get(key).sarSell=300;
      await page.locator('#v564FxDate').fill(date);
      await page.waitForFunction(()=>document.querySelectorAll('#v564FxRows article').length===8);
      const firstFx=page.locator('#v564FxRows article').first();
      check(await firstFx.locator('[data-fx-field="sarBuy"]').innerText().then(s=>s.includes('غير مرصود')),'FX missing not zero');
      check(await page.locator('#v564FxSummary').isVisible(),'FX live summary');
      const avgSell=page.locator('[data-fx-average="usdSell"]');
      check(await avgSell.locator('strong').innerText()==='1,200.25'&&(await avgSell.locator('small').innerText()).includes('2 من 8'),'FX decimal average and independent denominator');
      check(await firstFx.locator('[data-fx-field="usdSell"] .fx-number').innerText()==='1,100.125','FX exact visible decimals');
      check(await page.locator('#v564FxAverages .fx-average').count()===4,'FX four independent currency cards');
      check(await page.locator('#v564FxAverages').evaluate(e=>[...e.querySelectorAll('.fx-average')].every(c=>c.scrollWidth<=c.clientWidth+2)),'FX cards no horizontal overflow');
      const bounds=await page.locator('#v564FxPanel').evaluate(e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,w:innerWidth};});
      check(bounds.left>=-1&&bounds.right<=bounds.w+1,'FX panel fits viewport '+width);
      await page.locator('#v564FxDir').selectOption(district);check(await page.locator('#v564FxRows article').count()===1,'FX directorate filter');
      await firstFx.locator('[data-fx-action="edit"]').click();
      check(await page.locator('[data-fx-save]').isDisabled(),'FX no-op disabled');
      await page.locator('#v564FxEdit-usdSell').fill('0');check(await page.locator('[data-fx-save]').isDisabled()&&await page.locator('#v564FxEdit-usdSell').getAttribute('aria-invalid')==='true','FX invalid input blocked');
      await page.locator('#v564FxEdit-usdSell').fill('1234.567890123456789');check(await page.locator('[data-fx-save]').isDisabled(),'FX silent precision loss blocked');
      await page.locator('#v564FxEdit-usdSell').fill('١٬٢٠٠٫١٢٣٤');check(await page.locator('[data-fx-save]').isEnabled(),'FX Arabic grouped decimal accepted');
      fxStaleRead=true;await page.locator('[data-fx-save]').click();
      await waitText('v564FxStatus','قراءة المصدر غير مطابقة');
      check(fxWrites===1&&fxLastPatch.changes.usdSell===1200.1234&&Object.keys(fxLastPatch.changes).length===1&&fxRows.get(key).values.usdBuy.value===1000,'FX only selected field written');
      check(await firstFx.locator('[data-fx-action="edit"]').isDisabled(),'FX readback mismatch locks edits');
      await page.locator('#v564FxLoad').click();await waitText('v564FxStatus','التحقق من قراءته');
      check(await firstFx.locator('[data-fx-field="usdSell"] .fx-number').innerText()==='1,200.1234','FX exact saved decimal visible');
      check((await firstFx.locator('[data-fx-field="usdSell"] .fx-original').innerText()).includes('1,100.125'),'FX original value visible');
      await page.waitForFunction(()=>Math.abs(getRealAvgUsdSell()-1250.2492)<1e-9);
      check(await page.evaluate(()=>allReports.length)===sectionRows.size,'FX standalone included only in currency population');
      await firstFx.locator('[data-fx-action="edit"]').click();await page.locator('#v564FxEdit-sarBuy').fill('٢٩٥٫٥');
      fxLoseAck=true;await page.locator('[data-fx-save]').click();
      await page.waitForFunction(()=>document.getElementById('v562PendingText').textContent.includes('الصرف')&&!document.getElementById('v562PendingRetry').disabled);
      check(fxWrites===2,'FX lost ack committed once');
      await page.locator('#v562PendingRetry').click();await waitText('v564FxStatus','التحقق من قراءته');
      check(fxWrites===2&&fxRows.get(key).values.sarBuy.value===295.5,'FX recovery status only');
      await firstFx.locator('[data-fx-action="history"]').click();await firstFx.getByRole('button',{name:'استعادة القيمة السابقة'}).click();
      await waitText('v564FxStatus','التحقق من قراءته');
      check(fxWrites===3&&fxRows.get(key).values.sarBuy.state==='missing'&&!!fxLastPatch.restoreOf,'FX audited restore');
      check(sectionRows.get(key).gasTotal===0&&sectionRows.get(key).prices.f1===38000,'FX unrelated sections unchanged');
      await page.locator('#v564FxDate').fill('2026-12-01');await page.waitForFunction(()=>document.querySelector('#v564FxRows article')?.dataset.reportState==='missing');
      const reportCount=sectionRows.size;
      await firstFx.locator('[data-fx-action="edit"]').click();await page.locator('#v564FxEdit-usdBuy').fill('990');await page.locator('[data-fx-save]').click();await waitText('v564FxStatus','التحقق من قراءته');
      check(fxRows.get(district+'|2026-12-01').values.usdBuy.value===990&&sectionRows.size===reportCount,'FX fixture standalone does not fabricate report');
      await page.locator('#v564FxDir').selectOption('');await page.locator('#v564FxDate').fill(date);await page.waitForFunction(()=>document.querySelectorAll('#v564FxRows article').length===8);
      fs.mkdirSync('fx-acceptance',{recursive:true});await page.locator('#v564FxPanel').screenshot({path:'fx-acceptance/'+name+'-'+width+'.png',animations:'disabled'});
      await firstFx.locator('[data-fx-action="edit"]').click();await page.locator('#v564FxEdit-usdBuy').fill('1001');await firstFx.getByRole('button',{name:'إلغاء',exact:true}).click();
      check(fxWrites===4&&fxRows.get(key).values.usdBuy.value===1000,'FX cancel no write');
      console.log('v56.4 FX actual browser UI PASS (synthetic backend)',name,width,height,'writes',fxWrites);
      check(!actions.some(a=>a==='gemini_vision'||a==='gemini_brief'||a==='verify_dir_pin'),'no live AI or district auth');
      assertNav(2,'end of scenario');
      check(errors.length===0,'no page errors '+errors.join(';'));
      console.log('v56.2 actual admin sections PASS',name,width,height,'document navigations:',navigations.length);continue;
    }
    if(process.env.MOIT_PADDLE_ONLY==='1'){
      const png=new (require('pngjs').PNG)({width:320,height:420});png.data.fill(255);
      await page.locator('.tab-btn[data-tab="reports"]').click();
      await page.locator('.subtab-btn[data-subrep="gas_analytics"]').click();
      await page.locator('#opsOpenGasOcrBtn').click();
      await page.locator('#gasOcrModal').waitFor({state:'visible'});
      await page.locator('#gasPaddleMode56').check();
      await page.locator('#gasOcrFileInput').setInputFiles({name:'test.png',mimeType:'image/png',buffer:require('pngjs').PNG.sync.write(png)});
      await page.waitForFunction(()=>!document.getElementById('gasPaddleJson56').disabled);
      const raw={res:{parsing_res_list:[{block_label:'text',block_content:'مديرية المعلا\nالتاريخ 2026-12-04\nمحطة (روان)'},{block_label:'table',block_content:'<table><tr><td>اسم الوكيل</td><td>الكمية</td><td>الحالة</td></tr><tr><td>وكيل اختبار</td><td>٠</td><td>موقف</td></tr><tr><td>الإجمالي</td><td>٠</td><td></td></tr></table>'}]}};
      await page.locator('#gasPaddleJson56').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(raw))});
      await page.waitForFunction(()=>document.querySelectorAll('#gasOcrRowsBody [data-ocr-f="qty"]').length===1);
      check(await page.locator('#gasOcrRowsBody [data-ocr-f="qty"]').inputValue()==='0','zero quantity preserved '+name);
      check(await page.locator('#gasOcrDirSelect').inputValue()==='المعلا','scope extracted '+name);
      check(await page.locator('#gasOcrDateInput').inputValue()==='2026-12-04','date extracted '+name);
      check(!actions.some(x=>/gemini|gas_patch/.test(x)),'no cloud or patch '+name);
      await click('cancelGasOcrBtn');
      check(errors.length===0,'no uncaught errors '+name+': '+errors.join('; '));
      console.log('Ops Paddle JSON browser PASS',name);
      continue;
    }
    const pending=arm();await click('btnOpenOpsPins');await bounded(pending.entered);
    await waitText('opsGeminiKeysBadge','جارٍ التحقق');
    const before=n('admin_get_gemini_keys');
    await page.evaluate(()=>{void loadOpsGeminiKeysPool();void loadOpsGeminiKeysPool();});
    check(n('admin_get_gemini_keys')===before,'single-flight load');
    pending.release();await waitText('opsGeminiKeysBadge','1 مفتاح');await waitIdle();
    check(await page.locator('#opsPinsTableBody tr').count()===8,'eight rows');
    check(await page.locator('#opsPinsTableBody').innerText().then(x=>x.includes('سري محمي')),'configured status');
    await click('opsPinsToggleShowBtn');await waitText('opsPinsStatusText','لا يوفر استرجاع');
    check(!(await page.locator('#opsPinsToggleShowBtn').innerText()).includes('إخفاء'),'no false reveal state');
    check(await page.locator('#opsGeminiKeysList').innerText().then(x=>x.includes('غير متاح')),'legacy toggle unavailable');
    check(await page.locator('[data-quota-gauge] [role=progressbar]').count()===0,'legacy unknown has no numeric bar');
    check(await page.locator('[data-quota-gauge="rpd"]').innerText().then(s=>s.includes('غير مقاس')),'legacy unknown RPD');
    const geom=await page.locator('#opsPinsModal > div').evaluate(e=>{const r=e.getBoundingClientRect();return {w:r.width,h:r.height,x:r.left,y:r.top,iw:innerWidth,ih:innerHeight,scroll:document.documentElement.scrollWidth-innerWidth};});
    check(geom.w>0&&geom.x>=-1&&geom.x+geom.w<=geom.iw+1&&geom.y>=-1&&geom.y+geom.h<=geom.ih+1&&geom.scroll<=1,'modal viewport '+name+' '+width+'x'+height);
    if(width===390){
     mode='empty';await click('opsGeminiRefresh542');await waitText('opsGeminiKeysBadge','0 مفتاح');await waitIdle();
     mode='malformed';await click('opsGeminiRefresh542');await waitText('opsGeminiKeysStatus','تعذر التحقق');await waitIdle();
     check(await page.locator('#opsAddGeminiKeyBtn').isDisabled(),'invalid response disables mutation');
     mode='network';await click('opsGeminiRefresh542');await waitText('opsGeminiKeysStatus','تعذر الاتصال');await waitIdle();
     check(!(await page.locator('#opsGeminiRefresh542').isDisabled()),'refresh recovers on failure');
     check(await page.locator('#opsConnectionDiagnostics542').textContent().then(x=>x.includes('NETWORK_ERROR')),'network failure classified without raw response');
     check(await page.locator('#opsGeminiQuotaFreshness542').innerText().then(x=>x.includes('غير محدثة')),'failed refresh explicitly stale');
     mode='legacy';await click('opsGeminiRefresh542');await waitText('opsGeminiKeysBadge','1 مفتاح');await waitIdle();
     const stale=arm();await click('opsGeminiRefresh542');await bounded(stale.entered);await click('opsPinsCloseBtn');stale.release();await waitIdle();
     check(await page.locator('#opsGeminiKeysList').evaluate(e=>e.childElementCount===0),'closed panel rejects late data');
     check(await page.locator('#opsConnectionDiagnostics542').textContent().then(x=>!x.includes('NETWORK_ERROR')),'session diagnostics cleared on close');
     check(await page.locator('#opsGeminiKeysBadge').innerText()==='لم يتم التحقق','closed panel clears count');
     await click('btnOpenOpsPins');await waitText('opsGeminiKeysBadge','1 مفتاح');await waitIdle();
     await page.locator('#opsPinInput_0').fill('٤٥٦٧');await page.locator('#opsPinsTableBody tr').first().locator('button').click();await waitText('opsPinsStatusText','تم حفظ رمز المديرية');await waitIdle();check(pinSaved,'Arabic PIN synthetic save');
     await page.locator('#opsNewGeminiKeyInput').fill(syntheticKey);await click('opsAddGeminiKeyBtn');await waitText('opsGeminiKeysBadge','2 مفتاح');await waitIdle();check(added,'synthetic add');check(await page.locator('#opsNewGeminiKeyInput').inputValue()==='','key input cleared');
     await page.locator('#opsGeminiKeysList button').last().click();await waitText('opsGeminiKeysBadge','1 مفتاح');await waitIdle();check(removed,'synthetic remove');
     await click('opsTestGeminiKeysBtn');await waitText('opsGeminiKeysStatus','نجح فحص قائمة النماذج');await waitIdle();
     mode='modern';await click('opsGeminiRefresh542');await waitIdle();
     check(await page.locator('[data-quota-gauge="rpm"] [role=progressbar]').getAttribute('aria-valuenow')==='80','actual RPM bar 80%');
     check(await page.locator('[data-quota-gauge="rpd"] [role=progressbar]').getAttribute('aria-valuenow')==='100','RPD bar clamps to 100%');
     check(await page.locator('[data-quota-gauge="rpd"]').innerText().then(s=>s.includes('170.0%')&&s.includes('14 طلب')),'actual overage displayed');
     check(await page.locator('[data-quota-gauge="rpm"]').innerText().then(s=>s.includes('الهامش المحلي 1 طلب')),'actual local headroom');
     check(await page.locator('#opsGeminiMonitor542').innerText().then(s=>s.includes('ليست حصة Google الفعلية')&&s.includes('غير مقاس من الخادم الحالي')),'provider and TPM limitations displayed');
     check(await page.locator('#opsGeminiMonitor542 a').getAttribute('href')==='https://aistudio.google.com/rate-limit','official quota link');
     await page.locator('#opsGeminiKeysList button[onclick^="toggleOpsGeminiKey542"]').click();await waitText('opsGeminiKeysStatus','تم تعطيل المفتاح');await waitIdle();check(toggled,'supported toggle');
     unsupported=true;await page.locator('#opsGeminiKeysList button[onclick^="toggleOpsGeminiKey542"]').click();await waitText('opsGeminiKeysStatus','غير متاحة');await waitIdle();
     check(await page.locator('#opsGeminiKeysList button[onclick^="toggleOpsGeminiKey542"]').count()===0,'unsupported toggle removed after explicit response');
     const writes=n('admin_set_gemini_key_enabled');await page.evaluate(()=>{void window.toggleOpsGeminiKey542(0,true);});check(n('admin_set_gemini_key_enabled')===writes,'no repeated unsupported write');
     check(await page.evaluate(key=>![...Object.values(localStorage),...Object.values(sessionStorage),document.body.innerText].some(x=>String(x).includes(key)),syntheticKey),'synthetic key not persisted or displayed');
     mode='expired';await click('opsGeminiRefresh542');await page.waitForFunction(()=>!window.__moitOpsToken&&document.getElementById('opsPinsModal').classList.contains('hidden'));await waitIdle();
     check(await page.locator('#opsGeminiKeysList').evaluate(e=>e.childElementCount===0),'expired session clears keys');
    }else await click('opsPinsCloseBtn');
    check(errors.length===0,'no uncaught page errors '+name+' '+width+'x'+height+': '+errors.join('; '));
    console.log('Admin browser PASS',name,width,height);
   }catch(e){if(sectionOnly){fs.mkdirSync('price-register-acceptance',{recursive:true});await page.screenshot({path:'price-register-acceptance/admin-failure-'+name+'-'+width+'.png',fullPage:true}).catch(()=>{});console.error('Admin browser failing viewport',name,width,height,await page.evaluate(()=>({header:document.querySelector('body>header')?.getBoundingClientRect().toJSON(),matrix:document.getElementById('prMatrix')?.getBoundingClientRect().toJSON(),scroll:document.querySelector('.pr-scroll')?.getBoundingClientRect().toJSON(),pageErrors:[]})).catch(()=>null));console.error('Admin lifecycle diagnostic',JSON.stringify({navigations,documentRequests,failedResources,actions,errors}));}throw e;}finally{if(hold)hold.release();await context.close();}
  }
  }finally{await browser.close();}
 }
 console.log('Admin browser assertions:',checks);
 }finally{await new Promise(resolve=>server.close(resolve));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
