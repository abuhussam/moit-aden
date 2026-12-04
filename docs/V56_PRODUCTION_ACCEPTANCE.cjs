'use strict';
// v56 offline field-level acceptance, based on independently reviewed source coordinates.
// This scorer validates submitted evidence, not the authenticity of the human review.
const targets={price:99.5,qty:99.5,catalog:99.5,arabic:99,phone:100};
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/i.test(x);
const id=x=>typeof x==='string'&&x.length>0;
const groups=(kind,k)=>k==='phone'?'phone':(kind==='prices'&&k==='price'||['usdBuy','usdSell','sarBuy','sarSell'].includes(k)||k.startsWith('price:')||k.startsWith('fx:'))?'price':(['gas','report'].includes(kind)&&['qty','declaredTotal'].includes(k))?'qty':kind==='prices'&&['itemId','brand','weight','size','unit'].includes(k)?'catalog':['agent','loc','notes','sourceName','firm','type','proc','station','directorate','status','item'].includes(k)?'arabic':'other';
function rowMap(a,pages){
 if(!Array.isArray(a))return null;
 const m=new Map();for(const row of a){
  if(!row||!pages.includes(row.pageId)||!id(row.rowId)||!row.fields||Array.isArray(row.fields)||typeof row.fields!=='object'||!Object.keys(row.fields).length||Object.entries(row.fields).some(([k,v])=>!id(k)||!(v===null||typeof v==='string'||typeof v==='number'&&Number.isFinite(v))))return null;
  const key=JSON.stringify([row.pageId,row.rowId]);if(m.has(key))return null;m.set(key,row.fields);
 }return m;
}
function evaluate(e){
 const failures=[],fail=(code,id)=>failures.push({code,id}),seen=new Set(),ids=new Set(),receipts=new Set(),counts={gas:0,prices:0,report:0};let n=0,images=0,pdfs=0;
 const fresh=()=>({rows:0,matched:0,extraRows:0,extraFields:0,pages:0,completed:0,classified:0,fields:{},times:[],failed:0}),metrics={baseline:fresh(),candidate:fresh()};
 if(!e||!['reviewedGroundTruth','completeCorpus','allAttemptsRecorded','freeOnlyVerified','pairedConditionsVerified'].every(k=>e[k]===true))fail('UNVERIFIED_EVIDENCE');
 if(!hash(e?.baselineBuild)||!hash(e?.candidateBuild)||e.baselineBuild===e.candidateBuild)fail('BUILD_IDENTITY');
 for(const d of Array.isArray(e?.documents)?e.documents:[]){
  if(!id(d?.id)||ids.has(d.id)||!hash(d.sha256)||seen.has(d.sha256.toLowerCase())||!Object.hasOwn(counts,d.kind)||!['image','pdf'].includes(d.format)||!Array.isArray(d.pageIds)||!d.pageIds.length||!d.pageIds.every(id)||new Set(d.pageIds).size!==d.pageIds.length){fail('DOCUMENT_IDENTITY',d?.id);continue;}
  seen.add(d.sha256.toLowerCase());ids.add(d.id);const expected=rowMap(d.expected,d.pageIds);if(!expected||!expected.size){fail('GROUND_TRUTH_MISSING',d.id);continue;}
  n++;counts[d.kind]++;if(d.format==='image'&&d.kind!=='report')images++;if(d.format==='pdf'&&d.pageIds.length>1)pdfs++;
  for(const role of ['baseline','candidate']){
   const s=metrics[role],a=d[role];s.rows+=expected.size;s.pages+=d.pageIds.length;
   const valid=!!a&&a.sourceHash===d.sha256&&a.buildHash===e[role+'Build']&&a.measurementSource==='live-provider'&&a.freeOnly===true&&id(a.model)&&id(a.provider)&&hash(a.receiptHash)&&!receipts.has(a.receiptHash.toLowerCase());
   if(!valid)fail('UNVERIFIED_ARM',d.id+':'+role);else receipts.add(a.receiptHash.toLowerCase());
   const states=valid&&a.pageStates&&typeof a.pageStates==='object'&&!Array.isArray(a.pageStates)?a.pageStates:{};
   if(Object.keys(states).some(p=>!d.pageIds.includes(p)))fail('FOREIGN_PAGE',d.id+':'+role);
   const complete=d.pageIds.filter(p=>states[p]==='complete');s.completed+=complete.length;s.classified+=d.pageIds.filter(p=>['complete','failed','unknown','pending','cancelled'].includes(states[p])).length;
   const parsed=valid?rowMap(a.rows,d.pageIds):null;if(!parsed)fail('INVALID_ROWS',d.id+':'+role);
   const actual=new Map([...(parsed||[])].filter(([k])=>complete.includes(JSON.parse(k)[0])));
   if(parsed&&parsed.size!==actual.size)fail('ROW_ON_INCOMPLETE_PAGE',d.id+':'+role);
   if(!valid||!parsed||complete.length!==d.pageIds.length)s.failed++;
   for(const [k,f] of expected){const got=actual.get(k);if(got)s.matched++;
    for(const [key,value] of Object.entries(f)){const g=groups(d.kind,key),m=s.fields[g]||(s.fields[g]={expected:0,correct:0});m.expected++;if(got&&Object.hasOwn(got,key)&&got[key]===value)m.correct++;}
    if(got)s.extraFields+=Object.keys(got).filter(k=>!Object.hasOwn(f,k)).length;}
   for(const [k,f] of actual)if(!expected.has(k)){s.extraRows++;s.extraFields+=Object.keys(f).length;}
   if(valid&&typeof a.wallMs==='number'&&Number.isFinite(a.wallMs)&&a.wallMs>0)s.times.push(a.wallMs);else fail('MISSING_TIMING',d.id+':'+role);
  }
 }
 const pct=(a,b)=>b?100*a/b:null,quantile=(a,p,min)=>a.length>=min?[...a].sort((x,y)=>x-y)[Math.ceil(a.length*p)-1]:null;
 for(const s of Object.values(metrics)){s.recall=pct(s.matched,s.rows);s.precision=pct(s.matched,s.matched+s.extraRows);s.coverage=pct(s.completed,s.pages);s.failureClassification=pct(s.classified,s.pages);s.p50=quantile(s.times,.5,20);s.p95=quantile(s.times,.95,100);s.timed=s.times.length;delete s.times;for(const f of Object.values(s.fields))f.exactPercent=pct(f.correct,f.expected);}
 const c=metrics.candidate,b=metrics.baseline,reduction=b.p50!==null&&c.p50!==null?100*(b.p50-c.p50)/b.p50:null;
 for(const [g,min] of Object.entries(targets))if(c.fields[g]?.exactPercent==null||c.fields[g].exactPercent<min)fail('FIELD_TARGET',g);
 if(c.fields.other&&c.fields.other.exactPercent<99.5)fail('FIELD_TARGET','other');
 if(c.recall==null||c.recall<99.5||c.precision==null||c.precision<99.5)fail('ROW_TARGET');
 if(c.extraRows||c.extraFields)fail('UNEXPECTED_DATA');
 if(c.coverage!==100||c.failureClassification!==100)fail('PAGE_TARGET');
 if(n<200||images<20||pdfs<5||Object.values(counts).some(v=>v===0))fail('INSUFFICIENT_CORPUS');
 if(b.timed!==n||c.timed!==n||reduction===null||reduction<50)fail('SPEED_TARGET');
 return {status:failures.length?'HOLD':'PASS_EVIDENCE_ONLY',documentCount:n,byKind:counts,qualificationSample:{images,pdfs},metrics,p50ReductionPercent:reduction,failures,providerCalls:0,readOnly:true};
}
function selfTest(){
 const checks=[],ok=(v,l)=>{if(!v)throw Error(l);checks.push(l)},H=i=>i.toString(16).padStart(64,'0');
 const e={reviewedGroundTruth:true,completeCorpus:true,allAttemptsRecorded:true,freeOnlyVerified:true,pairedConditionsVerified:true,baselineBuild:H(1),candidateBuild:H(2),documents:Array.from({length:200},(_,i)=>{
  const kind=['gas','prices','report'][i%3],pageIds=i<6?['1','2']:['1'],fields=kind==='gas'?{qty:0,agent:'أ',phone:null}:kind==='prices'?{price:42,itemId:'o1',weight:20,unit:'لتر',sourceName:'زيت'}:{firm:'أ'},expected=pageIds.map(p=>({pageId:p,rowId:'1',fields:{...fields}})),sha256=H(i+100);
  const arm=role=>({sourceHash:sha256,buildHash:H(role==='baseline'?1:2),receiptHash:H(1000+i*2+(role==='baseline'?0:1)),measurementSource:'live-provider',provider:'fixture',model:'fixture',freeOnly:true,wallMs:role==='baseline'?100:50,pageStates:Object.fromEntries(pageIds.map(p=>[p,'complete'])),rows:JSON.parse(JSON.stringify(expected))});
  return {id:'d'+i,sha256,kind,format:i<6?'pdf':'image',pageIds,expected,baseline:arm('baseline'),candidate:arm('candidate')};
 })};const base=evaluate(e);ok(evaluate({}).status==='HOLD','empty corpus');ok(base.status==='PASS_EVIDENCE_ONLY','synthetic positive control only');
 const test=(change,check,l)=>{const c=JSON.parse(JSON.stringify(e));change(c);ok(check(evaluate(c)),l);};
 test(v=>{v.documents[0].candidate.rows=[];v.documents[0].candidate.pageStates={'1':'failed','2':'unknown'};},r=>r.status==='HOLD'&&r.metrics.candidate.fields.qty.expected===base.metrics.candidate.fields.qty.expected&&r.metrics.candidate.fields.qty.correct===base.metrics.candidate.fields.qty.correct-2,'failed pages included');
 test(v=>{delete v.documents[0].candidate.rows[0].fields.phone;},r=>r.status==='HOLD','missing not null');
 test(v=>{v.documents[0].candidate.rows[0].fields.qty=null;},r=>r.status==='HOLD','zero not null');
 test(v=>{v.documents[1].candidate.rows[0].fields.weight=8;},r=>r.metrics.candidate.fields.catalog.correct===base.metrics.candidate.fields.catalog.correct-1,'wrong weight counted');
 test(v=>{v.documents[0].candidate.rows.push({pageId:'1',rowId:'extra',fields:{qty:1}});},r=>r.status==='HOLD'&&r.metrics.candidate.extraRows===1,'extra rows rejected');
 test(v=>{v.documents[1].sha256=v.documents[0].sha256;},r=>r.failures.some(f=>f.code==='DOCUMENT_IDENTITY'),'duplicate source rejected');
 test(v=>{v.documents[0].candidate.measurementSource='mock';},r=>r.failures.some(f=>f.code==='UNVERIFIED_ARM'),'mock not acceptance');
 test(v=>{v.documents[0].candidate.receiptHash=v.documents[0].baseline.receiptHash;},r=>r.failures.some(f=>f.code==='UNVERIFIED_ARM'),'duplicate receipt rejected');
 test(v=>{v.documents.pop();},r=>r.failures.some(f=>f.code==='INSUFFICIENT_CORPUS'),'199 docs insufficient');
 test(v=>{v.documents[2].expected[0].fields.date='2026-12-04';v.documents[2].baseline.rows[0].fields.date='2026-12-04';v.documents[2].candidate.rows[0].fields.date='2026-12-03';},r=>r.failures.some(f=>f.code==='FIELD_TARGET'&&f.id==='other'),'wrong report date blocks acceptance');
 ok(groups('report','qty')==='qty'&&groups('prices','sarBuy')==='price'&&groups('gas','declaredTotal')==='qty','financial and quantity fields classified');
 return {passed:checks.length,checks,fixtureOnly:true,providerCalls:0};
}
module.exports={evaluate,selfTest};
if(require.main===module){const p=process.argv[2];if(p==='--self-test')console.log(JSON.stringify(selfTest(),null,2));else{if(!p)throw Error('Supply reviewed evidence JSON');const r=evaluate(JSON.parse(require('node:fs').readFileSync(p,'utf8')));console.log(JSON.stringify(r,null,2));if(r.status!=='PASS_EVIDENCE_ONLY')process.exitCode=2;}}
