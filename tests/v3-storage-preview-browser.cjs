'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium,firefox}=require('playwright');
const dist=path.resolve('hosting-dist'),out='v3-storage-preview-evidence';fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';if(req.method!=='GET'||path.basename(name)!==name||!fs.existsSync(path.join(dist,name))){res.writeHead(404);return res.end();}res.writeHead(200,{'Content-Type':name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'application/javascript':name.endsWith('.json')?'application/json':'application/octet-stream','Cache-Control':'no-store'});res.end(fs.readFileSync(path.join(dist,name)));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){const browser=await engine.launch();try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}),posts=[],errors=[];
 await ctx.route('**/*',r=>{const req=r.request();if(req.method()==='GET'&&new URL(req.url()).origin===origin)return r.continue();if(req.method()==='POST')posts.push(req.postDataJSON()?.action);return r.abort();});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.dismiss());
 // A normal opening must neither activate the adapter nor create its database.
 await p.goto(origin+'/index.html');await p.waitForFunction(()=>document.querySelectorAll('.price-input').length===89);
 assert.equal(await p.evaluate(()=>typeof MoitV3StoragePreview),'undefined');
 await p.goto(origin+'/index.html?v3StoragePreview=1');await p.waitForFunction(()=>typeof MoitV3StoragePreview==='object'&&document.querySelectorAll('.price-input').length===89);
 const result=await p.evaluate(async()=>{
  const equal=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(m);};
  const key='moit_aden_last_saved_report_v2',scopeDir='المعلا';
  const d=document.getElementById('directorateSelect'),v=document.getElementById('visitDateInput');d.value=scopeDir;v.value='2026-12-14';d._moitPreviousScope=d.value;v._moitPreviousScope=v.value;d.dispatchEvent(new Event('change',{bubbles:true}));
  const notes=document.getElementById('notesTextarea'),tr=document.querySelector('#logTbody tr'),canvas=document.createElement('canvas');
  canvas.width=32;canvas.height=32;canvas.getContext('2d').fillRect(0,0,32,32);
  const image=canvas.toDataURL('image/jpeg',.75);
  tr._evidenceOwner=MoitReportIntegrity.scope(d.value,v.value);tr._photos=[image,image];tr.querySelector('.log-firm').value='fixture';
  notes.value='fixture initial';if(!districtReportReviewSave())throw Error('old save failed');
  notes.value='fixture latest';if(!districtReportReviewSave())throw Error('old latest save failed');
  const exact=JSON.parse(localStorage.getItem(key));
  await MoitV3StoragePreview.flush();equal(MoitV3StoragePreview.state().status,'DURABLE_COPY','preview commit not durable');
  const bundle=await MoitV3StoragePreview.recoveryBundle();
  if(!bundle.drafts.some(x=>JSON.stringify(x.state)===JSON.stringify(exact)))throw Error('actual save was not captured exactly');
  const historical={...exact,visitDate:'2026-12-13',notes:'legacy history',extraUnknown:{n:null,v:0}};
  const historyKey='moit_aden_saved_history_v1',rawHistory=JSON.stringify(Array.from({length:25},(_,i)=>({id:'legacy-'+i,title:'fixture',state:{...historical,notes:'legacy-'+i}})));
  localStorage.setItem(historyKey,rawHistory);
  const badKey='moit_v548_recovery_broken';localStorage.setItem(badKey,'{bad-json');
  const v40='MOIT_DIR_AUTODRAFT_V40',v40raw=JSON.stringify({directorate:scopeDir,visitDate:'2026-12-13',fullState:historical,unknown:'retain'});localStorage.setItem(v40,v40raw);
  const first=await MoitV3StoragePreview.migrate();equal(first.deleted,0,'no retirement');equal(first.cutover,false,'no cutover');
  const copy=await MoitV3StoragePreview.recoveryBundle();
  const h=copy.sources.find(x=>x.key===historyKey&&x.raw===rawHistory);equal(h?.status,'VERIFIED','history source verification');equal(h.drafts.length,25,'all 25 history versions');
  equal(copy.sources.find(x=>x.key===badKey)?.status,'QUARANTINED','corrupt source protected');
  equal(copy.sources.find(x=>x.key===v40&&x.raw===v40raw)?.status,'VERIFIED','V40 exact fullState verified');
  equal(localStorage.getItem(historyKey),rawHistory,'legacy history preserved');equal(localStorage.getItem(badKey),'{bad-json','corrupt source preserved');
  const db=await MoitV3DraftCore.create('MOIT_V3_DraftCore_Preview'),before=await db.stats();
  // Replay immutable source directly: unrelated old writers may create new versions,
  // but reprocessing the exact same key/raw pair must never duplicate its drafts.
  await db.archiveLegacy(historyKey,rawHistory);const after=await db.stats();equal(after,before,'idempotent replay');
  const restored=await db.restore(h.drafts[0].scope,h.drafts[0].draftId);equal(restored.state,JSON.parse(rawHistory)[0].state,'original complete legacy state');
  db.close();
  const groups=await MoitV3StoragePreview.listWork(scopeDir);
  const day=groups.find(x=>x.scope.date==='2026-12-13');
  equal(day?.status,'CONFLICT','independent versions grouped under their actual scope');
  equal(day.branches.length,26,'25 distinct history versions and V40 retained');
  const current=groups.find(x=>x.scope.date==='2026-12-14');
  if(!current||!current.branches.some(b=>b.copies>1))throw Error('exact duplicate draft copies not grouped');
  await MoitV3StoragePreview.restoreWork(current.branches.find(b=>b.active)||current.branches[0]);
  equal(document.getElementById('notesTextarea').value,'fixture latest','real form roundtrip restore');
  try{await MoitV3StoragePreview.listWork('التواهي');throw Error('other district allowed');}catch(e){equal(e.code,'SCOPE_CHANGED','other district not exposed');}
  const dry=await MoitV3StoragePreview.dryRun();equal(dry.eligibleBytes,0,'unproven data not eligible');equal(dry.deletedBytes,0,'nothing deleted');
  return {draftCount:copy.drafts.length,sourceCount:copy.sources.length,historyCount:h.drafts.length,dryRun:dry.status,sourceStatus:first.status,before,after};
 });
 await p.reload();await p.waitForFunction(()=>typeof MoitV3StoragePreview==='object'&&document.querySelectorAll('.price-input').length===89);
 const reopened=await p.evaluate(async()=>{const x=await MoitV3StoragePreview.recoveryBundle();return {history:x.sources.some(s=>s.key==='moit_aden_saved_history_v1'&&s.status==='VERIFIED'&&s.drafts.length===25),notes:document.getElementById('notesTextarea').value,button:!!document.getElementById('saveInternalBtn')};});
 assert.equal(reopened.history,true);assert.equal(reopened.notes,'fixture latest');assert.equal(reopened.button,true);
 assert.deepEqual(posts,[]);assert.deepEqual(errors,[]);
 fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({result,reopened},null,2));console.log('PASS '+name+' original-page compatibility capture, 25 legacy versions, corrupt source, V40, exact replay, reload and protected dry-run');
 await ctx.close();
 }finally{await browser.close();}}}finally{await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
