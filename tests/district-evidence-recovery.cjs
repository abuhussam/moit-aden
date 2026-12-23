'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium,firefox}=require('playwright');
const dist=path.resolve(process.env.MOIT_EVIDENCE_DIST||'hosting-dist'),out=process.env.MOIT_EVIDENCE_OUT||'district-evidence-recovery';
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||path.basename(name)!==name||!fs.existsSync(path.join(dist,name))){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,name)));});
(async()=>{
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
try{
for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
const browser=await engine.launch();
try{
const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),posts=[],errors=[];
await ctx.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url());
 if(req.method()==='GET'&&(u.origin===origin||['cdn.tailwindcss.com','cdn.jsdelivr.net','cdnjs.cloudflare.com','fonts.googleapis.com','fonts.gstatic.com'].includes(u.hostname)))return route.continue();
 if(req.method()==='POST'&&u.hostname==='script.google.com'){const b=req.postDataJSON();posts.push(b.action);return route.fulfill({json:{status:'success',rows:[],reports:[],evidenceRows:[],enabled:true,centralWriteContract:'gas-agent-v2'}});}
 return route.abort();
});
const open=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());await p.goto(origin+'/index.html',{waitUntil:'load',timeout:60000});await p.waitForFunction(()=>typeof moitEvidenceCanJournal==='function'&&moitEvidenceCanJournal()&&!moitEvidenceScanning);return p;};
const p=await open();
await p.evaluate(()=>{
 const d=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');d.value='المعلا';v.value='2026-12-14';d._moitPreviousScope=d.value;v._moitPreviousScope=v.value;d.dispatchEvent(new Event('change',{bubbles:true}));
 const tr=document.querySelector('#logTbody tr');tr._evidenceOwner=MoitReportIntegrity.scope(d.value,v.value);
 tr.querySelector('.log-firm').value='منشأة اختبار';tr.querySelector('.log-type').value='اختبار استرداد';assertSave();
 function assertSave(){if(districtReportReviewSave()!==true)throw Error('initial save');}
});
await p.locator('[data-filter="violations"]').click();
const row=p.locator('#logTbody tr').first(),input=row.locator('.log-photo-input');
const fixtures=await p.evaluate(async()=>{
 const c=document.createElement('canvas');c.width=160;c.height=120;const x=c.getContext('2d');
 return ['#d51d20','#16ba25'].map(color=>{x.fillStyle=color;x.fillRect(0,0,160,120);return c.toDataURL('image/png').split(',')[1];});
});
const files=fixtures.map((data,i)=>({name:'fixture-'+i+'.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')}));
const key=await p.evaluate(()=>moitEvidenceRowKey(document.querySelector('#logTbody tr')));
const waitJournal=async(page,key,predicate)=>{const deadline=Date.now()+30000;while(Date.now()<deadline){const state=await page.evaluate(async key=>{const r=await moitEvidenceJournal('get',key);return r?{sources:r.entries.filter(e=>e.source instanceof Blob||e.sourceKey).length,outputs:r.entries.filter(e=>e.output).length}:null;},key);if(predicate(state))return state;await page.waitForTimeout(50);}throw Error('journal poll timed out');};
const pause=async()=>p.evaluate(()=>{const real=compressImageFileToDataUrl;window.__evidenceTestReal=real;compressImageFileToDataUrl=(...args)=>{window.__evidenceTestRelease=()=>real(...args);};});
await pause();await input.setInputFiles(files);
await waitJournal(p,key,r=>r?.sources===2);
await p.waitForFunction(()=>typeof window.__evidenceTestRelease==='function');
await p.screenshot({path:out+'/'+name+'-journal-pending.png'});
assert.equal(await p.evaluate(()=>moitEvidenceOutstanding()),true);
assert.equal(await p.evaluate(()=>window.moitPrepareMandatoryUpdate()),false);
await p.evaluate(()=>document.getElementById('sendToGsBtn').click());
assert.equal(await p.evaluate(()=>document.querySelector('#logTbody tr')._photos.length),0);
// Reload while the two original Blobs have committed, before either encoder completes.
await p.reload({waitUntil:'load'});
try{await p.waitForFunction(()=>{const tr=document.querySelector('#logTbody tr');return tr?._photos.length===2&&!moitEvidenceOutstanding();},null,{timeout:60000});}catch(e){
 console.log('RECOVERY_DIAGNOSTIC '+name+' '+JSON.stringify(await p.evaluate(async key=>{
   const tr=document.querySelector('#logTbody tr'),record=await moitEvidenceJournal('get',key);
   return {keyMatch:moitEvidenceRowKey(tr)===key,photos:tr._photos.length,scan:moitEvidenceScanning,work:!!tr._photoWork,pending:!!tr._photoPending,problem:tr._photoProblem||'',status:tr.querySelector('.moit-evidence-status').textContent,record:record?{sources:record.entries.filter(x=>x.source||x.sourceKey).length,outputs:record.entries.filter(x=>x.output).length}:null,locks:(await navigator.locks.query()).held.length};
 },key)));
 await p.screenshot({path:out+'/'+name+'-recovery-failure.png'});throw e;
}
await waitJournal(p,key,r=>r===null);
const recovered=await p.evaluate(async()=>{
 const tr=document.querySelector('#logTbody tr'),out=[];
 for(const src of tr._photos){const i=new Image();i.src=src;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);out.push(Array.from(x.getImageData(20,20,1,1).data.slice(0,3)));}
 return {colors:out,verified:moitEvidenceDurableRow(tr,tr._photos)};
});
assert.equal(recovered.colors.length,2,JSON.stringify(recovered));assert(recovered.colors[0][0]>150&&recovered.colors[0][1]<70);assert(recovered.colors[1][1]>150&&recovered.colors[1][0]<70);assert(recovered.verified);
await p.locator('[data-filter="violations"]').click();
await p.screenshot({path:out+'/'+name+'-recovered.png'});
console.log('PASS committed original Blobs restored in exact order after reload '+name);
// Reopen another tab with the exact same violation snapshot while the first owns a pending job.
await row.locator('.remove-one-photo').first().click();await row.locator('.remove-one-photo').first().click();
await pause();await input.setInputFiles(files[0]);
await waitJournal(p,key,r=>r?.sources===1);
await p.waitForFunction(()=>typeof window.__evidenceTestRelease==='function');
const other=await open();await other.waitForFunction(()=>{const tr=document.querySelector('#logTbody tr');return tr?._photoPending&&!tr._photoWork;},null,{timeout:30000});
assert.equal(await other.evaluate(()=>document.querySelector('#logTbody tr')._photos.length),0);
assert.equal(await other.evaluate(()=>moitEvidenceOutstanding()),true);
await other.close();
// Cancellation is explicit; the original journal must disappear and late result cannot reattach.
await row.locator('.moit-photo-cancel').click();
await p.evaluate(()=>window.__evidenceTestRelease());
await p.waitForFunction(()=>!moitEvidenceOutstanding(),null,{timeout:30000});
await waitJournal(p,key,r=>r===null);
assert.equal(await row.locator('.log-thumbs-wrap img').count(),0);
console.log('PASS cross-tab lock, cancel and no late attachment '+name);
// Replacing the cancelled image uses a new attachment ID, preserving correct row.
await p.evaluate(()=>{compressImageFileToDataUrl=window.__evidenceTestReal;});
await input.setInputFiles(files[1]);
await p.waitForFunction(()=>!moitEvidenceOutstanding()&&document.querySelector('#logTbody tr')._photos.length===1);
assert.equal(await p.evaluate(()=>document.querySelector('#logTbody tr:nth-child(2)')._photos.length),0);
assert.equal(await p.evaluate(()=>moitEvidenceDurableRow(document.querySelector('#logTbody tr'),document.querySelector('#logTbody tr')._photos)),true);
// Inject a decoder failure on a valid source. Verify the original is
// still byte-identical after the failure, then retry with the real decoder.
await row.locator('.remove-one-photo').first().click();
await p.evaluate(()=>{const real=compressImageFileToDataUrl;window.__evidenceFaultReal=real;compressImageFileToDataUrl=(file,dim,q,ok,no)=>no(Error('IMAGE_DECODE'));});
await input.setInputFiles(files);
await p.waitForFunction(()=>{const tr=document.querySelector('#logTbody tr');return tr._photoPending&&!tr._photoWork&&tr._photoProblem==='EVIDENCE_DECODE_RETRY';});
const snapshot=await p.evaluate(async key=>{const r=await moitEvidenceJournal('get',key);return {version:r.version,entries:await Promise.all(r.entries.map(async e=>{const b=await moitEvidenceReadSource(e);return Array.from(new Uint8Array(await b.arrayBuffer()));}))};},key);
assert.equal(snapshot.version,2);assert.deepEqual(snapshot.entries,files.map(f=>Array.from(f.buffer)));
assert.equal(await p.evaluate(()=>moitEvidenceOutstanding()),true);
await p.evaluate(()=>document.getElementById('sendToGsBtn').click());
await p.evaluate(()=>{compressImageFileToDataUrl=window.__evidenceFaultReal;});
await row.locator('.moit-photo-retry').click();
await p.waitForFunction(()=>!moitEvidenceOutstanding()&&document.querySelector('#logTbody tr')._photos.length===2);
await waitJournal(p,key,r=>r===null);
assert.equal(await p.evaluate(async()=> (await moitEvidenceJournal('keys')).filter(k=>String(k).startsWith('source:')).length),0,'no orphan source records');
console.log('PASS decoder failure retains both exact original byte streams, retry and source cleanup '+name);
assert.deepEqual(errors,[]);const allowed=['read_data','verify_dir_pin','agent_registry_read'];if(process.env.MOIT_EVIDENCE_CONNECTED==='1')allowed.push('gas_station_read_v1','agent_registry_choices_v3');assert(posts.every(x=>allowed.includes(x)),JSON.stringify(posts));console.log('EVIDENCE_READONLY_AUDIT '+name+' '+JSON.stringify(posts));
console.log('PASS replacement and row isolation '+name);
await ctx.close();
}finally{await browser.close();}
}
}finally{await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
