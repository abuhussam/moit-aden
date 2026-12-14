'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium,firefox}=require('playwright');
const dist=path.resolve('hosting-dist'),out='v3-agent-browser-evidence';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||path.basename(name)!==name||!fs.existsSync(path.join(dist,name))){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,name)));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){const browser=await engine.launch();try{
const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),posts=[],errors=[];let release,first=true;
const wait=new Promise(r=>release=r);
await ctx.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());if(req.method()==='GET'&&u.origin===origin)return route.continue();
 if(req.method()==='POST'&&u.hostname==='script.google.com'){const b=req.postDataJSON();posts.push({action:b.action,dir:b.directorate,authenticated:!!b.sessionToken});if(b.action==='agent_registry_read'){
 if(first){first=false;await wait;}
 const rows=[{directorate:b.directorate,agentId:'A1',revision:1,name:'أحمد سالم اختبار',phone:'',addr:'',type:'agent',status:'ACTIVE'},{directorate:b.directorate,agentId:'A2',revision:2,name:'أحمد سالم اختبار',phone:'770000002',addr:'عنوان اختبار',type:'agent',status:'ACTIVE'}];
 return route.fulfill({json:{status:'success',enabled:true,centralWriteContract:'gas-agent-v2',rows}});
 }if(b.action==='read_data')return route.fulfill({json:{status:'success',schemaVersion:'v53-integrity',syncMeta:{days:String(b.days),truncated:false},reports:[],evidenceRows:[]}});return route.fulfill({json:{status:'error',code:'UNSUPPORTED_FIXTURE_ACTION'}});}
 return route.abort();
});
const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.dismiss());await p.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);
await p.evaluate(()=>{const d=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');d.value='المعلا';v.value='2026-12-14';d._moitPreviousScope=d.value;v._moitPreviousScope=v.value;d.dispatchEvent(new Event('change',{bubbles:true}));moitRememberDirSession('المعلا',{status:'success',valid:true,sessionToken:'fixture',directorate:'المعلا',expiresAt:Date.now()+3600000});});
await p.locator('[data-filter="gas"]').click();
const input=p.locator('#gasTbody .gas-agent').first();await input.scrollIntoViewIfNeeded();await input.click();await input.fill('احمد سالم');
// Focus/scroll may legitimately close the floating menu. Wait for scrolling to settle, then open the real control.
await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await input.click();
await p.waitForFunction(()=>{const m=document.getElementById('gasAgentFloatingMenu');return m?.style.display==='block'&&m.textContent.includes('جارٍ قراءة');});
const caret=await input.evaluate(e=>({start:e.selectionStart,end:e.selectionEnd}));
await p.evaluate(()=>{const tr=document.querySelector('#gasTbody tr');tr.querySelector('.gas-phone').value='770009999';tr.querySelector('.gas-loc').value='عنوان محفوظ';});
release();try{await p.waitForFunction(()=>document.getElementById('gasAgentFloatingMenu')?.style.display==='block'&&document.querySelectorAll('#gasAgentFloatingMenu [data-ga-idx]').length===2);}catch(e){const diagnostic=await p.evaluate(()=>({state:v3RegistryState,dir:document.getElementById('directorateSelect')?.value,authorized:!!moitDirSession(document.getElementById('directorateSelect')?.value),registryRows:v54DirRegistry?.rows?.length??null,choices:getGasAgentsForDirectorate(document.getElementById('directorateSelect')?.value).length,flight:!!v3RegistryFlight,menuOpen:!!v3GasMenuScope,display:document.getElementById('gasAgentFloatingMenu')?.style.display,menuText:document.getElementById('gasAgentFloatingMenu')?.textContent,focus:document.activeElement?.className}));console.log('V3_AGENT_DIAGNOSTIC '+JSON.stringify({diagnostic,posts,errors}));fs.writeFileSync(path.join(out,name+'-failure.json'),JSON.stringify({diagnostic,posts,errors},null,2));await p.screenshot({path:out+'/'+name+'-failure.png'});throw e;}
assert.equal(await input.inputValue(),'احمد سالم');
assert.equal(await input.evaluate(e=>document.activeElement===e),true,'focus preserved across late response');
assert.deepEqual(await input.evaluate(e=>({start:e.selectionStart,end:e.selectionEnd})),caret,'caret preserved across late response');
assert.equal(await p.locator('#gasAgentFloatingMenu [data-ga-idx]').count(),2);
await p.evaluate(async()=>{window.dispatchEvent(new Event('scroll'));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
assert.equal(await p.locator('#gasAgentFloatingMenu').evaluate(e=>e.style.display),'block','scroll with visible anchor must reposition rather than dismiss');
const countBefore=posts.filter(x=>x.action==='agent_registry_read').length;
assert.equal(countBefore,1,'one initial in-flight read');
await p.locator('#gasAgentFloatingMenu [data-ga-idx]').first().dispatchEvent('mousedown');
const selected=await p.evaluate(()=>{const tr=document.querySelector('#gasTbody tr'),state=collectFullFormState();return {id:tr._gasSnapshot?.agentId,revision:tr._gasSnapshot?.agentRevision,phone:tr.querySelector('.gas-phone').value,address:tr.querySelector('.gas-loc').value,serializedId:state.gasRows[0].agentId};});
assert.deepEqual(selected,{id:'A1',revision:1,phone:'770009999',address:'عنوان محفوظ',serializedId:'A1'});
await p.evaluate(()=>{const v=document.getElementById('visitDateInput');v.value='2026-12-13';v._moitPreviousScope=v.value;v.dispatchEvent(new Event('change',{bubbles:true}));});
assert.equal(await p.evaluate(()=>getGasAgentsForDirectorate('المعلا').length),2,'date did not clear registry');
assert.equal(posts.filter(x=>x.action==='agent_registry_read').length,countBefore);
await p.evaluate(()=>{const tr=document.querySelector('#gasTbody tr'),i=tr.querySelector('.gas-agent');i.value='٧٧٠٠٠٠٠٠٢';openGasAgentDropdown(i,tr,false);});
assert.equal(await p.locator('#gasAgentFloatingMenu [data-ga-idx]').count(),1);
await p.screenshot({path:out+'/'+name+'-search.png'});
await p.evaluate(()=>moitClearDirSession('المعلا',moitDirSession('المعلا')));
assert.equal(await p.evaluate(()=>getGasAgentsForDirectorate('المعلا').filter(x=>x.source==='central').length),0);
assert.equal(await p.locator('#gasAgentFloatingMenu').evaluate(e=>e.style.display),'none');
assert(posts.every(x=>['agent_registry_read','read_data'].includes(x.action)),'no unexpected action: '+JSON.stringify(posts));
assert(posts.every(x=>x.authenticated),'all reads authenticated');assert.deepEqual(errors,[]);
fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({posts,selected},null,2));console.log('PASS '+name+' original district UI: async dropdown, duplicate names, selection, date and session isolation');await ctx.close();
}finally{await browser.close();}}}finally{await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
