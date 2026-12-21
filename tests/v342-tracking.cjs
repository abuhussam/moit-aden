'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync('ops.html','utf8'),source=html.split('/* V342_TRACKING_CORE_BEGIN */')[1].split('/* V342_TRACKING_CORE_END */')[0];
const T=vm.runInNewContext(source+'\nV342Tracking');
const r=(date,stamp,dir='المعلا',rev=1)=>({_source:'cloud',directorate:dir,visitDate:date,timestamp:stamp,revision:rev});
assert.equal(T.parse('2025-01-01T09:00:00Z').ms,T.parse('2025-01-01T12:00:00+03:00').ms);
assert.equal(T.parse('2025-02-30T00:00:00Z').ms,null);
assert.equal(T.parse('2025-01-01 12:00:00').state,'unverified');
assert.equal(T.parse('').state,'missing');
assert.equal(T.stamp({timestamp:'2025-01-01T00:00:00Z',sentAt:'2025-01-01T01:00:00Z'}).ms,null);
assert.match(T.label(r('2025-12-31','2025-12-31T22:10:05Z')),/2026-01-01.*اليوم التالي/);
assert.equal(T.dirs.length,8);
const idx=T.index([r('2025-01-01','2025-01-01T00:00:00Z','صيرة',1),r('2025-01-01','2025-01-01T01:00:00Z','صيرة (كريتر)',2),r('2025-01-01','','المعلا')]);
assert.equal(idx.size,2);
assert.equal(T.cell(idx,T.dirs[0],'2025-01-01',{complete:true},true).r.revision,2);
assert.equal(T.cell(idx,'المعلا','2025-01-01',{},true).state,'untimed');
assert.equal(T.cell(idx,'التواهي','2025-01-01',{truncated:true},true).state,'unknown');
assert.equal(T.cell(idx,'التواهي','2025-01-01',{complete:true},false).state,'unknown');
assert.equal(T.cell(idx,'التواهي','2025-01-01',{complete:true},true).state,'missing');
assert.equal(T.covered({complete:true,cutoff:'2025-01-02'},'2025-01-01',true),false);
assert.equal(T.compare({ms:null},{ms:1},'desc'),1);
assert.equal(T.compare({ms:1},{ms:1},'asc'),0);
const dates=T.dates('2025-01-01','2025-01-03'),rows=T.index([r(dates[0],'2025-01-01T09:00:00Z'),r(dates[1],'2025-01-02T22:00:00Z')]);
const cells=dates.map(d=>T.cell(rows,'المعلا',d,{complete:true},true));
const s=T.summary(cells,'2025-01-03',{complete:true},true,{minutes:720,days:[0,1,2,3,4,5,6]});
assert.equal(s.n,2);assert.equal(s.avg,18.5*3600000);assert.equal(s.median,s.avg);assert.equal(s.den,2);assert.equal(s.on,1);assert.equal(s.late,1);assert.equal(s.excluded,1);
assert.equal(T.summary(cells,'2025-01-01',{complete:true},true,{minutes:720,days:[0,1,2,3,4,5,6]}).den,0);
assert.equal(T.summary(cells,'2025-01-04',{complete:true},true,null).den,0);
assert.equal(T.dates('2025-02-30','2025-03-01').length,0);
for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(!/\bsrc\s*=/.test(m[1])&&!/type=["']application\//.test(m[1]))new vm.Script(m[2]);}
if(process.env.V342_BASE_HTML){const base=fs.readFileSync(process.env.V342_BASE_HTML,'utf8'),tabs=x=>[...x.matchAll(/<button data-tab="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(tabs(html),tabs(base));}
console.log('V342 pure contracts and inline syntax PASS; browser acceptance separate');

assert.equal(T.covered({days:'7',complete:true},'2025-01-01',true),false);
assert.equal(T.covered({days:'7',complete:true,cutoff:'2025-01-01'},'2025-01-01',true),true);
assert.equal(T.classify(cells[0],'2025-01-03',{complete:true},true,{minutes:720,days:[0,1,2,3,4,5,6]}),'on');
assert.equal(T.classify(cells[1],'2025-01-03',{complete:true},true,{minutes:720,days:[0,1,2,3,4,5,6]}),'late');
assert.equal(T.classify(cells[1],'2025-01-03',{complete:true},true,null),'received');
assert.equal(T.classify(cells[1],'2025-01-02',{complete:true},true,{minutes:720,days:[0,1,2,3,4,5,6]}),'received');
assert.equal(T.duration(33546000),'9 ساعة 19 دقيقة 6 ثانية');

assert.equal(T.stamp({_source:'local',timestamp:'2025-01-01T10:00:00Z'}).ms,null);

const actualScope={days:'30',scope:'all',totalReportsInSheet:200,returnedReports:80,truncated:true,cutoff:'2025-01-01'};
assert.equal(T.covered(actualScope,'2025-01-02',true),true);
assert.equal(T.covered(actualScope,'2024-12-31',true),false);
assert.equal(T.covered({...actualScope,scope:'المعلا'},'2025-01-02',true),false);
assert.equal(T.covered({...actualScope,returnedReports:200},'2025-01-02',true),false);
assert.equal(T.covered({...actualScope,days:'all'},'2025-01-02',true),false);
assert.equal(T.covered({...actualScope,days:'all',cutoff:'',returnedReports:200,truncated:false},'2025-01-02',true),true);
