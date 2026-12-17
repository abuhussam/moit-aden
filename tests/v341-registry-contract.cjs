'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{performance}=require('node:perf_hooks');
const A=require(path.resolve(process.env.MOIT_DIST||'hosting-dist','analytics-v54.js'));
const D='المعلا',row=(i,extra={})=>({agentId:'FIX-'+i,directorate:D,name:'وكيل اصطناعي '+i,type:'agent',status:'ACTIVE',revision:1,addr:'',phone:'',...extra});
const env=rows=>({status:'success',enabled:true,centralWriteContract:'gas-agent-v2',rows});
const assess=(rows,meta={})=>A.v341Assess({...env(rows),...meta},true);
const cases=[];
function test(id,fn){fn();cases.push({id,status:'PASS'});}
test('A03-before-after',()=>{const rows=[row(1),row(2,{name:'غير مسمى'})];assert(!A.gasRegistryV24Snapshot(env(rows)).ready);const a=assess(rows);assert.equal(a.state,'PARTIAL');assert.equal(a.acceptedRows.length,1);assert.equal(a.quarantined.length,1);assert.equal(a.reasonCounts.NAME_POLICY_MISMATCH,1);assert(!a.officialReady);});
test('A05-envelope',()=>{const a=assess([row(1)],{centralWriteContract:'agent-choices-v3-business'});assert.equal(a.state,'UNAVAILABLE');assert.equal(a.acceptedRows.length,0);assert.equal(a.reasonCounts.INVALID_ENVELOPE,1);});
test('A06-row-reasons',()=>{const a=assess([row(1,{directorate:'مجهولة',type:'x',status:'x',revision:0})]);assert.deepEqual({...a.reasonCounts},{UNKNOWN_SCOPE:1,INVALID_TYPE:1,INVALID_STATUS:1,INVALID_REVISION:1});assert.equal(a.quarantined.length,1);});
test('A07-redaction',()=>{const r=row(42,{name:'SECRET_NAME',phone:'770123456',addr:'SECRET_ADDRESS'}),a=assess([r,row(42)]),s=JSON.stringify(A.v341Redacted(a));for(const v of [r.agentId,r.name,r.phone,r.addr])assert(!s.includes(v));assert.equal(a.quarantined.length,2);});
test('A08-policy',()=>{assert.equal(assess([row(1,{name:'الوكيل أحمد اختبار'})]).reasonCounts.INVALID_NAME,1);assert.equal(assess([row(1,{name:'غير متوفر'})]).reasonCounts.NAME_POLICY_MISMATCH,1);assert(assess([row(1,{name:'أحمد  سَالِم اختبار'})]).officialReady);});
test('A09-complete-contract',()=>{const a=assess([row(1),row(2)]);assert.equal(a.state,'COMPLETE');assert.equal(a.sourceComplete,true);assert.equal(a.completionEvidence,'ADMIN_FULL_READ_CONTRACT');assert.equal(a.acceptedRows.length,2);assert(a.officialReady);});
test('A10-partial',()=>{const a=assess([row(1),row(2,{name:'معرض الشركة'}),row(3)]);assert.equal(a.acceptedRows.length,2);assert.equal(a.quarantined.length,1);assert(!a.officialReady);});
test('A11-all-duplicate-parties',()=>{const a=assess([row(1),row(1,{status:'INVALID'}),row(2)]);assert.equal(a.reasonCounts.DUPLICATE_ID,2);assert.equal(a.acceptedRows.length,1);assert.equal(a.acceptedRows[0].agentId,'FIX-2');const b=assess([row(3,{agentId:'3'}),row(4,{agentId:3})]);assert.equal(b.reasonCounts.DUPLICATE_ID,2);assert.equal(b.acceptedRows.length,0);});
test('A12-id',()=>{const a=assess([row(1,{agentId:null}),row(2,{agentId:' bad '}),row(3,{agentId:12})]);assert.equal(a.reasonCounts.MISSING_ID,1);assert.equal(a.reasonCounts.INVALID_ID,2);assert.equal(a.acceptedRows.length,0);});
test('A13-scope',()=>{assert.equal(assess([row(1,{directorate:'مجهولة'})]).reasonCounts.UNKNOWN_SCOPE,1);assert(assess([row(1,{directorate:'كريتر'})]).officialReady);});
test('A14-type-status-revision',()=>{const a=assess([row(1,{type:'bad'}),row(2,{status:'bad'}),row(3,{revision:'1'})]);assert.equal(a.quarantined.length,3);assert.equal(a.reasonCounts.INVALID_TYPE,1);assert.equal(a.reasonCounts.INVALID_STATUS,1);assert.equal(a.reasonCounts.INVALID_REVISION,1);});
test('A15-showroom',()=>{assert(assess([row(1,{name:'معرض الشركة',type:'showroom'})]).officialReady);assert(!assess([row(1,{name:'معرض الشركة',type:'agent'})]).officialReady);});
test('A16-no-name-merge',()=>{const rows=[row(1),row(2,{name:row(1).name}),row(3,{name:row(1).name,directorate:'التواهي'})],s=A.gasRegistryV24Snapshot(env(rows));assert.equal(s.resolve(D,{agent:rows[0].name}).agent,null);assert.equal(s.resolve('التواهي',{agent:rows[0].name}).agent.agentId,'FIX-3');assert.equal(s.resolve(D,{agentId:'FIX-3',agent:rows[0].name}).agent,null);});
test('A17-optional-fields',()=>{const a=assess([row(1,{addr:null,phone:undefined})]);assert(a.officialReady);assert.equal(a.acceptedRows[0].addr,null);assert.equal(a.acceptedRows[0].phone,undefined);});
test('A18-quantities',()=>{const s=A.gasRegistryV24Snapshot(null),d=A.gasRegistryV24Analytics([{directorate:D,visitDate:'2026-12-17',reportId:'FIX-REP',gasTotal:10,gasRows:[{agentId:'BAD',agent:'اسم تجريبي',qty:10},{agent:'وكيل ناقص',qty:null}]}],s);assert.equal(d.totCyl,10);assert.equal(d.reconciliation.period.rawTotal,10);assert.equal(d.reconciliation.period.amounts.unresolved,10);assert.equal(d.reconciliation.period.missing,1);});
test('A19-counts',()=>{const a=A.v341Redacted(assess([row(1),row(2,{name:'غير مسمى'})]));assert.deepEqual([a.receivedRows,a.acceptedRows,a.quarantinedRows,a.officialReady],[2,1,1,false]);});
test('A21-completeness',()=>{const e=env([row(1)]);assert(!A.v341Assess(e,false).officialReady);assert(!assess(e.rows,{complete:false}).officialReady);assert(!assess(e.rows,{scope:'directorate'}).officialReady);assert(!assess(e.rows,{totalRows:2}).officialReady);assert(!assess(e.rows,{nextPageToken:'next'}).officialReady);assert.equal(assess(e.rows,{complete:true,totalRows:1}).completionEvidence,'EXPLICIT_COUNT');});
// The field case is a synthetic reconstruction of row 218, not a copy of the live registry.
test('V342-440-row-field-reproduction',()=>{
 const rows=Array.from({length:440},(_,i)=>row(i+1));
 rows[217]=row(218,{directorate:'الشيخ عثمان',name:'الشيخ عثمان',type:'showroom'});
 const before=JSON.stringify(rows),a=assess(rows),s=A.gasRegistryV24Snapshot(env(rows));
 assert(a.officialReady);assert.equal(a.state,'COMPLETE');assert.equal(a.acceptedRows.length,440);assert.equal(a.quarantined.length,0);assert(s.ready);assert.equal(s.count,440);
 assert.equal(s.resolve('الشيخ عثمان',{agent:'الشيخ عثمان',status:'معرض الشركة'}).agent.agentId,'FIX-218');
 assert.equal(s.resolve('الشيخ عثمان',{agentId:'FIX-218',agent:'الشيخ عثمان',agentType:'showroom'}).agent.agentId,'FIX-218');
 assert.equal(JSON.stringify(rows),before);
});
test('V342-all-districts-typed-only',()=>{
 const dirs=A.gasRegistryV24Snapshot(null).dirs;
 for(const [i,dir] of dirs.entries()){
  const r=row(i+1,{directorate:dir,name:dir,type:'showroom'});
  assert(assess([r]).officialReady,dir);
  assert(!assess([{...r,type:'agent'}]).officialReady,dir);
  const s=A.gasRegistryV24Snapshot(env([r]));
  assert(s.ready);assert.equal(s.resolve(dir,{agent:dir,status:'معرض الشركة'}).agent.agentId,r.agentId);
  assert.equal(s.resolve(dir,{agent:dir,status:'صرف طبيعي'}).agent,null);
  assert.equal(s.resolve(dir,{agentId:r.agentId,agent:dir,agentType:'agent'}).agent,null);
  const other=dirs[(i+1)%dirs.length];
  assert(!assess([{...r,directorate:other}]).officialReady);
  assert.equal(s.resolve(other,{agentId:r.agentId,agent:dir,agentType:'showroom'}).agent,null);
  assert.equal(s.resolve(dir,{agentId:r.agentId,agent:other,agentType:'showroom'}).agent,null);
 }
 for(const name of ['صيرة','كريتر','صيرة(كريتر)']){
  const r=row(1,{directorate:'صيرة (كريتر)',name,type:'showroom'});assert(assess([r]).officialReady);assert(!assess([{...r,type:'agent'}]).officialReady);
 }
});
test('V342-no-relaxation-or-unsafe-label',()=>{
 for(const name of ['غير مسمى','غير متوفر','مجهول','وكيل','=الشيخ عثمان','الشيخ\tعثمان','الشيخ عثمان\u0000']){
  const r=row(1,{directorate:'الشيخ عثمان',name,type:'showroom'});
  assert(!assess([r]).officialReady,name);assert(!A.gasRegistryV24Snapshot(env([r])).ready||!assess([r]).officialReady);
 }
 const r=row(1,{directorate:'الشيخ عثمان',name:'الشيخ عثمان',type:'showroom'});
 const a=assess([r,r]);assert.equal(a.reasonCounts.DUPLICATE_ID,2);assert(!a.officialReady);
 const s=A.gasRegistryV24Snapshot(env([r,{...r,agentId:'SECOND'}]));
 assert(s.ready);assert.equal(s.resolve(r.directorate,{agent:r.name,status:'معرض الشركة'}).kind,'IDENTITY_CONFLICT');
 assert.equal(s.resolve(r.directorate,{agentId:r.agentId,agent:r.name,agentType:'showroom'}).agent.agentId,r.agentId);
});
test('V342-historical-quantity-conservation',()=>{
 const dir='الشيخ عثمان',name=dir,r=row(218,{directorate:dir,name,type:'showroom'});
 const other=row(219,{directorate:dir,name:'وكيل تجريبي'});
 const reports=[{directorate:dir,visitDate:'2026-12-17',reportId:'V342-FIXTURE',gasTotal:350,gasRows:[
 {agent:name,qty:200,status:'معرض الشركة'},
 {agentId:r.agentId,agent:name,agentType:'showroom',qty:100,status:'معرض الشركة'},
 {agent:name,qty:30,status:'صرف طبيعي'},
 {agentId:other.agentId,agent:other.name,qty:20,status:'صرف طبيعي'}
 ]}];
 const before=JSON.stringify(reports),d=A.gasRegistryV24Analytics(reports,A.gasRegistryV24Snapshot(env([r,other])));
 assert.equal(d.totCyl,350);assert.equal(d.reconciliation.period.rawTotal,350);assert.equal(d.reconciliation.period.amounts.matched,320);assert.equal(d.reconciliation.period.amounts.unresolved,30);
 assert.equal(d.agentLedger.find(a=>a.agentId===r.agentId).totalCyl,300);
 assert.equal(d.agentLedger.find(a=>a.agentId===other.agentId).totalCyl,20);assert.equal(JSON.stringify(reports),before);
});
const metrics=[];
function bench(label,fn){for(let i=0;i<5;i++)fn();const ts=[];for(let i=0;i<30;i++){const t=performance.now();fn();ts.push(performance.now()-t);}ts.sort((a,b)=>a-b);return {label,samples:30,p50:ts[14],p95:ts[28],max:ts[29]};}
for(const [n,nReports,rowsPer] of [[433,94,30],[1500,1000,50]]){
 const rows=Array.from({length:n},(_,i)=>row(i+1)),e=env(rows),bad=env([...rows,row(n+1,{name:'غير مسمى'})]);
 const snapshot=A.gasRegistryV24Snapshot(e);
 const reports=Array.from({length:nReports},(_,i)=>({directorate:D,visitDate:'2026-12-17',reportId:'SYNTH-'+i,gasTotal:rowsPer,gasRows:Array.from({length:rowsPer},(_,j)=>({agentId:rows[(i*rowsPer+j)%n].agentId,agent:rows[(i*rowsPer+j)%n].name,qty:1,status:'صرف طبيعي'}))}));
 metrics.push({identities:n,reports:nReports,events:nReports*rowsPer,baseline:bench('V34 snapshot',()=>assert(A.gasRegistryV24Snapshot(e).ready)),assessment:bench('V341 full assessment',()=>assert(A.v341Assess(e,true).officialReady)),partial:bench('V341 isolated bad row',()=>assert.equal(A.v341Assess(bad,true).acceptedRows.length,n)),analysis:bench('existing V34 analytics on validated snapshot',()=>assert.equal(A.gasRegistryV24Analytics(reports,snapshot).totCyl,nReports*rowsPer))});
}
fs.mkdirSync('v341-evidence',{recursive:true});fs.writeFileSync('v341-evidence/registry-contract.json',JSON.stringify({sha:process.env.GITHUB_SHA,scope:'synthetic exact hosting module; not live data',cases,metrics},null,2));console.log('V341 registry contract PASS',cases.length,JSON.stringify(metrics));
