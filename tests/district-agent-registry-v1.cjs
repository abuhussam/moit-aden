'use strict';
function run(patch,html){
 const eq=(a,b,m)=>{if(a!==b)throw Error(m+': '+a+' != '+b);};
 const ok=(v,m)=>{if(!v)throw Error(m);};
 const hdr=['updatedAt','agentId','directorate','name','addr','phone','type','status','revision','operationId','payloadHash'];
 const hh=['operationId','directorate','payloadHash','beforeJson','afterJson','state','createdAt'];
 const clone=v=>JSON.parse(JSON.stringify(v));
 function sheet(headers){return {headers,data:[],getLastRow(){return this.data.length+1;},getMaxColumns(){return this.headers.length;},getRange(row,col,n=1,w=1){const self=this;return {getDisplayValues(){return row===1?[self.headers.slice(col-1,col-1+w)]:self.data.slice(row-2,row-2+n).map(r=>r.slice(col-1,col-1+w));},setNumberFormat(){},setValue(v){self.data[row-2][col-1]=v;},getValue(){return self.data[row-2][col-1];}};}};}
 const reg=sheet(hdr.concat(['phone2','notes','coverage'])),history=sheet(hh),ss={getSheetByName:n=>n==='سجل_تاريخ_الوكلاء_v1'?history:null};
 let enabled=true,seq=0,failVerify=false;
 const check_=(v,code,msg)=>{if(!v){const e=Error(msg);e.code=code;throw e;}};
 const deps={v54AgentSheet_:()=>reg,stable_:JSON.stringify,headers_:s=>s.headers,check_,props_:()=>({getProperty:()=>enabled?'YES':'NO'}),dict_:a=>a&&typeof a==='object'&&!Array.isArray(a),dir_:d=>{if(!['صيرة','المنصورة'].includes(d))throw Error('invalid dir');return d;},text_:v=>v==null?'':String(v),digits_:v=>String(v||'').replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c))),id_:v=>{check_(typeof v==='string'&&/^[A-Za-z0-9_-]{8,100}$/.test(v),'INVALID_ID','invalid');return v;},computePayloadHash_:JSON.stringify,rows_:(s)=>clone(s.data),v54AgentRead_:(_,s)=>({enabled:true,rows:reg.data.map(v=>Object.fromEntries(hdr.map((k,i)=>[k,v[i]]))).filter(o=>s.role==='admin'||o.directorate===s.dir)}),v54AgentKey_:(d,n)=>d+'|'+n.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').trim(),now_:()=> '2026-12-14T00:00:00Z',newId_:()=> 'AGT-test-'+(++seq),ensureRow_:()=>{},write_:(s,row,v)=>{s.data[row-2]=clone(v);},SpreadsheetApp:{flush(){}},verifyWrittenRow_:(s,row,v)=>{if(failVerify){failVerify=false;throw Error('simulated lost response');}eq(JSON.stringify(s.data[row-2]),JSON.stringify(v),'row');},V54_AGENT_HEADERS:hdr};
 const api=new Function(...Object.keys(deps),patch+'\nreturn {upsert:districtAgentUpsertV1_,enabled:districtAgentWriteEnabledV1_};')(...Object.values(deps));
 const user={role:'directorate',dir:'صيرة'},other={role:'directorate',dir:'المنصورة'};
 const input=(op,agentId=null,base=0,name='وكيل تجريبي',dir='صيرة',status='ACTIVE')=>({directorate:dir,agentId,baseRevision:base,operationId:op,agent:{directorate:dir,name,phone:'077000000',phone2:'071000001',notes:'ملاحظة اختبار',coverage:'مربع اختبار',addr:'عنوان اختبار',type:'agent',status}});
 const expect=(code,fn)=>{try{fn();}catch(e){eq(e.code,code,'error');return;}throw Error('expected '+code);};
 let cases=0;const pass=()=>cases++;
 enabled=false;expect('FEATURE_DISABLED',()=>api.upsert(ss,input('AGOP-test-1'),user));eq(reg.data.length,0,'disabled writes');pass();enabled=true;
 expect('FORBIDDEN',()=>api.upsert(ss,input('AGOP-test-1'),other));pass();
 let a=api.upsert(ss,input('AGOP-test-1'),user).agent;eq(a.revision,1,'new revision');eq(reg.data.length,1,'new row');eq(a.phone,'077000000','phone text');eq(a.phone2,'071000001','second phone');eq(reg.data[0][12],'ملاحظة اختبار','notes');eq(reg.data[0][13],'مربع اختبار','coverage');pass();
 eq(api.upsert(ss,input('AGOP-test-1'),user).agent.agentId,a.agentId,'replay id');eq(reg.data.length,1,'replay rows');pass();
 expect('OPERATION_CONFLICT',()=>api.upsert(ss,input('AGOP-test-1',null,0,'اسم مختلف'),user));pass();
 expect('DUPLICATE_AGENT',()=>api.upsert(ss,input('AGOP-test-2'),user));pass();
 expect('FORBIDDEN',()=>api.upsert(ss,input('AGOP-test-3',a.agentId,1,'وكيل','المنصورة'),other));pass();
 let b=api.upsert(ss,input('AGOP-test-4',a.agentId,1,'اسم مصحح'),user).agent;eq(b.agentId,a.agentId,'rename stable ID');eq(reg.data.length,1,'rename rows');eq(b.revision,2,'rename revision');pass();
 expect('REVISION_CONFLICT',()=>api.upsert(ss,input('AGOP-test-5',a.agentId,1,'تعديل قديم'),user));pass();
 let c=api.upsert(ss,input('AGOP-test-6',a.agentId,2,'اسم مصحح','صيرة','INACTIVE'),user).agent;eq(c.status,'INACTIVE','stop');eq(reg.data.length,1,'no delete');pass();
 failVerify=true;const retry=input('AGOP-test-7',a.agentId,3,'اسم مصحح','صيرة','ACTIVE');let failed=false;try{api.upsert(ss,retry,user);}catch(e){failed=true;}ok(failed,'simulated failure');eq(history.data[history.data.length-1][5],'PREPARED','pending journal');eq(api.upsert(ss,retry,user).agent.revision,4,'retry revision');eq(reg.data.length,1,'retry row');pass();
 eq(api.upsert(ss,input('AGOP-test-1'),user).agent.revision,1,'historic retry');eq(reg.data[0][8],4,'current revision preserved');pass();
 eq(JSON.parse(history.data.find(x=>x[0]==='AGOP-test-4')[3]).name,'وكيل تجريبي','history before');pass();
 expect('VALIDATION_ERROR',()=>api.upsert(ss,input('AGOP-test-8',null,0,'=1+1'),user));pass();
 const ui=html.split('<!-- BEGIN DISTRICT_AGENT_REGISTRY_V1 -->')[1]?.split('<!-- END DISTRICT_AGENT_REGISTRY_V1 -->')[0];ok(ui,'UI marker');new Function(ui.match(/<script>([\s\S]*?)<\/script>/)[1]);ok(ui.includes("districtWriteContract==='district-agent-v1'"),'capability gate');ok(ui.includes('pending.operationId'),'receipt check');ok(!ui.includes('localStorage'),'no local fallback');pass();
 return cases;
}
module.exports={run};
if(require.main===module){const fs=require('node:fs'),path=require('node:path');const n=run(fs.readFileSync(path.join(__dirname,'../backend-patches/district-agent-v1.gs'),'utf8'),fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'));console.log('PASS district agent contract: '+n+' cases (mock GAS; not production)');}
