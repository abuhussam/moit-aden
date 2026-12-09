'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const h=fs.readFileSync('ops.html','utf8'),base=h.split('// V562_ADMIN_EDITOR_START')[1].split('    async function v562Post')[0],core=h.split('// V564_FX_CORE_START')[1].split('// V564_FX_CORE_END')[0];
const {v564FxStateOK:state,v564FxDelta:delta,v564FxReadOK:read,v564FxReceiptOK:receipt,v564FxHistoryOK:history,v564FxRestoreChanges:restore,v564FxPatchOK:patch,v564FxReadback:readback,v564FxSummary:summary}=vm.runInNewContext(base+core+';({v564FxStateOK,v564FxDelta,v564FxReadOK,v564FxReceiptOK,v564FxHistoryOK,v564FxRestoreChanges,v564FxPatchOK,v564FxReadback,v564FxSummary})');
const eq=(a,b)=>assert.deepEqual(JSON.parse(JSON.stringify(a)),b),keys=['usdBuy','usdSell','sarBuy','sarSell'],dirs=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'],date='2026-12-02',contract='v56.4-admin-fx-v1';
const obs=value=>({state:'observed',value}),missing={state:'missing',value:null},invalid={state:'invalid',value:null};
const values={usdBuy:obs(1000),usdSell:obs(1100),sarBuy:missing,sarSell:invalid};
const row={directorate:dirs[0],visitDate:date,reportState:'received',revision:1,fxRecordId:'FX-000001',editable:true,values,adminFields:[]};
const snapshot={status:'success',contract,visitDate:date,unit:'YER_PER_UNIT',rows:dirs.map((d,i)=>({...row,directorate:d,fxRecordId:'FX-00000'+i}))};
assert.ok(read(snapshot,date,dirs));assert.ok(!read({...snapshot,contract:'old'},date,dirs));assert.ok(!read({...snapshot,visitDate:'2026-12-01'},date,dirs));assert.ok(!read({...snapshot,rows:[...snapshot.rows.slice(0,7),snapshot.rows[0]]},date,dirs));
assert.ok(!read({...snapshot,rows:[{...row,reportState:'conflict'},...snapshot.rows.slice(1)]},date,dirs));
assert.ok(read({...snapshot,rows:[{...row,reportState:'missing',revision:0,fxRecordId:null,values:Object.fromEntries(keys.map(k=>[k,missing]))},...snapshot.rows.slice(1)]},date,dirs));
assert.ok(!state(obs(0)));assert.ok(!state(obs(Infinity)));assert.ok(!state({state:'missing',value:0}));assert.ok(state(invalid));
eq(delta(values,{usdBuy:{value:'١٢٣٤٫٥',clear:false}}),{usdBuy:1234.5});eq(delta(values,{usdSell:{value:'1100',clear:false}}),{});eq(delta(values,{sarBuy:{value:'۴۲۵',clear:false}}),{sarBuy:425});
eq(delta(values,{sarBuy:{value:'',clear:false}}),{});eq(delta(values,{usdBuy:{value:'',clear:true}}),{usdBuy:null});eq(delta(values,{sarSell:{value:'425',clear:false}}),{sarSell:425});eq(delta(values,{}),{});
for(const value of ['0','-1','Infinity','NaN','12x',''])assert.throws(()=>delta(values,{usdBuy:{value,clear:false}}));assert.throws(()=>delta(values,{gasTotal:{value:'100',clear:false}}));
const p={section:'fx',operationId:'OP-12345678',directorate:row.directorate,visitDate:date,baseRevision:1,fxRecordId:row.fxRecordId};
const ack={status:'success',contract,state:'COMMITTED',section:'fx',operationId:p.operationId,directorate:p.directorate,visitDate:date,fxRecordId:row.fxRecordId,revision:2,payloadHash:'a'.repeat(64),auditLogged:true};
assert.ok(receipt(ack,p,row));for(const [k,v] of Object.entries({contract:'old',state:'STAGED',section:'gas',revision:3,auditLogged:false,fxRecordId:'FX-OTHER-001',payloadHash:'bad',visitDate:'2026-12-01',operationId:'OP-WRONG0000'}))assert.ok(!receipt({...ack,[k]:v},p,row),k);
const entry={revision:1,operationId:p.operationId,actor:'fixture',at:'2026-12-02T10:00:00Z',before:{usdBuy:obs(900)},after:{usdBuy:obs(1000)}};
const journal={status:'success',contract,directorate:row.directorate,visitDate:date,fxRecordId:row.fxRecordId,revision:1,entries:[entry]};
assert.ok(history(journal,row));assert.ok(!history({...journal,revision:2},row));assert.ok(!history({...journal,entries:[{...entry,before:{gasTotal:obs(2)}}]},row));
eq(restore(row,entry),{usdBuy:900});assert.throws(()=>restore({...row,revision:2},entry));assert.throws(()=>restore({...row,values:{...values,usdBuy:obs(1200)}},entry));assert.throws(()=>restore(row,{...entry,before:{usdBuy:invalid}}));eq(restore(row,{...entry,before:{usdBuy:missing}}),{usdBuy:null});
assert.match(h,/action:'admin_fx_read'/);assert.match(h,/action:'admin_fx_history'/);assert.match(h,/section:'fx'/);assert.match(h,/v564FxReadOK\(j,dt,ADEN_8_DIRS\)/);
console.log('PASS: FX client contract, scope, validation, partial delta, receipt and guarded restore (isolated; no GAS calls)');

