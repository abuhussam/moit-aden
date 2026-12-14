'use strict';
function run(engine,backend){
 const module={exports:{}};new Function('module',engine)(module);const E=module.exports,D=E.DIRS[0],D2=E.DIRS[1],results=[];
 const fields=['updatedAt','agentId','directorate','name','addr','phone','type','status','revision','operationId','payloadHash','phone2','notes','coverage'];
 const check=(v,code,msg)=>{if(!v){let e=Error(msg);e.code=code;throw e;}},ok=(v,m)=>{if(!v)throw Error(m||'assertion');},eq=(a,b)=>ok(JSON.stringify(a)===JSON.stringify(b),JSON.stringify(a)+' != '+JSON.stringify(b));
 const test=(id,fn)=>{try{fn();results.push({id,status:'PASS'});}catch(e){results.push({id,status:'FAIL',message:e.message});}};
 const sample=(id,name,phone,di=D)=>({updatedAt:'2026-12-14T10:00:00Z',agentId:id,directorate:di,name,addr:'حي تجريبي',phone,type:'agent',status:'ACTIVE',revision:1,operationId:'OLD-'+id,payloadHash:'old-'+id,phone2:'',notes:'',coverage:''});
 const A=sample('A','محمد علي سالم','777123456'),B=sample('B','خالد حسن منصور','733123456',D2);
 function fixture(initial=[A,B]){
  let fault='',writes=[],seq=0,reads=0;
  function sheet(name,data){return {name,data:data.map(r=>r.slice()),getLastRow(){return this.data.length;},getLastColumn(){return this.data[0].length;},getRange(row,col,n=1,m=1){const sh=this;return {
   getValues(){return Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>sh.data[row+i-1]?.[col+j-1]??''));},
   setValues(v){eq(v.length,n);ok(v.every(a=>a.length===m));writes.push({name,row,col,n,m});if(fault===name+':before'){fault='';throw Error('network');}for(let i=0;i<n;i++){const r=sh.data[row+i-1]||(sh.data[row+i-1]=[]);for(let j=0;j<m;j++)r[col+j-1]=v[i][j];}if(fault===name+':after'){fault='';throw Error('network');}return this;},setNumberFormat(){return this;}
  };}};}
  const hist=sheet('history',[['operationId','directorate','payloadHash','beforeJson','afterJson','state','createdAt','actor','source','reason','sourceRefsJson']]),reg=sheet('registry',[fields,...initial.map(a=>fields.map(k=>a[k]))]),reports=sheet('reports',[['reportId','revision','المديرية'],['R',2,D]]),ops=sheet('ops',[Array(10).fill('')]);
  const rows=(sh,w)=>sh.data.slice(1).map(r=>Array.from({length:w},(_,i)=>r[i]??'')),registry=()=>({enabled:true,rows:rows(reg,14).filter(r=>r[1]).map(r=>Object.fromEntries(fields.map((k,i)=>[k,r[i]])))});
  const deps={fixtureHistory:hist,GasAgentRecoveryV2:E,check_:check,props_:()=>({getProperty:k=>k==='GAS_AGENT_V2_ENABLED'?'YES':'secret'}),districtAgentHistoryV1_:()=>({}),districtAgentDetailsReadyV1_:()=>true,v54AgentSheet_:()=>reg,stable_:JSON.stringify,headers_:()=>[],Utilities:{computeHmacSha256Signature:(x,k)=>k+'|'+x,base64EncodeWebSafe:x=>x},rows_:rows,districtAgentRowsV1_:()=>{reads++;return registry();},dict_:x=>!!x&&typeof x==='object'&&!Array.isArray(x),id_:x=>{check(typeof x==='string'&&x.length>0,'VALIDATION_ERROR','id');return x;},dir_:x=>{check(E.DIRS.includes(x),'VALIDATION_ERROR','dir');return x;},newId_:p=>p+'-'+(++seq),text_:x=>String(x??''),digits_:x=>String(x??''),computePayloadHash_:JSON.stringify,now_:()=> '2026-12-14T10:00:00Z',actor_:()=> 'admin-fixture',ensureRow_:()=>{},SpreadsheetApp:{flush(){}},V54_AGENT_HEADERS:fields.slice(0,11),DISTRICT_AGENT_DETAILS_V1_:fields.slice(11),sheet_:(_,n)=>n==='reports'?reports:ops,SHEET_REPORTS:'reports',SHEET_OPS_JOURNAL:'ops'};
  // Use real batch, identity, signature and payload code; only service/readiness boundary is mocked.
  const api=new Function(...Object.keys(deps),backend+'\ngasAgentV2Require_=function(ss,s,admin){check_(s.role==="admin","FORBIDDEN","admin");};districtAgentHistoryV1_=function(){return fixtureHistory;};return {apply:gasAgentV2BatchApply_,sign:gasAgentV2Sign_,guard:gasAgentV2GuardIdentity_,same:gasAgentV2BatchSame_,restore:gasAgentV2RestorePlan_};')(...Object.values(deps));
  return {api,hist,reg,reports,ops,writes,registry,reads:()=>reads,fault:v=>fault=v};
 }
 const fix=fixture;
 function item(f,op,name,phone,options={}){
  const old=options.old,agent={name,addr:'حي تجريبي',phone,phone2:'',notes:'',coverage:'',type:'agent',status:'ACTIVE',...options.fields},t={source:options.source||'excel',directorate:options.di||D,kind:old?'UPDATE':'ADD',agentId:old?.agentId||null,baseRevision:old?.revision||0,desired:agent,operationId:op,issued:Date.now(),sourceRefs:options.refs||[]};return {ticket:t,signature:f.api.sign(t),approved:true,approvedStatus:'ACTIVE'};
 }
 const call=(f,items,role='admin')=>f.api.apply({}, {items},{role});
 const throws=(fn,code)=>{let e;try{fn();}catch(x){e=x;}ok(e,'expected exception');if(code)eq(e.code,code);};
 const fresh=(f,i=1)=>item(f,'OP'+i,'وكيل اختبار رقم '+i,'');
 test('B01/grouped-adds-one-registry-write',()=>{let f=fix(),xs=[fresh(f,1),fresh(f,2),fresh(f,3)];let r=call(f,xs);eq(r.receipts.length,3);eq(f.registry().rows.length,5);eq(f.writes.filter(x=>x.name==='registry').map(x=>x.n),[3]);eq(f.hist.data.slice(1).map(x=>x[5]),['COMMITTED','COMMITTED','COMMITTED']);});
 test('B02/replay-no-extra-write',()=>{let f=fix(),xs=[fresh(f,1),fresh(f,2)];let a=call(f,xs),n=f.writes.length,b=call(f,xs);eq(f.writes.length,n);eq(a.receipts.map(x=>x.agent),b.receipts.map(x=>x.agent));ok(b.receipts.every(x=>x.idempotentReplay));});
 test('B03/after-journal-network-loss',()=>{let f=fix(),xs=[fresh(f,1),fresh(f,2)];f.fault('history:after');throws(()=>call(f,xs));eq(f.registry().rows.length,2);eq(f.hist.data.slice(1).map(x=>x[5]),['PREPARED','PREPARED']);eq(call(f,xs).receipts.length,2);eq(f.registry().rows.length,4);});
 test('B04/after-registry-network-loss',()=>{let f=fix(),xs=[fresh(f,1),fresh(f,2)];f.fault('registry:after');throws(()=>call(f,xs));eq(f.registry().rows.length,4);eq(f.hist.data[1][5],'PREPARED');let n=f.writes.filter(x=>x.name==='registry').length;call(f,xs);eq(f.writes.filter(x=>x.name==='registry').length,n);eq(f.hist.data[2][5],'COMMITTED');});
 test('B05/phone-conflict-across-directorates',()=>{let f=fix(),x=item(f,'X','اسم آخر مختلف',B.phone);eq(call(f,[x]).errorCode,'PHONE_CONFLICT');eq(f.writes.length,0);});
 test('B06/update-phone-conflict',()=>{let f=fix(),x=item(f,'X',A.name,B.phone,{old:A});eq(call(f,[x]).errorCode,'PHONE_CONFLICT');eq(f.writes.length,0);});
 test('B07/batch-shared-phone-no-writes',()=>{let f=fix(),x=item(f,'X','وكيل جديد أول','711123456'),y=item(f,'Y','وكيل جديد ثان','711123456');eq(call(f,[x,y]).errorCode,'PHONE_CONFLICT');eq(f.writes.length,0);});
 test('B08/stale-update-no-writes',()=>{let f=fix(),x=item(f,'X',A.name,A.phone,{old:{...A,revision:2}});eq(call(f,[x]).errorCode,'REVISION_CONFLICT');eq(f.writes.length,0);});
 test('B09/update-differential-backup',()=>{let f=fix(),x=item(f,'X',A.name,A.phone,{old:A,fields:{addr:'عنوان جديد'}});let r=call(f,[x]);eq(r.receipts[0].agent.revision,2);eq(JSON.parse(f.hist.data[1][3]),A);eq(JSON.parse(f.hist.data[1][4]).addr,'عنوان جديد');eq(f.registry().rows.length,2);});
 test('B10/tampered-ticket-rejected',()=>{let f=fix(),x=fresh(f);x.ticket.desired.name='اسم مزور';throws(()=>call(f,[x]),'APPROVAL_REQUIRED');eq(f.writes.length,0);});
 test('B11/directorate-forbidden',()=>{let f=fix();throws(()=>call(f,[fresh(f)],'directorate'),'FORBIDDEN');eq(f.writes.length,0);});
 test('B12/pending-unrelated-blocked',()=>{let f=fix(),x=fresh(f);f.fault('history:after');throws(()=>call(f,[x]));throws(()=>call(f,[fresh(f,2)]),'PENDING_AGENT_OPERATION');eq(f.registry().rows.length,2);call(f,[x]);});
 test('B13/reused-op-changed-payload',()=>{let f=fix(),x=fresh(f);call(f,[x]);throws(()=>call(f,[item(f,'OP1','اسم مختلف تماما','')]),'OPERATION_CONFLICT');eq(f.registry().rows.length,3);});
 test('B14/historical-revision-and-scope',()=>{let f=fix(),x=item(f,'X','اسم تاريخي جديد','',{source:'historical',refs:[{reportId:'R',revision:1,row:1}]});eq(call(f,[x]).errorCode,'REVISION_CONFLICT');eq(f.writes.length,0);let y=item(f,'Y','اسم تاريخي جديد','',{source:'historical',refs:[{reportId:'R',revision:2,row:1}]});call(f,[y]);eq(JSON.parse(f.hist.data[1][10]),y.ticket.sourceRefs);});
 test('B15/legacy-shared-phone-unchanged-preserved',()=>{let f=fix([A,{...B,phone:A.phone}]);let x=item(f,'X',A.name,A.phone,{old:A,fields:{addr:'عنوان جديد'}});eq(call(f,[x]).receipts.length,1);});
 test('B16/near-name-review',()=>{let f=fix(),x=item(f,'X','محمد علي سالح','');eq(call(f,[x]).errorCode,'IDENTITY_REVIEW');eq(f.writes.length,0);});
 test('B17/duplicate-final-name',()=>{let f=fix(),x=item(f,'X','وكيل اسم مكرر',''),y=item(f,'Y','وكيل اسم مكرر','');eq(call(f,[x,y]).errorCode,'DUPLICATE_AGENT');eq(f.writes.length,0);});
 test('B18/limit',()=>{let f=fix();throws(()=>call(f,Array.from({length:21},(_,i)=>fresh(f,i))),'LIMIT');eq(f.writes.length,0);});
 test('B19/source-cross-scope',()=>{let f=fix(),x=item(f,'X','اسم تاريخي جديد','',{di:D2,source:'historical',refs:[{reportId:'R',revision:2,row:1}]});eq(call(f,[x]).errorCode,'REVISION_CONFLICT');eq(f.writes.length,0);});
 test('B20/no-auto-merge-or-delete',()=>{let f=fix(),xs=[fresh(f,1),fresh(f,2)];call(f,xs);eq(f.registry().rows.slice(0,2),[A,B]);});
 test('B21/compensating-restore-preserves-history',()=>{let f=fix(),x=item(f,'X',A.name,A.phone,{old:A,fields:{addr:'عنوان جديد'}});call(f,[x]);let p=f.api.restore({}, {operationId:'X'},{role:'admin'});call(f,[{ticket:p.ticket,signature:p.signature,approved:true}]);eq(f.registry().rows[0].addr,A.addr);eq(f.registry().rows[0].revision,3);eq(f.hist.data.length,3);eq(JSON.parse(f.hist.data[2][10])[0].restoreOf,'X');});
 test('B22/restore-later-update-rejected',()=>{let f=fix(),x=item(f,'X',A.name,A.phone,{old:A,fields:{addr:'عنوان جديد'}});call(f,[x]);let y=item(f,'Y',A.name,A.phone,{old:f.registry().rows[0],fields:{addr:'عنوان لاحق'}});call(f,[y]);throws(()=>f.api.restore({}, {operationId:'X'},{role:'admin'}),'REVISION_CONFLICT');});
 test('B23/restore-never-deletes-addition',()=>{let f=fix(),x=fresh(f);call(f,[x]);throws(()=>f.api.restore({}, {operationId:'OP1'},{role:'admin'}),'RESTORE_REVIEW');eq(f.registry().rows.length,3);});
 test('B24/cross-scope-phone-preview-matches-writer',()=>{let r=E.plan([{directorate:D,name:'اسم آخر مختلف',phone:B.phone}],[A,B],'excel');eq(r.rows[0].kind,'REVIEW_CONFLICT');});
 return results;
}
module.exports={run};
if(typeof require!=='undefined'&&require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');const r=run(read('backend-patches/gas-agent-recovery-v2.js'),read('backend-patches/gas-agent-v2.gs'));console.log(JSON.stringify(r,null,2));if(r.some(x=>x.status==='FAIL'))process.exitCode=1;}
