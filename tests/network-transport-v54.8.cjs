'use strict';
// Chromium CDP bandwidth/latency emulation against a real loopback HTTP server.
// No production Apps Script traffic. Only the browser's original fetch is
// redirected in this isolated test; the real client auth/validation code runs.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../hosting-dist'),files=new Set(fs.readdirSync(root)),dir='صيرة (كريتر)';
let delay=0,large=false,requests=0;
const server=http.createServer((req,res)=>{
 const n=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
 if(req.method==='POST'&&n==='fixture-gas'){
  let raw='';req.on('data',b=>raw+=b);req.on('end',()=>{
   let p;try{p=JSON.parse(raw);}catch(_){res.writeHead(400);return res.end();}
   if(p.action==='verify_dir_pin')requests++;
   const reply=p.action==='verify_dir_pin'?{status:'success',valid:true,sessionToken:'synthetic-net-token',directorate:dir,expiresAt:Date.now()+600000,padding:large?'x'.repeat(65536):''}:p.action==='agent_registry_read'?{status:'success',rows:[],enabled:false}:{status:'success',reports:[],evidenceRows:[],campaigns:[]};
   const body=JSON.stringify(reply);const respond=()=>{if(!res.destroyed){res.writeHead(200,{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body),'Cache-Control':'no-store'});res.end(body);}};
   if(p.action==='verify_dir_pin'&&delay)setTimeout(respond,delay);else respond();
  });return;
 }
 if(req.method!=='GET'||!files.has(n)){res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':n.endsWith('.html')?'text/html; charset=utf-8':n.endsWith('.js')?'application/javascript':n.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(root,n)));
});
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const b=await chromium.launch();const evidence={};
 try{
  const ctx=await b.newContext({viewport:{width:360,height:800},serviceWorkers:'block'});
  const blocked=[],errors=[];
  await ctx.addInitScript(()=>{const real=window.fetch.bind(window);window.fetch=(resource,init)=>{let u;try{u=new URL(typeof resource==='string'?resource:resource.url,location.href);}catch(_){return real(resource,init);}if(u.protocol==='https:'&&u.hostname==='script.google.com'&&/^\/macros\/s\/[^/]+\/exec$/.test(u.pathname))return real('/fixture-gas',init);return real(resource,init);};});
  await ctx.route('**/*',route=>{const req=route.request(),u=new URL(req.url());if(u.origin===origin)return route.continue();if(req.method()==='GET'&&['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname))return route.continue();blocked.push({host:u.hostname,method:req.method()});return route.abort();});
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());
  await p.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});
  await p.waitForFunction(()=>moitQueueLoaded&&!window.__moitOutboxCorrupt&&document.querySelectorAll('.price-input').length===81);
  await p.evaluate(dir=>{const sel=document.getElementById('directorateSelect');sel.value=dir;sel.dispatchEvent(new Event('change'));},dir);
  await p.waitForFunction(()=>!!window.XLSX&&!!window.pdfjsLib&&typeof window.html2canvas==='function');
  const cdp=await ctx.newCDPSession(p);await cdp.send('Network.enable');
  const throttle=async(rate,latency)=>cdp.send('Network.emulateNetworkConditions',{offline:false,latency,downloadThroughput:rate,uploadThroughput:rate,connectionType:'cellular3g'});
  const measure=async(id,rate,latency,min,pad=false)=>{
   delay=0;large=pad;await throttle(rate,latency);const before=requests;
   const out=await p.evaluate(async dir=>{const t=performance.now();const r=await verifyDirPinOnServer(dir,'2468');return {ms:performance.now()-t,valid:r.valid,bytes:r.padding?.length||0};},dir);
   assert(out.valid&&requests===before+1,id+' verified actual HTTP request');
   assert(out.ms>=min,id+' transport emulation not observed '+JSON.stringify(out));
   if(pad)assert.equal(out.bytes,65536);
   evidence[id]={...out,rate,latency,scope:'actual browser auth fetch to synthetic loopback service'};
  };
  await measure('NET-01',-1,0,0);
  await measure('NET-02',125000,0,350,true);
  await measure('NET-03',32000,0,1500,true);
  await measure('NET-04',-1,300,250);
  await measure('NET-05',-1,1000,900);
  await throttle(-1,0);large=false;
  // Real 20s abort timer through the actual PIN gate. An unreachable/slow
  // service cannot create a session, increment a local lockout, or erase data.
  delay=22000;
  const lock=await p.evaluate(dir=>getPinLockoutState(dir),dir);
  await p.evaluate(dir=>{window.__netAuthResult='pending';void window.promptCloudPinBeforeSubmit(dir,'اختبار الشبكة').then(x=>window.__netAuthResult=x);},dir);
  await p.locator('#dirPinGateInput').fill('2468');await p.locator('#dirPinGateConfirmBtn').click();
  await p.waitForFunction(()=>!document.getElementById('dirPinGateError').classList.contains('hidden')&&!document.getElementById('dirPinGateConfirmBtn').disabled,null,{timeout:27000});
  assert.equal(await p.evaluate(dir=>!!moitDirSession(dir),dir),false);
  assert.deepEqual(await p.evaluate(dir=>getPinLockoutState(dir),dir),lock);
  await p.locator('#dirPinGateCancelBtn').click();await p.waitForFunction(()=>window.__netAuthResult===null);
  evidence['NET-09']={scope:'actual 20-second PIN gate abort with synthetic slow service; lockout unchanged'};
  delay=1600;
  await p.evaluate(dir=>{window.__netDelay=null;void verifyDirPinOnServer(dir,'2468').then(x=>window.__netDelay=x.valid);},dir);
  await p.evaluate(()=>{const el=document.querySelector('.price-input');el.value='1275';el.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('moit_aden_last_saved_report_v2')).prices[document.querySelector('.price-input').dataset.priceId]),'1275');
  await p.waitForFunction(()=>window.__netDelay===true,null,{timeout:5000});
  evidence['NET-13']={scope:'actual delayed service response; local edit persisted during wait'};
  evidence['NET-06']={status:'NOT RUN',reason:'CDP packetLoss is not evidence of real TCP packet loss'};
  assert.deepEqual(errors,[]);assert(!blocked.some(x=>x.method==='POST'),'no external POST');
  fs.writeFileSync('v548-network.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence));
  await ctx.close();
 }finally{await b.close();await new Promise(r=>server.close(r));}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
