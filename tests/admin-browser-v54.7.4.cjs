'use strict';
// Actual ops.html in Chromium and Firefox. Every Apps Script request is fulfilled
// locally with synthetic data. No Google API, Gemini or production mutation.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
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
  for(const [width,height] of (process.env.MOIT_PADDLE_ONLY==='1'?[[390,844]]:[[360,800],[390,844],[768,1024],[1440,900]])){
   const context=await browser.newContext({viewport:{width,height},serviceWorkers:'block'});
   let dirs=[],mode='legacy',keys=[{idx:0,masked:'••••ABCD'}],hold=null,pinSaved=false,added=false,removed=false,toggled=false,unsupported=false;
   const actions=[],errors=[];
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
    if(d.action==='read_data')return send({status:'success',schemaVersion:'v53-integrity',reports:[],evidenceRows:[],campaignRows:[],campaigns:[],exclusions:[],syncMeta:{days:d.days||'all'}});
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
   const click=id=>page.evaluate(id=>document.getElementById(id).click(),id);
   const waitText=(id,part)=>page.waitForFunction(([id,part])=>document.getElementById(id)?.textContent.includes(part),[id,part]);
   const waitIdle=()=>page.waitForFunction(()=>!opsAdminJobs.keys&&!opsAdminJobs.pins);
   const n=action=>actions.filter(x=>x===action).length;
   try{
    await page.goto(origin+'/ops.html',{waitUntil:'load',timeout:60000});
    await page.waitForFunction(()=>typeof MoitAi547==='object'&&typeof MoitAnalytics==='object'&&typeof tailwind==='object'&&typeof loadOpsGeminiKeysPool==='function',null,{timeout:20000});
    dirs=await page.evaluate(()=>ADEN_8_DIRS.slice());check(dirs.length===8,'eight districts '+name);
    await click('btnOpenOpsPins');check(await page.locator('#opsPinsModal').evaluate(e=>e.classList.contains('hidden')),'unauthenticated modal denied');
    await page.locator('#opsEntryPinInput').fill('2468');await click('opsEntryUnlockBtn');
    await page.waitForFunction(()=>window.__moitOpsToken==='fixture-session');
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
   }finally{if(hold)hold.release();await context.close();}
  }
  }finally{await browser.close();}
 }
 console.log('Admin browser assertions:',checks);
 }finally{await new Promise(resolve=>server.close(resolve));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
