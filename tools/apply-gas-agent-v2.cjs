'use strict';
const fs=require('node:fs'),path=require('node:path');
function apply(source,engine,patch){
 if(source.includes('function gasAgentV2Enabled_('))throw Error('V2 already installed');
 for(const f of ['districtAgentUpsertCoreV1_','districtAgentRowsV1_','districtAgentHistoryV1_','actor_','date_','auth_','readData_'])if(!source.includes('function '+f+'('))throw Error('Missing deployed-source helper '+f);
 function once(a,b){if(source.split(a).length!==2)throw Error('Missing or nonunique source anchor: '+a.slice(0,90));source=source.replace(a,b);}
 const start=source.indexOf('function districtAgentUpsertCoreV1_(');
 const end=source.indexOf('\n}',start)+2;
 if(end<=start)throw Error('Cannot locate v1 writer');
 let core=source.slice(start,end);
 function c(a,b){if(core.split(a).length!==2)throw Error('Writer source mismatch: '+a.slice(0,80));core=core.replace(a,b);}
 c('function districtAgentUpsertCoreV1_(ss,d,s) {','function districtAgentUpsertCoreV1_(ss,d,s,meta) {');
 c("check_(s.role==='directorate','FORBIDDEN','صلاحية المديرية مطلوبة');","check_(s.role==='directorate'||s.role==='admin'&&gasAgentV2Enabled_(ss),'FORBIDDEN','صلاحية الوكلاء مطلوبة');");
 c("check_(dir===s.dir&&dir===dir_(d.directorate),'FORBIDDEN','لا يمكن تعديل وكلاء مديرية أخرى');","check_((s.role==='admin'||dir===s.dir)&&dir===dir_(d.directorate),'FORBIDDEN','لا يمكن تعديل وكلاء مديرية أخرى');");
 c("hr=hist.getLastRow()+1;write_(hist,hr,[op,dir,hash,JSON.stringify(previous),JSON.stringify(desired),'PREPARED',now_()]);",
 "hr=hist.getLastRow()+1;var journal=[op,dir,hash,JSON.stringify(previous),JSON.stringify(desired),'PREPARED',now_()];if(gasAgentV2Enabled_(ss)){var m=meta||{source:'manual',reason:'DISTRICT_V1',sourceRefs:[]};journal=journal.concat([actor_(s),m.source,m.reason,JSON.stringify(m.sourceRefs||[])]);}write_(hist,hr,journal);");
 // Block concurrent edits to the same identity when a different durable operation is unresolved.
 c("check_(!all.some(function(o){return o.operationId===op;}),'OPERATION_CONFLICT','معرف العملية مستخدم');",
 "check_(!all.some(function(o){return o.operationId===op;}),'OPERATION_CONFLICT','معرف العملية مستخدم');check_(!history.some(function(r){if(r[5]!=='PREPARED'||r[1]!==dir)return false;var x=JSON.parse(r[4]);return (agentId&&x.agentId===agentId)||v54AgentKey_(dir,x.name)===v54AgentKey_(dir,name); }),'PENDING_AGENT_OPERATION','توجد عملية وكيل معلقة؛ استأنفها أولاً');");
 c("previous=prior?{agentId:prior.agentId,revision:prior.revision,payloadHash:prior.payloadHash,name:prior.name,addr:prior.addr,phone:prior.phone,phone2:prior.phone2,notes:prior.notes,coverage:prior.coverage,type:prior.type,status:prior.status}:null;",
 "if(gasAgentV2Enabled_(ss)){gasAgentV2ValidateFresh_(a,prior);gasAgentV2GuardIdentity_({agentId:agentId,directorate:dir,name:name,phone:phone,phone2:phone2},prior,all.concat(gasAgentV2PendingTargets_(history,op)));}previous=prior?{agentId:prior.agentId,revision:prior.revision,payloadHash:prior.payloadHash,name:prior.name,addr:prior.addr,phone:prior.phone,phone2:prior.phone2,notes:prior.notes,coverage:prior.coverage,type:prior.type,status:prior.status}:null;");
 // Check fresh and resumed writes against other current and pending identities, not just the target revision.
 c("var row=current?rows_(sh,11).findIndex", "if(gasAgentV2Enabled_(ss))gasAgentV2GuardIdentity_(desired,previous,all.concat(gasAgentV2PendingTargets_(history,op)));var row=current?rows_(sh,11).findIndex");
 source=source.slice(0,start)+core+source.slice(end);
 const dispatch="    if (a === 'agent_registry_read') {";
 const anchor=source.indexOf(dispatch),auth=source.lastIndexOf('var s = auth_(d);',anchor),lock=source.lastIndexOf('held = lock.tryLock(',auth);
 if(anchor<0||auth<0||lock<0||source.indexOf('schema_(ss);',auth)>anchor)throw Error('Authentication/lock dispatcher not proven');
 once(dispatch,[
 "    if(a==='gas_agent_v2_plan')return out_(gasAgentV2MakePlan_(ss,d,s));",
 "    if(a==='gas_agent_v2_apply')return out_(gasAgentV2Apply_(ss,d,s));",
 "    if(a==='gas_agent_v2_batch_apply')return out_(gasAgentV2BatchApply_(ss,d,s));",
 "    if(a==='gas_agent_v2_restore_plan')return out_(gasAgentV2RestorePlan_(ss,d,s));",
 "    if(a==='gas_agent_v2_recover_batch')return out_(gasAgentV2RecoverBatch_(ss,d,s));",
 "    if(a==='gas_agent_v2_write')return out_(gasAgentV2Manual_(ss,d,s));",
 "    if(a==='gas_agent_v2_status')return out_(gasAgentV2HistoryReceipt_(ss,d,s));",
 "    if(a==='gas_agent_v2_history')return out_(gasAgentV2HistoryPage_(ss,d,s));",
 "    if(a==='gas_agent_v2_legacy_offer')return out_(gasAgentV2LegacyOffer_(ss,d,s));",
 "    if(a==='gas_agent_v2_legacy_review')return out_(gasAgentV2LegacyReview_(ss,d,s));",
 "    if(a==='gas_agent_v2_legacy_resolve')return out_(gasAgentV2LegacyResolve_(ss,d,s));",
 dispatch].join('\n'));
 once("        return out_(Object.assign({ status: 'success' }, registry));","        if(gasAgentV2Enabled_(ss))registry.centralWriteContract='gas-agent-v2';\n        return out_(Object.assign({ status: 'success' }, registry));");
 once("return out_(v54AgentUpsert_(ss, d, s));","return out_(gasAgentV2Requested_()?gasAgentV2LegacyAdmin_(ss,d,s):v54AgentUpsert_(ss,d,s));");
 once("if (a === 'district_agent_upsert_v1') return out_(districtAgentUpsertV1_(ss,d,s));","if (a === 'district_agent_upsert_v1') { if(gasAgentV2Requested_())gasAgentV2Require_(ss,s,false); return out_(districtAgentUpsertV1_(ss,d,s)); }");
 once("if (districtAgentWriteEnabledV1_(ss,s)) registry.districtWriteContract='district-agent-v1';","if ((!gasAgentV2Requested_()||gasAgentV2Enabled_(ss))&&districtAgentWriteEnabledV1_(ss,s)) registry.districtWriteContract='district-agent-v1';");
 once("agentRegistry: s.role === 'admin' ? v54AgentRead_(ss, s) : { enabled: false, rows: [] }","agentRegistry: s.role === 'admin' ? (gasAgentV2Enabled_(ss)?districtAgentRowsV1_(ss,s):v54AgentRead_(ss,s)) : { enabled: false, rows: [] }");
 const result=source+'\n\n'+engine+'\n\n'+patch+'\n';new Function(result);return result;
}
module.exports={apply};
if(require.main===module){
 const [input,output]=process.argv.slice(2);if(!input||!output||path.resolve(input)===path.resolve(output)||fs.existsSync(output))throw Error('Usage: node tools/apply-gas-agent-v2.cjs DEPLOYED_V1.gs NEW_CANDIDATE.gs (new output only)');
 const root=path.join(__dirname,'../backend-patches');
 fs.writeFileSync(output,apply(fs.readFileSync(input,'utf8'),fs.readFileSync(path.join(root,'gas-agent-recovery-v2.js'),'utf8'),fs.readFileSync(path.join(root,'gas-agent-v2.gs'),'utf8')),{flag:'wx'});
 console.log('Candidate generated and syntax-checked; nothing deployed.');
}
