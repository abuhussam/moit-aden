'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),http=require('node:http');
const {chromium}=require('playwright');
const source=fs.readFileSync('index.html','utf8');
const core=source.match(/\/\/ BEGIN P1_ARCHIVE_CORE\n([\s\S]*?)\/\/ END P1_ARCHIVE_CORE/)[1];
const rescue=source.match(/\/\/ BEGIN P1_DRAFT_RESCUE_EXPORT:[^\n]*\n([\s\S]*?)\/\/ END P1_DRAFT_RESCUE_EXPORT/)[1];
const fixture='<!doctype html><meta charset="utf-8"><title>P1 fixture</title><script>'+core+'\n'+rescue+'</script>';
(async()=>{
 const server=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(fixture);});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/';
 let browser;try{
 browser=await chromium.launch({headless:true});
 const ctx=await browser.newContext({viewport:{width:393,height:851}});
 await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const page=await ctx.newPage();await page.goto(url);
 const results=await page.evaluate(async()=>{
   const ok=(v,msg)=>{if(!v)throw Error(msg);},out=[];
   const prefix='moit_v567_scoped_draft_v1_';
   const rows=Array.from({length:866},(_,i)=>({source:'device',key:prefix+'dir|2026-12-13|legacy-'+i.toString(16),raw:JSON.stringify({i,note:'x'.repeat(5700)})}));
   const start=performance.now(),a=await MoitP1Archive.stage(rows),b=await MoitP1Archive.stage(rows),all=await MoitP1Archive.all();
   ok(a.verified===866&&b.verified===866&&all.length===866&&rows.every(r=>all.some(x=>x.raw===r.raw)),'866 exact');out.push(['B01',866,Math.round(performance.now()-start)]);
   await MoitP1Archive.stage([{source:'event',key:null,raw:rows[0].raw}]);ok((await MoitP1Archive.all()).length===866,'cross-source exact dedup');out.push(['B02','dedup']);
   const p=await MoitP1Archive.page(0,25),q=await MoitP1Archive.page(p.at(-1).id,25);ok(p.length===25&&q.length===25&&!p.some(x=>q.some(y=>x.id===y.id)),'page');out.push(['B03','pagination']);
   const k1=prefix+'dir|2026-12-13|legacy-aa11',k2=prefix+'dir|2026-12-13|legacy-bb22',writer=prefix+'dir|2026-12-13|writer';
   localStorage.setItem(k1,'raw-A');localStorage.setItem(k2,'raw-B');localStorage.setItem(writer,'writer-data');
   const selected=[{source:'device',key:k1,raw:'raw-A'},{source:'device',key:k2,raw:'raw-B'},{source:'device',key:writer,raw:'writer-data'}];
   let denied=false;try{await MoitP1Archive.releaseLegacy(selected,localStorage)}catch(e){denied=e.code==='CONFIRM_REQUIRED';}ok(denied,'confirmation');
   const r=await MoitP1Archive.releaseLegacy(selected,localStorage,{confirmed:true,progress:()=>localStorage.setItem(k2,'new-B')});
   ok(r.reclaimed===1&&r.changed===1&&localStorage.getItem(k1)===null&&localStorage.getItem(k2)==='new-B'&&localStorage.getItem(writer)==='writer-data','release');out.push(['B04',r]);
   const old={format:'moit-v567-scoped-recovery-v1',records:[{key:k1,raw:'invalid raw'},{key:null,raw:'pending',pending:true}]};
   const normalized=MoitP1Archive.importRecords(old);await MoitP1Archive.stage(normalized);await MoitP1Archive.stage(normalized);
   const imported=(await MoitP1Archive.all()).find(x=>x.raw==='invalid raw');ok(imported&&!MoitP1Archive.deviceRecord(imported),'import quarantine');out.push(['B05','old backup and raw']);
   let quota='',n=0;try{for(;n<200;n++)localStorage.setItem('fixture-fill-'+n,'x'.repeat(65536));}catch(e){quota=e.name;}
   ok(quota==='QuotaExceededError','actual quota');
   const live={directorate:'التواهي',visitDate:'2026-12-13',prices:{f1:'777'},gasRows:[],logRows:[],seizRows:[]};
   const rescue=collectP1DraftRescue({collect:()=>live,getLocal:()=>localStorage,getSession:()=>sessionStorage,pending:['unconfirmed']});
   ok(rescue.records.some(x=>x.source==='live'&&x.raw.includes('777')),'live at quota');await MoitP1Archive.stage([{source:'device',key:null,raw:JSON.stringify(live)}]);out.push(['B06',quota,n]);
   for(let i=0;i<n;i++)localStorage.removeItem('fixture-fill-'+i);
   const k=prefix+'dir|2026-12-13|legacy-ff33';localStorage.setItem(k,'retain');
   const orig=IDBDatabase.prototype.transaction;IDBDatabase.prototype.transaction=function(){throw new DOMException('fixture failure','QuotaExceededError');};
   try{let failed=false;try{await MoitP1Archive.releaseLegacy([{source:'device',key:k,raw:'retain'}],localStorage,{confirmed:true})}catch(e){failed=true;}ok(failed&&localStorage.getItem(k)==='retain','failed stage keeps source');out.push(['B07','source kept']);}finally{IDBDatabase.prototype.transaction=orig;}
   return out;
 });
 results.forEach(r=>console.log('PASS P1',JSON.stringify(r)));
 const p2=await ctx.newPage();await p2.goto(url);
 await Promise.all([page,p2].map(p=>p.evaluate(()=>MoitP1Archive.stage([{source:'event',key:null,raw:'concurrent-unique'}]))));
 const unique=await page.evaluate(async()=> (await MoitP1Archive.all()).filter(x=>x.raw==='concurrent-unique').length);assert.equal(unique,1);console.log('PASS P1 B08 concurrent two documents, exact dedup');
 await browser.close();browser=null;
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
