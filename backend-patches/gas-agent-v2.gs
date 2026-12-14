/* Additive server routes, installed by the guarded V2 source transformer. No auto-setup. */
var GAS_AGENT_V2_META_=['actor','source','reason','sourceRefsJson'];
function gasAgentV2Enabled_(ss){
 var h=districtAgentHistoryV1_(ss);
 return props_().getProperty('GAS_AGENT_V2_ENABLED')==='YES'&&!!props_().getProperty('GAS_AGENT_V2_SIGNING_SECRET')&&!!h&&h.getMaxColumns()>=11&&stable_(h.getRange(1,8,1,4).getDisplayValues()[0])===stable_(GAS_AGENT_V2_META_)&&districtAgentDetailsReadyV1_(v54AgentSheet_(ss));
}
function setupGasAgentV2(){
 var lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
 var ss=getSS_();check_(props_().getProperty('GAS_AGENT_V2_SETUP_CONFIRM')==='YES','SETUP_REQUIRED','يلزم اعتماد التهيئة بعد الاختبار والنسخ الاحتياطي');
 var h=districtAgentHistoryV1_(ss);check_(h&&districtAgentDetailsReadyV1_(v54AgentSheet_(ss)),'AGENT_SETUP_REQUIRED','تهيئة سجل الوكلاء أولاً');
 ensureCols_(h,11);var r=h.getRange(1,8,Math.max(1,h.getLastRow()),4);
 var headers=h.getRange(1,8,1,4).getDisplayValues()[0];
 if(stable_(headers)!==stable_(GAS_AGENT_V2_META_)){
 check_(r.getValues().concat(r.getFormulas()).every(function(a){return a.every(function(v){return v==='';});}),'AGENT_SCHEMA_ERROR','أعمدة التاريخ الإضافية ليست فارغة');
 h.getRange(1,8,1,4).setValues([GAS_AGENT_V2_META_]);SpreadsheetApp.flush();}
 if(!props_().getProperty('GAS_AGENT_V2_SIGNING_SECRET'))props_().setProperty('GAS_AGENT_V2_SIGNING_SECRET',Utilities.getUuid()+Utilities.getUuid());
 props_().deleteProperty('GAS_AGENT_V2_SETUP_CONFIRM');
 return {status:'success',configured:true,enabled:gasAgentV2Enabled_(ss),providerCalls:0};
 }finally{lock.releaseLock();}
}
function preflightGasAgentV2(){
 var ss=getSS_(),reg=districtAgentRowsV1_(ss,{role:'admin'}),h=districtAgentHistoryV1_(ss);
 var all=reg.rows,history=h?rows_(h,7):[];
 return {status:'success',readOnly:true,providerCalls:0,enabled:gasAgentV2Enabled_(ss),agents:all.length,uniqueIds:new Set(all.map(function(a){return a.agentId;})).size,history:history.length,committed:history.filter(function(r){return r[5]==='COMMITTED';}).length,pending:history.filter(function(r){return r[5]==='PREPARED';}).length,registryFingerprint:computePayloadHash_(all)};
}
function disableGasAgentV2(){props_().deleteProperty('GAS_AGENT_V2_ENABLED');return {status:'success',enabled:false};}
function gasAgentV2Require_(ss,s,admin){
 check_(s&&(s.role==='admin'||s.role==='directorate')&&(!admin||s.role==='admin'),'FORBIDDEN','صلاحية غير كافية');
 check_(gasAgentV2Enabled_(ss),'FEATURE_DISABLED','عقد الوكلاء الجديد غير مفعل');
}
function gasAgentV2Sign_(v){
 return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(stable_(v),props_().getProperty('GAS_AGENT_V2_SIGNING_SECRET'))).replace(/=+$/,'');
}
function gasAgentV2HistoryRows_(ss){
 var h=districtAgentHistoryV1_(ss);return rows_(h,11);
}
function gasAgentV2HistoryReceipt_(ss,d,s){
 gasAgentV2Require_(ss,s,false);
 var op=id_(d.operationId),r=gasAgentV2HistoryRows_(ss).find(function(x){return x[0]===op;});
 if(!r||s.role!=='admin'&&r[1]!==s.dir)return {status:'success',found:false,state:'NOT_FOUND'};
 return {status:'success',found:true,state:r[5],operationId:op,agent:r[5]==='COMMITTED'?JSON.parse(r[4]):null};
}
function gasAgentV2HistoryPage_(ss,d,s){
 gasAgentV2Require_(ss,s,true);
 var offset=Number(d.offset||0);check_(Number.isSafeInteger(offset)&&offset>=0,'INVALID_RANGE','صفحة غير صالحة');
 var rows=gasAgentV2HistoryRows_(ss).filter(function(r){return !!r[0];}).reverse();
 return {status:'success',total:rows.length,rows:rows.slice(offset,offset+30).map(function(r){return {operationId:r[0],directorate:r[1],before:JSON.parse(r[3]),after:JSON.parse(r[4]),state:r[5],createdAt:r[6],actor:r[7]||'',source:r[8]||'',reason:r[9]||'',sourceRefs:r[10]?JSON.parse(r[10]):[]};})};
}
function gasAgentV2Extract_(ss){
 var sh=sheet_(ss,SHEET_REPORTS),n=sh.getLastRow(),w=sh.getLastColumn();
 check_(n>=1&&n<=20000&&w>=1&&w<=100,'LIMIT','حجم سجل التقارير يتجاوز حد المعاينة');
 // Read the same source the existing report subsystem owns; block pending report journal entries.
 var pending=rows_(sheet_(ss,SHEET_OPS_JOURNAL),10).some(function(r){return ['PREPARED','PARTIAL_COMMIT'].includes(r[8]);});
 check_(!pending,'PENDING_OPERATION','توجد تقارير غير مكتملة؛ أعد المعاينة بعد استئنافها');
 var grid=sh.getRange(1,1,n,w).getValues(),header=grid[0],dt=header.indexOf('تاريخ النزول');
 if(dt>=0)for(var i=1;i<grid.length;i++)if(grid[i][dt])grid[i][dt]=date_(grid[i][dt]);
 return GasAgentRecoveryV2.extract(grid);
}
function gasAgentV2MakePlan_(ss,d,s){
 gasAgentV2Require_(ss,s,true);
 var source=d.source,ext=null,candidates;
 check_(['historical','excel','manual'].includes(source),'VALIDATION_ERROR','مصدر غير صالح');
 if(source==='historical'){ext=gasAgentV2Extract_(ss);candidates=ext.candidates;}
 else {check_(Array.isArray(d.candidates)&&d.candidates.length<=1000,'LIMIT','حد المعاينة 1000 صف');candidates=d.candidates.map(function(x){check_(dict_(x),'VALIDATION_ERROR','صف غير صالح');var y={directorate:x.directorate,agentId:x.agentId,issues:Array.isArray(x.issues)?x.issues.slice(0,20).map(String):[]};GasAgentRecoveryV2.FIELDS.forEach(function(k){y[k]=x[k];});return y;});}
 var registry=districtAgentRowsV1_(ss,s).rows,p=GasAgentRecoveryV2.plan(candidates,registry,source==='manual'?'excel':source);
 var issued=Date.now();
 p.rows.forEach(function(r){
 var refs=source==='historical'?(r.candidate.evidence||[]).map(function(e){return {reportId:e.reportId,revision:e.revision,date:e.date,row:e.row,sourcePage:e.sourcePage,sourceRow:e.sourceRow};}):[];
 if(['ADD','UPDATE','ENRICH_MISSING'].includes(r.kind)){
 var ticket={source:source,directorate:r.directorate,kind:r.kind,agentId:r.agentId,baseRevision:r.baseRevision,desired:r.desired,operationId:newId_('AGV2'),issued:issued,sourceRefs:refs};
 r.ticket=ticket;r.signature=gasAgentV2Sign_(ticket);
 }
 });
 return {status:'success',contract:'gas-agent-v2',counts:p.counts,rows:p.rows,extraction:ext?ext.stats:null,rejected:ext?ext.rejected:[],providerCalls:0};
}
function gasAgentV2Apply_(ss,d,s){
 gasAgentV2Require_(ss,s,true);
 var t=d.ticket;check_(dict_(t)&&gasAgentV2Sign_(t)===d.signature&&['ADD','UPDATE','ENRICH_MISSING'].includes(t.kind),'INVALID_PLAN','خطة غير معتمدة أو معدلة');
 var existing=gasAgentV2HistoryRows_(ss).find(function(r){return r[0]===t.operationId;});
 check_(Number.isSafeInteger(t.issued)&&t.issued<=Date.now()&&(Date.now()-t.issued<24*60*60*1000||!!existing),'PLAN_EXPIRED','انتهت المعاينة؛ أعد التحليل');
 var agent=Object.assign({},t.desired,{directorate:dir_(t.directorate)});
 if(!agent.status){check_(t.kind==='ADD'&&['ACTIVE','INACTIVE'].includes(d.approvedStatus),'VALIDATION_ERROR','حدد اعتماد الوكيل الجديد صراحة');agent.status=d.approvedStatus;}
 check_(d.approved===true,'APPROVAL_REQUIRED','يلزم اعتماد الصف');
 // Recheck identity at write time. Existing operations replay against their original signed payload.
 if(!existing&&t.kind==='ADD'){
 var plan=GasAgentRecoveryV2.plan([agent],districtAgentRowsV1_(ss,s).rows,'excel');
 check_(plan.rows[0].kind==='ADD','REVISION_CONFLICT','تغير السجل أو ظهرت مطابقة جديدة؛ أعد المعاينة');
 }
 return districtAgentUpsertCoreV1_(ss,{directorate:agent.directorate,agent:agent,agentId:t.agentId,baseRevision:t.baseRevision,operationId:t.operationId},s,{source:t.source,reason:t.kind,sourceRefs:t.sourceRefs});
}
function gasAgentV2Manual_(ss,d,s){
 gasAgentV2Require_(ss,s,false);
 check_(dict_(d.agent),'VALIDATION_ERROR','بيانات الوكيل مطلوبة');
 var scope=dir_(d.agent.directorate);
 check_(s.role==='admin'||s.dir===scope,'FORBIDDEN','مديرية غير مصرح بها');
 check_(GasAgentRecoveryV2.personName(d.agent.name),'VALIDATION_ERROR','اسم وكيل غير صالح');
 return districtAgentUpsertCoreV1_(ss,d,s,{source:'manual',reason:'MANUAL_EDIT',sourceRefs:[]});
}
function gasAgentV2LegacyAdmin_(ss,d,s){
 gasAgentV2Require_(ss,s,true);
 check_(dict_(d.agent),'VALIDATION_ERROR','بيانات الوكيل مطلوبة');
 var a=d.agent,di=dir_(a.directorate),all=districtAgentRowsV1_(ss,s).rows;
 var prior=all.find(function(o){return v54AgentKey_(o.directorate,o.name)===v54AgentKey_(di,a.name);});
 var entry=gasAgentV2HistoryRows_(ss).find(function(r){return r[0]===d.operationId;});
 var previous=entry?JSON.parse(entry[3]):prior;
 var id=entry?(previous?previous.agentId:null):(prior?prior.agentId:null);
 var agent=Object.assign({},previous||{},a,{directorate:di});
 return districtAgentUpsertCoreV1_(ss,{directorate:di,agent:agent,agentId:id,baseRevision:d.baseRevision,operationId:d.operationId},s,{source:'manual',reason:'LEGACY_ADMIN_CLIENT',sourceRefs:[]});
}