const payload={...p,reason:'',restoreOf:null,changes:{usdSell:1200}};
assert.ok(patch(payload,row));assert.ok(!patch({...payload,fxRecordId:'FX-OTHER'},row));assert.ok(!patch({...payload,changes:{gasTotal:12}},row));assert.ok(!patch({...payload,changes:{usdSell:0}},row));assert.ok(!patch({...payload,changes:{}},row));assert.ok(!patch({...payload,reason:'x'.repeat(241)},row));
const corrected={...row,revision:2,values:{...values,usdSell:obs(1200)}};
assert.equal(readback([corrected],payload,ack),'confirmed');assert.equal(readback([{...corrected,revision:3}],payload,ack),'advanced');assert.equal(readback([row],payload,ack),'mismatch');assert.equal(readback([{...corrected,fxRecordId:'FX-OTHER'}],payload,ack),'mismatch');assert.equal(readback([{...corrected,values}],payload,ack),'mismatch');
eq(summary([row]),{districts:1,observed:2,modified:0,missing:2});
console.log('PASS: FX pending-payload allowlist, post-commit readback and observed-state counters');

const A=require('../analytics-v54.js');
const real={directorate:dirs[0],visitDate:date,usdSell:1100,gasTotal:123,prices:{f1:250},firmsCovered:4};
const independent={directorate:dirs[1],visitDate:date,source:'admin-fx',fxRecordId:'FX-'+'a'.repeat(32),revision:1,adminFields:['usdSell'],usdBuy:null,usdSell:1300,sarBuy:null,sarSell:null};
const raw=A.fxObservationPayload([independent],[real],dirs);
assert.equal(raw.length,1);assert.throws(()=>A.fxObservationPayload([{...independent,directorate:dirs[0]}],[real],dirs));assert.throws(()=>A.fxObservationPayload([independent,independent],[real],dirs));assert.throws(()=>A.fxObservationPayload([{...independent,usdSell:0}],[real],dirs));
const joined=A.fxPopulation([real],raw,{from:date,to:date});assert.equal(joined.length,2);
assert.equal(A.fxPopulation([real],raw,{dirs:[dirs[0]]}).length,1);assert.equal(A.fxPopulation([real],raw,{from:'2026-12-03'}).length,0);
const ordinary=A.snapshot({reports:[real],catalog:[],dirs}),correctedSnap=A.snapshot({reports:[real],catalog:[],dirs,fxRows:joined});
assert.equal(correctedSnap.reports.length,1);assert.equal(correctedSnap.metrics.gas.value,123);assert.equal(correctedSnap.metrics.firms.value,4);assert.equal(correctedSnap.metrics.usdSell.value,1200);assert.equal(correctedSnap.metrics.usdBuy.value,null);assert.notEqual(correctedSnap.key,ordinary.key);assert.equal(correctedSnap.fxRows.length,2);
console.log('PASS: standalone FX source isolated from visit/report counts; weighted analytics and snapshot invalidation');

