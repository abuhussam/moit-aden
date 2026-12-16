'use strict';
const vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const [root,original,server]=process.argv.slice(2),read=p=>fs.readFileSync(p,'utf8');
const harness=read(root+'/tools/v33-server/TEST_CANDIDATE.cjs').split('const results=[];')[0];
function load(f){
 const box={process:{argv:['','',f]},require,__dirname:'.',console};
 vm.runInNewContext(harness+'\nreset();globalThis.api={call,read,row,c};',box);
 return box.api;
}
const api=load(server),old=load(original),D='صيرة (كريتر)',T='2026-12-15';
const client=read(root+'/tools/v33-gas-editor.cjs');
const functions=(a,b)=>client.slice(client.indexOf(a),client.indexOf(b,client.indexOf(a)));
const code=functions(' const stable=', ' const code=')+functions(' const own=', ' const draftScope=')+functions(' function quantity(',' function summary(')+functions(' function checkHead(', ' function fromHead(')+functions(' function plan(){',' async function readCurrent(')+';globalThis.ui={plan,receiptOK,payloadHash,checkHead}';
function build(role,base){
 const ctx={role,scope:{directorate:D,date:T},base,rows:structuredClone(base.gasRows),zero:{checked:false},station:{value:'محطة اختبار'},reason:{value:'اختبار الربط'},err:Error,crypto:crypto.webcrypto,TextEncoder,contract:'v33-gas-collaboration-v1',statuses:['صرف طبيعي','موقف','تغطية مربع وكيل','معرض الشركة'],mutable:['loc','phone','qty','status','notes']};
 vm.runInNewContext(code,ctx);ctx.ui.checkHead(base);return ctx;
}
const results=[];
(async()=>{
 const request={action:'gas_section_read_v33',directorate:D,visitDate:T};
 const legacy=old.call(request);assert.equal(legacy.code,'UNKNOWN_ACTION');results.push('old server refuses new route with UNKNOWN_ACTION');
 let snap=api.read();
 for(const role of ['admin','directorate','admin']){
  const x=build(role,snap);
  if(!snap.gasRows.length)x.rows.push({agent:'تجربة',status:'صرف طبيعي',qty:null,loc:'',notes:'',phone:''});
  else x.rows[0].qty=role==='directorate'?'٠':'١٠٠';
  const p=x.ui.plan(),h=await x.ui.payloadHash(p),who=role==='admin'?'admin':'district';
  const status={action:'operation_status',operationId:p.operationId},prior=api.call(status,who);
  assert.equal(prior.state,'NOT_FOUND',JSON.stringify(prior));
  const receipt=api.call(p,who);
  assert(x.ui.receiptOK(receipt,p,h),JSON.stringify({receipt,h}));
  assert(!x.ui.receiptOK({...receipt,revision:999},p,h));
  assert(!x.ui.receiptOK({...receipt,payloadHash:'0'.repeat(64)},p,h));
  const after=api.call(status,who);assert(x.ui.receiptOK(after.receipt,p,h),JSON.stringify(after));
  snap=api.read(who);x.ui.checkHead(snap);assert.equal(snap.gasHash,receipt.gasHash);
  assert.equal(snap.gasTotal,[null,0,100][snap.revision-1]);
  results.push({role,revision:snap.revision,gasTotal:snap.gasTotal,receipt:'matched client canonical hash, replay, readback; 2 mutations rejected'});
 }
 console.log(JSON.stringify({results,scope:'Extracted UI functions + full original/candidate doPost; synthetic services in Node. Not a browser or native Sheets.'},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
