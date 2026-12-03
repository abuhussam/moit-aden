'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync('ops.html','utf8'),analytics=require('../analytics-v54.js');
const a=src.indexOf('    function normalizeReport('),b=src.indexOf('    let _cloudSyncSeq = 0;',a);
assert(a>=0&&b>a);
const code=src.slice(a,b);
function harness(){
 const calls=[],timers=new Map();let seq=0;
 const make=Function('MoitAnalytics','cleanDirName','cleanIsoDate','toNum','fetch','setTimeout','clearTimeout','AbortController',code+'\nlet allReports=[];return {opsCloudRead,opsNormalizeCloudReports,legacy(rows){allReports=[];rows.forEach(r=>upsertReport({...r,_source:"cloud"}));return allReports;}}');
 const api=make(analytics,x=>String(x??''),x=>String(x??''),x=>Number(x)||0,(url,o)=>new Promise(resolve=>calls.push({url,signal:o.signal,resolve})),(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;},id=>timers.delete(id),AbortController);
 return {api,calls,timers};
}
const response=data=>({ok:true,json:async()=>data});
(async()=>{
 let n=0;const ok=(v,m)=>{assert.ok(v,m);n++;console.log('PASS '+m)};
 const h=harness(),{api,calls,timers}=h;
 const rows=Array.from({length:8000},(_,i)=>({directorate:'D'+(i%8),visitDate:String(i),prices:{o1:i+1},usdSell:i%2?null:0,reportId:'r'+i,revision:1}));
 rows.push({...rows[0],revision:2,prices:{o1:333}}, {directorate:'غير محدد',visitDate:'x'}, {directorate:'',visitDate:'x'});
 const original=JSON.stringify(rows),old=api.legacy(rows),next=api.opsNormalizeCloudReports(rows);
 assert.deepEqual(next,old);ok(next.length===8000&&next[0].revision===2&&next[0].prices.o1===333,'8000 report parity; order and last-record-wins preserved');ok(JSON.stringify(rows)===original,'source unchanged');
 for(const size of [8,16,32]){
   const bg=api.opsCloudRead('background','background',15000).catch(e=>e.message);
   const foreground=api.opsCloudRead('foreground','foreground',20000);
   const start=calls.length;
   const skipped=await Promise.all(Array.from({length:size},()=>api.opsCloudRead('skip','background',15000)));
   ok(skipped.every(x=>x===null)&&calls.length===start,'foreground prevents '+size+' background dispatches');
   ok(calls.at(-2).signal.aborted,'superseded background abort');
   calls.at(-2).resolve(response({stale:true}));ok(await bg==='STALE_CLOUD_READ','late background response discarded');
   calls.at(-1).resolve(response({fresh:true}));ok((await foreground).fresh===true&&timers.size===0,'foreground success and timers released');
 }
 const oldRead=api.opsCloudRead('old','foreground',20000).catch(e=>e.message);
 const latest=api.opsCloudRead('new','foreground',20000);
 calls.at(-2).resolve(response({old:true}));ok(await oldRead==='STALE_CLOUD_READ','latest foreground wins');
 calls.at(-1).resolve(response({new:true}));ok((await latest).new===true,'latest response accepted');
 const body=api.opsCloudRead('body','background',15000).catch(e=>e.message);
 let finishBody;calls.at(-1).resolve({ok:true,json:()=>new Promise(r=>finishBody=r)});await Promise.resolve();
 ok(timers.size===1&&[...timers.values()][0].ms===15000,'deadline remains armed while JSON body pending');
 [...timers.values()][0].fn();finishBody({late:true});ok(await body==='STALE_CLOUD_READ'&&timers.size===0,'late body rejected after deadline');
 const error=api.opsCloudRead('http','foreground',20000).catch(e=>e.message);calls.at(-1).resolve({ok:false,status:503});ok(await error==='HTTP 503'&&timers.size===0,'HTTP failure cleans up');
 const retry=api.opsCloudRead('recovery','background',15000);calls.at(-1).resolve(response({recovered:true}));ok((await retry).recovered,'admission recovers after failure');
 ok((src.match(/allReports = opsNormalizeCloudReports\(data\.reports\)/g)||[]).length===2,'manual and radar share reconstruction');
 ok(src.includes("opsCloudRead(reqUrl, 'foreground', 20000)")&&src.includes("opsCloudRead(reqUrl, 'background', 15000)"),'both paths use shared transport');
 console.log('TURBOCORE_CLOUD_ASSERTIONS='+n+'; mock only; zero network writes');
})().catch(e=>{console.error(e);process.exitCode=1});
