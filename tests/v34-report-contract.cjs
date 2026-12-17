'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{performance}=require('node:perf_hooks');
const {v34Reconcile:R,v34Coverage:C,v34Freeze:F}=require('../tools/v34-report-contract.cjs');
const row=(declared,rawTotal,missing=0,unprovenZeros=0)=>({date:'2026-12-17',dir:'المعلا',declared,rawTotal,missing,unprovenZeros,amounts:{matched:rawTotal,unresolved:null,nonAgent:null}});
const a=R([row(47700,51400)]);assert.equal(a.period.declaredDelta,-3700);assert.equal(a.period.classificationStatus,'MATCH');assert.equal(a.period.declaredStatus,'DIFFERENCE');
const b=R([row(200,100),row(100,200)]);assert.equal(b.period.declaredDelta,0);assert.equal(b.period.absoluteDelta,200);assert.equal(b.period.differentReports,2);assert.equal(b.period.declaredStatus,'DIFFERENCE');
assert.equal(R([row(null,0)]).period.declaredStatus,'UNKNOWN');assert.equal(R([row(0,null)]).period.declaredStatus,'UNKNOWN');assert.equal(R([row(0,0,1)]).period.declaredStatus,'UNKNOWN');assert.equal(R([row(0,0)]).period.declaredStatus,'MATCH');
const meta={days:'30',cutoff:'2026-11-18',truncated:false,asOf:'2026-12-16T21:05:00Z'},today='2026-12-17';
assert(C(meta,{f:'2026-11-18',t:today},today,true).complete);
assert(C({...meta,asOf:'2026-12-17T00:05:00+03:00'},{f:'2026-11-18',t:today},today,true).complete,'Aden offset equivalent to UTC');
assert(!C({...meta,asOf:'2026-12-16T23:59:59+03:00'},{f:'2026-11-18',t:today},today,true).complete,'before Aden midnight');
assert(!C({...meta,asOf:'2026-12-17T00:05:00'},{f:'2026-11-18',t:today},today,true).complete,'reject ambiguous timezone');assert(!C(meta,{f:'2026-11-17',t:today},today,true).complete);assert(!C(meta,{f:'',t:today},today,true).complete);
assert(!C({...meta,truncated:true},{f:'2026-11-18',t:today},today,true).complete);assert(!C({...meta,asOf:null},{f:'2026-11-18',t:today},today,true).complete);assert(!C(meta,{f:'2026-11-18',t:today},today,false).complete);
assert(C({...meta,days:'all'},{f:'',t:today},today,true).complete);assert(!C(meta,{f:'2026-12-18',t:today},today,true).complete);assert(!C(meta,{f:'2026-11-31',t:today},today,true).complete);
const data={rows:[{qty:250}]},snap=F(data);data.rows[0].qty=0;assert.equal(snap.rows[0].qty,250);assert(Object.isFrozen(snap.rows[0]));
const metrics=[];for(const size of [94,1000]){const data=Array.from({length:size},(_,i)=>row(i+1,i+1));for(let i=0;i<5;i++)R(data);const times=[];for(let i=0;i<30;i++){const t=performance.now();const result=R(data);assert.equal(result.reports.length,size);times.push(performance.now()-t);}times.sort((a,b)=>a-b);metrics.push({size,p50:times[14],p95:times[28],max:times[29]});}
fs.mkdirSync('v34-evidence',{recursive:true});fs.writeFileSync('v34-evidence/contracts.json',JSON.stringify({sha:process.env.GITHUB_SHA,metrics,scope:'pure reconciliation only; no baseline, browser or field performance claim'},null,2));console.log('V34 contract assertions passed',JSON.stringify(metrics));
