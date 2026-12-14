'use strict';
function run(engine,backend,transform){
 const results=[],test=(id,fn)=>{try{fn();results.push({id,status:'PASS'});}catch(e){results.push({id,status:'FAIL',message:e.message});}};
 const ok=(v,m='assertion')=>{if(!v)throw Error(m);},eq=(a,b)=>ok(a===b,JSON.stringify(a)+' != '+JSON.stringify(b));
 const rejects=(code,fn)=>{let e;try{fn();}catch(x){e=x;}eq(e?.code,code);};
 const m={exports:{}};new Function('module',engine)(m);const E=m.exports,d=E.DIRS[0],other=E.DIRS[1];
 const a={agentId:'AGT-fixture-01',directorate:d,name:'محمد علي سالم',addr:'حي تجريبي',phone:'777123456',phone2:'',notes:'',coverage:'',type:'agent',status:'ACTIVE',revision:1},b={...a,agentId:'AGT-fixture-02',name:'خالد حسن منصور',phone:'733123456'};
 const p=(cs,rs=[a,b],source='excel')=>E.plan(cs,rs,source),row=(cs,rs,source)=>p(cs,rs,source).rows[0];
 const h=['المديرية','تاريخ النزول','تفاصيل كشف الغاز (JSON)','reportId','revision'],gas=JSON.stringify([{agent:'وكيل تجريبي جديد',loc:'حي تجريبي',phone:'711123456',status:'صرف طبيعي'}]);
 const legacy={headers:['offerId','directorate','actor','receivedAt','candidateJson','kind','issuesJson','state','resolutionJson']};let review=legacy;
 const ss={getSheetByName:()=>review},props=new Map([['GAS_AGENT_V2_ENABLED','YES'],['GAS_AGENT_V2_SIGNING_SECRET','fixture-secret']]);
 const deps={GasAgentRecoveryV2:E,check_:(v,code,msg)=>{if(!v){const e=Error(msg);e.code=code;throw e;}},digits_:v=>String(v??''),props_:()=>({getProperty:k=>props.get(k)}),districtAgentHistoryV1_:()=>({getMaxColumns:()=>11,getRange:()=>({getDisplayValues:()=>[['actor','source','reason','sourceRefsJson']]})}),districtAgentDetailsReadyV1_:()=>true,v54AgentSheet_:()=>({}),stable_:JSON.stringify,headers_:sh=>sh.headers};
 const api=new Function(...Object.keys(deps),backend+'\nreturn {validate:gasAgentV2ValidateFresh_,enabled:gasAgentV2Enabled_,requested:gasAgentV2Requested_,require:gasAgentV2Require_};')(...Object.values(deps));
 test('ROOT-01/shared-validator-short-phone',()=>rejects('VALIDATION_ERROR',()=>api.validate({...a,phone:'77712345'},null)));
 test('ROOT-02/shared-validator-secondary-short-phone',()=>rejects('VALIDATION_ERROR',()=>api.validate({...a,phone2:'73312345'},a)));
 test('ROOT-03/nonstring-name',()=>rejects('VALIDATION_ERROR',()=>api.validate({...a,name:{invalid:'name'}},null)));
 test('ROOT-04/nonstring-candidate',()=>{eq(row([{directorate:d,name:{invalid:'name'}}],[]).kind,'INVALID');eq(row([null],[]).kind,'INVALID');eq(E.phoneParts(['777123456']).valid,false);});
 test('ROOT-05/intra-batch-near-name',()=>eq(p([{directorate:d,name:a.name},{directorate:d,name:'محمد علي سالح'}],[],'historical').counts.REVIEW_CONFLICT,2));
 test('ROOT-06/duplicate-untrusted-cell',()=>{const x={directorate:d,name:'وكيل تجريبي مكرر'};eq(p([x,{...x,issues:['UNTRUSTED_CELL_phone']}],[]).counts.REVIEW_CONFLICT,2);});
 test('ROOT-07/final-name-collision',()=>{const name='اسم تجريبي جديد';eq(p([{directorate:d,name,agentId:a.agentId},{directorate:d,name}],[a]).counts.REVIEW_CONFLICT,2);});
 test('ROOT-08/changed-phone-already-owned',()=>eq(row([{directorate:d,name:a.name,phone:b.phone}]).kind,'REVIEW_CONFLICT'));
 test('ROOT-09/duplicate-report-id-cross-scope',()=>{const r=E.extract([h,[d,'2026-12-01',gas,'REP-fixture-dupe',1],[other,'2026-12-02',gas,'REP-fixture-dupe',2]]);eq(r.candidates.length,0);eq(r.stats.duplicateReportIds,2);});
 test('ROOT-10/invalid-date-quarantine-and-good-source',()=>{const r=E.extract([h,[d,'2026-02-30',gas,'REP-fixture-bad',1],[d,'2026-12-01',gas,'REP-fixture-good',1]]);eq(r.candidates.length,1);eq(r.stats.invalidReportSources,1);eq(E.reportDate(46357),'2026-12-01');});
 test('ROOT-11/readiness-missing-review-sheet-fails-closed',()=>{eq(api.enabled(ss),true);review=null;try{eq(api.requested(),true);eq(api.enabled(ss),false);rejects('FEATURE_DISABLED',()=>api.require(ss,{role:'admin'},true));}finally{review=legacy;}});
 test('ROOT-12/blank-preserve',()=>{const r=row([{directorate:d,name:a.name,addr:'',phone:''}]);eq(r.kind,'UNCHANGED');eq(r.desired.addr,a.addr);});
 test('ROOT-13/unchanged-old-invalid-phone-preserved',()=>{const old={...a,phone:'77712345'};api.validate({...old,addr:'عنوان مصحح'},old);rejects('VALIDATION_ERROR',()=>api.validate({...old,phone:'77712344'},old));});
 test('ROOT-14/secondary-phone-preserve-primary',()=>{const r=row([{directorate:d,name:a.name,phone2:'711123456'}]);eq(r.desired.phone,a.phone);eq(r.desired.phone2,'711123456');});
 test('ROOT-15/explicit-feature-activation-cannot-fallback',()=>{ok(transform.includes("gasAgentV2Requested_()?gasAgentV2LegacyAdmin_"));ok(transform.includes("if(gasAgentV2Requested_())gasAgentV2Require_(ss,s,false)"));ok(transform.includes("gasAgentV2ValidateFresh_(a,prior)"));});
 test('ROOT-16/old-shared-phone-not-spurious-update',()=>{const old={...a,phone:b.phone};eq(row([{directorate:d,name:a.name,phone:b.phone}],[old,b]).kind,'UNCHANGED');});
 return results;
}
module.exports={run};
if(typeof require!=='undefined'&&require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');const r=run(read('backend-patches/gas-agent-recovery-v2.js'),read('backend-patches/gas-agent-v2.gs'),read('tools/apply-gas-agent-v2.cjs'));console.log(JSON.stringify(r,null,2));if(r.some(x=>x.status==='FAIL'))process.exitCode=1;}
