'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium,firefox}=require('playwright');
const dist=path.resolve(__dirname,'../hosting-dist'),allow=new Set(fs.readdirSync(dist));
const server=http.createServer((req,res)=>{const n=new URL(req.url,'http://localhost').pathname.slice(1)||'ops.html';if(req.method!=='GET'||!allow.has(n)){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,n)));});
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 let count=0;const ok=(v,m)=>{assert.ok(v,m);count++;};
 try{
 for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const browser=await engine.launch();
  try{
   for(const width of [390,1440]){
    const context=await browser.newContext({viewport:{width,height:844},serviceWorkers:'block'}),page=await context.newPage();
    const pin='091726',other='628195',admin='574839',token='fixture-session';let dirs=[],mode='success',requests=0,capability=true,gate=null;const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    const arm=()=>{let enter,release;gate={entered:new Promise(r=>enter=r),wait:new Promise(r=>release=r),enter,release};return gate;};
    await context.route('**/*',async route=>{
     const r=route.request(),u=new URL(r.url());if(r.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return route.continue();
     if(r.method()!=='POST'||u.hostname!=='script.google.com')return route.abort();
     const d=JSON.parse(r.postData()||'{}');const send=j=>route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(j)});
     if(d.action==='admin_verify_pin')return send(d.adminPin===admin?{status:'success',valid:true,sessionToken:token}:{status:'error',code:'INVALID_ADMIN_PIN'});
     if(d.sessionToken!==token)return send({status:'error',code:'FORBIDDEN'});
     if(d.action==='read_data')return send({status:'success',schemaVersion:'v53-integrity',reports:[],evidenceRows:[],campaignRows:[],campaigns:[],exclusions:[],syncMeta:{days:d.days||'all'}});
     if(d.action==='admin_get_dir_pins')return send({status:'success',dirPins:Object.fromEntries(dirs.map(x=>[x,'CONFIGURED'])),...(capability?{pinRevealSupported:true}:{})});
     if(d.action==='admin_get_gemini_keys')return send({status:'success',count:0,keys:[]});
     if(d.action==='admin_get_audit_log')return send({status:'success',logs:[],activeLocks:[]});
     if(d.action==='logout')return send({status:'success'});
     if(d.action==='admin_reveal_dir_pin'){
      requests++;const h=gate;if(h){h.enter();await h.wait;gate=null;}
      if(mode==='expired')return send({status:'error',code:'AUTH_REQUIRED'});
      if(mode==='unsupported')return send({status:'error',code:'UNKNOWN_ACTION'});
      if(d.reauthPin!==admin)return send({status:'error',code:'INVALID_ADMIN_PIN'});
      assert.equal(d.directorate,dirs[0]);assert.match(d.requestId,/^[a-f0-9-]{36}$/);assert(!('adminPin' in d)&&!('currentAdminPin' in d));
      return send({status:'success',directorate:mode==='mismatch'?dirs[1]:d.directorate,pin,requestId:d.requestId,ttlMs:30000,...(mode==='bulk'?{dirPins:{other}}:{})});
     }
     return send({status:'error',code:'UNKNOWN_ACTION'});
    });
    const click=id=>page.evaluate(id=>document.getElementById(id).click(),id);
    const idle=()=>page.waitForFunction(()=>!opsAdminJobs.pins&&!opsAdminJobs.keys);
    const visible=()=>page.waitForFunction(()=>!document.getElementById('opsRevealPanel').classList.contains('hidden'));
    const open=async()=>{await click('opsPinsToggleShowBtn');await visible();await page.locator('#opsRevealDirSelect').selectOption('0');};
    const submit=async (p=admin)=>{await page.locator('#opsRevealAdminPin').fill(p);await click('opsRevealConfirmBtn');};
    const text=()=>page.locator('#opsRevealValue').textContent();
    const clean=async()=>ok(await page.evaluate(([a,b,c])=>![...Object.values(localStorage),...Object.values(sessionStorage),document.body.innerText,...Array.from(document.querySelectorAll('input')).map(e=>e.value)].some(x=>[a,b,c].some(k=>String(x).includes(k))),[pin,other,admin]),'no credentials in storage or visible DOM after clearing');
    const show=async()=>{await open();await submit();await idle();ok(await text()===pin,'exact single PIN');ok(await page.locator('#opsRevealAdminPin').inputValue()==='','admin input cleared');ok(await page.evaluate(([a,b])=>![...Object.values(localStorage),...Object.values(sessionStorage)].some(x=>String(x).includes(a)||String(x).includes(b)),[pin,admin]),'no persistence while shown');};
    try{
     await page.goto(origin+'/ops.html',{waitUntil:'load',timeout:60000});
     await page.waitForFunction(()=>typeof ADEN_8_DIRS!=='undefined'&&typeof tailwind==='object'&&typeof opsRevealSubmit==='function');
     dirs=await page.evaluate(()=>ADEN_8_DIRS.slice());
     await click('btnOpenOpsPins');ok(requests===0,'anonymous denied');
     await page.locator('#opsEntryPinInput').fill(admin);await click('opsEntryUnlockBtn');await page.waitForFunction(()=>window.__moitOpsToken==='fixture-session');
     await click('btnOpenOpsPins');await idle();await page.waitForFunction(()=>opsPinsReady&&opsPinRevealSupported);
     ok(await page.locator('#opsPinsTableBody tr').count()===8,'eight rows retained');
     await open();await submit('111222');await idle();ok(await text()===''&&(await page.locator('#opsRevealStatus').textContent()).includes('غير صحيح'),'wrong PIN hidden');
     await submit();await idle();ok(await text()===pin,'valid PIN revealed');await click('opsRevealCancelBtn');await clean();
     await show();await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await clean();
     await show();await click('opsPinsTabAudit');await clean();await click('opsPinsTabManage');
     await show();await click('opsPinsRefreshBtn');await idle();await clean();
     mode='mismatch';await open();await submit();await idle();await clean();
     mode='bulk';await open();await submit();await idle();await clean();
     mode='success';const delayed=arm();await open();await submit();await delayed.entered;await click('opsPinsCloseBtn');delayed.release();await idle();await clean();
     await click('btnOpenOpsPins');await idle();await show();
     if(width===390){await page.waitForFunction(()=>document.getElementById('opsRevealValue').textContent==='',null,{timeout:35000});await clean();}
     else{await click('opsRevealCancelBtn');await clean();}
     mode='unsupported';await open();await submit();await idle();await clean();ok(!(await page.evaluate(()=>opsPinRevealSupported)),'unsupported capability disabled');
     capability=false;await click('opsPinsRefreshBtn');await idle();const prev=requests;await click('opsPinsToggleShowBtn');ok(requests===prev,'old server never sends reveal request');
     capability=true;await click('opsPinsRefreshBtn');await idle();mode='expired';await open();await submit();await page.waitForFunction(()=>!window.__moitOpsToken);await idle();await clean();
     ok(errors.length===0,'no browser errors');console.log('SECURE_PIN_BROWSER_PASS',name,width);
    }finally{gate?.release();await context.close();}
   }
  }finally{await browser.close();}
 }
 console.log('SECURE_PIN_BROWSER_ASSERTIONS='+count);
 }finally{await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
