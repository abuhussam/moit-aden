'use strict';
function acceptance(helper,client){
 let checks=0;const ok=(x,m)=>{if(!x)throw Error('FAIL '+m);checks++};
 const sch=new Function('DIRS','dict_',helper+'\nreturn {ai5494PendingBudget_,ai5494FairHead_};')(['المعلا','دار سعد','المنصورة'],x=>x&&typeof x==='object'&&!Array.isArray(x));
 const t=1796120000000,lim={rpm:3,rpd:10,tpm:100000,dirRpm:2};
 const pending={strict:true,dir:'المعلا',estimatedTokens:60000},reserved={strict:true,dir:'دار سعد',reserved:true,estimatedTokens:20000},minute=[[t,20000,'دار سعد','confirmed']];
 let b=sch.ai5494PendingBudget_([pending,reserved],minute,lim,t,8);
 ok(!b.blocked&&b.pending===1&&b.minute.length===2&&minute.length===1,'pending counted once; confirmed not double charged');
 const q={a:{dir:'المعلا',since:t,until:t+45000,tokens:30000},b:{dir:'المنصورة',since:t,until:t+45000,tokens:15000}};
 ok(sch.ai5494FairHead_(q,[pending,reserved],t+1,b.minute,lim,{})==='b','pending TPM respected');
 ok(sch.ai5494PendingBudget_([pending],minute,{...lim,rpm:2},t,8).blocked,'pending RPM blocks');
 ok(sch.ai5494PendingBudget_([pending],minute,lim,t,9).blocked,'pending RPD blocks');
 ok(sch.ai5494PendingBudget_([{strict:true,dir:'المعلا'}],minute,lim,t,1).blocked,'unknown lease fails closed');
 ok(sch.ai5494PendingBudget_([reserved],minute,lim,t,1).minute.length===1,'reserved not counted twice');
 const box={};new Function('globalThis',client)(box);const E=box.MoitVerified5494,cache=E.createLocalExtractionCache(10000);
 const hash='a'.repeat(64),scope={dir:'المعلا',date:'2026-12-03',session:'fixture-session'},row=(...a)=>a.map((s,i)=>({s:String(s),x:400-i*100}));
 const p={fromPdf:true,fileHash:hash,pageNum:1,textRows:[row('مديرية: المعلا'),row('التاريخ: 2026-12-03'),row('الصنف','العبوة','السعر السابق','السعر الحالي'),row('زيت ماليزي','20 لتر','33000','35000')]};
 const cat=[{id:'o11',name:'زيت ماليزي',unit:'20 لتر'}],key=cache.key(hash,1,scope,'catalog-1');
 ok(cache.get(key)===null,'cold cache');ok(cache.put(key,p),'cache raw geometry');
 const copied=cache.get(key);copied.textRows[3][3].s='999';ok(cache.get(key).textRows[3][3].s==='35000','copy not mutation');
 for(const k of [cache.key('b'.repeat(64),1,scope,'catalog-1'),cache.key(hash,2,scope,'catalog-1'),cache.key(hash,1,{...scope,dir:'دار سعد'},'catalog-1'),cache.key(hash,1,{...scope,date:'2026-12-04'},'catalog-1'),cache.key(hash,1,{...scope,session:'renewed'},'catalog-1'),cache.key(hash,1,scope,'catalog-2')])ok(cache.get(k)===null,'cache identity invalidation');
 ok(!cache.put(key,{...p,textRows:[]}),'failed extraction not cached');
 ok(!cache.put('oversize',{...p,textRows:[row('x'.repeat(20000))]}),'capacity bound');
 ok(cache.stats().estimatedBytes<=cache.stats().limit,'bounded memory');
 cache.clear();ok(cache.get(key)===null&&cache.stats().entries===0,'scope/close purge');
 const r=E.extractPage(p,cat,scope),x=r.candidates[0];
 ok(E.verifyCandidates(p,cat,scope,[{...x,source:{...x.source,x:x.source.x+1}}]).rows[0].state==='C','source coordinate altered');
 let p2={...p,pageNum:2,textRows:p.textRows.map((r,i)=>i===3?row('زيت ماليزي','20 لتر','33000','35500'):r)};
 let out=E.analyzeDocument([p,p2],cat,scope);
 ok(out.pages.every(p=>p.candidates.every(c=>c.verificationState==='C'))&&out.pages[1].issues.some(i=>i.code==='CONFLICTING_DOCUMENT_FIELD'),'cross-page price conflict');
 out=E.analyzeDocument([p,{...p,pageNum:2}],cat,scope);
 ok(out.pages.every(p=>p.candidates.every(c=>c.verificationState==='C'))&&out.pages[1].issues.some(i=>i.code==='REPEATED_DOCUMENT_FIELD'),'repeated field not overwritten');
 return {checks,realProviderCalls:0,scope:'pending leases, memory cache, cross-page source verification; no field certification'};
}
module.exports={acceptance};
if(require.main===module){const fs=require('node:fs');console.log(JSON.stringify(acceptance(fs.readFileSync('tools/v5494/phase2-scheduler.gs.txt','utf8'),fs.readFileSync('ai-client-v54.7.js','utf8'))));}