const precision=vm.runInNewContext(base+core+';({v564FxParse,v564FxExact,v564FxAverage})');
for(const [raw,n] of [['١٬٢٣٤٫٥٦٧٨',1234.5678],['۱ ۲۳۴٫۵۶۷۸',1234.5678],['000295.5000',295.5],['0.000000001',1e-9],['9007199254740991',Number.MAX_SAFE_INTEGER]])assert.equal(precision.v564FxParse(raw),n);
for(const raw of ['9007199254740990.1','1234.567890123456789','1,23','1 23','١٬٢٣٤,٥٦','-1','1e3','Infinity','NaN','0','0.'+'0'.repeat(330)+'1'])assert.throws(()=>precision.v564FxParse(raw),raw);
assert.equal(precision.v564FxExact(1234.5678),'1,234.5678');assert.equal(precision.v564FxExact(1e-9),'0.000000001');assert.equal(precision.v564FxAverage(1.234567),'≈ 1.2346');assert.equal(precision.v564FxAverage(null),'—');
assert.equal(A.metric({usdSell:null,fxValueStates:{usdSell:{state:'invalid',value:null}}},'usdSell').state,'invalid');
assert.equal(A.metric({usdSell:0,fxValueStates:{usdSell:{state:'missing',value:null}}},'usdSell').value,null);
assert.equal(A.metric({usdSell:1234.5678,fxValueStates:{usdSell:{state:'observed',value:1234.5678}}},'usdSell').value,1234.5678);
assert.equal(A.fxMean([1000.1,1000.2,1000.3]),1000.2);
assert.equal(A.aggregate([{directorate:'A',usdSell:100},{directorate:'A',usdSell:200},{directorate:'B',usdSell:300},{directorate:'C',usdSell:null}],'usdSell',true).value,225);
console.log('PASS: decimal round-trip, Arabic/Persian grouping, exact display, marked average approximation and balanced FX counts');

for(const raw of [[100],{},true,null])assert.throws(()=>precision.v564FxParse(raw));
// Independent reference: integer 1/10000 ticks, exact BigInt summation.
let seed=20261209;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed;};
for(let n=0;n<250;n++){
 const ticks=Array.from({length:1+rnd()%128},()=>1+rnd()%100000000);
 const sum=ticks.reduce((acc,v)=>acc+BigInt(v),0n),expected=Number(sum)/ticks.length/10000;
 const actual=A.fxMean(ticks.map(v=>v/10000));
 assert.ok(Math.abs(actual-expected)<=Math.max(1e-12,Math.abs(expected)*Number.EPSILON*3));
}
assert.equal(A.fxMean([Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER]),Number.MAX_SAFE_INTEGER);
assert.equal(A.fxMean([Number.MIN_VALUE]),Number.MIN_VALUE);
console.log('PASS: 250 independent BigInt-tick decimal-average scenarios');

assert.equal(A.fxMean([0.1,0.2]),0.15);
assert.equal(A.fxMean([1000.1,1000.2,1000.3]),1000.2);
assert.equal(A.fxMean([Number.MIN_VALUE,Number.MIN_VALUE]),Number.MIN_VALUE);
assert.equal(A.fxMean([Number.MIN_VALUE,Number.MIN_VALUE*2]),Number.MIN_VALUE*2);
assert.equal(A.aggregate([{directorate:'A',usdSell:1000.1},{directorate:'A',usdSell:1000.2},{directorate:'A',usdSell:1000.3},{directorate:'B',usdSell:1000.4}],'usdSell',true).value,1000.3);
assert.equal(A.aggregate([{directorate:'A',sarBuy:0.1},{directorate:'A',sarBuy:0.2},{directorate:'A',sarBuy:0.2},{directorate:'B',sarBuy:0.4}],'sarBuy',true).value,17/60);
console.log('PASS: exact decimal rational aggregation including unequal observation counts, subnormal and ties-to-even cases');
