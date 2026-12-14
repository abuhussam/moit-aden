/* Additive server routes, installed by the guarded V2 source transformer. No auto-setup. */
var GAS_AGENT_V2_META_=['actor','source','reason','sourceRefsJson'];
function gasAgentV2Requested_(){return props_().getProperty('GAS_AGENT_V2_ENABLED')==='YES';}
function gasAgentV2Enabled_(ss){
 var h=districtAgentHistoryV1_(ss);
 return gasAgentV2Requested_()&&!!props_().getProperty('GAS_AGENT_V2_SIGNING_SECRET')&&!!h&&h.getMaxColumns()>=11&&stable_(h.getRange(1,8,1,4).getDisplayValues()[0])===stable_(GAS_AGENT_V2_META_)&&districtAgentDetailsReadyV1_(v54AgentSheet_(ss))&&!!gasAgentV2LegacySheet_(ss);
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
 if(!gasAgentV2LegacySheet_(ss))create_(ss,GAS_AGENT_V2_LEGACY_SHEET_,GAS_AGENT_V2_LEGACY_HEADERS_);
 props_().deleteProperty('GAS_AGENT_V2_SETUP_CONFIRM');
 return {status:'success',configured:true,enabled:gasAgentV2Enabled_(ss),providerCalls:0};
 }finally{lock.releaseLock();}
}
function preflightGasAgentV2(){
 var ss=getSS_(),reg=districtAgentRowsV1_(ss,{role:'admin'}),h=districtAgentHistoryV1_(ss);
 var all=reg.rows,history=h?rows_(h,7):[];
 return {status:'success',readOnly:true,providerCalls:0,enabled:gasAgentV2Enabled_(ss),agents:all.length,uniqueIds:new Set(all.map(function(a){return a.agentId;})).size,history:history.length,committed:history.filter(function(r){return r[5]==='COMMITTED';}).length,pending:history.filter(function(r){return r[5]==='PREPARED';}).length,registryFingerprint:computePayloadHash_(all)};
}
function disableGasAgentV2(){var lock=LockService.getScriptLock();lock.waitLock(30000);try{var ss=getSS_();check_(!rows_(districtAgentHistoryV1_(ss),7).some(function(r){return r[5]==='PREPARED';}),'PENDING_AGENT_OPERATION','استأنف العمليات المعلقة قبل تعطيل الميزة');props_().deleteProperty('GAS_AGENT_V2_ENABLED');return {status:'success',enabled:false};}finally{lock.releaseLock();}}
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
 if(dt>=0)for(var i=1;i<grid.length;i++)if(Object.prototype.toString.call(grid[i][dt])==='[object Date]')grid[i][dt]=normDateStr_(grid[i][dt]);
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
 if(!existing&&t.source==='historical'){
 var sh=sheet_(ss,SHEET_REPORTS),headers=sh.getRange(1,1,1,sh.getLastColumn()).getDisplayValues()[0],idIndex=headers.indexOf('reportId'),revIndex=headers.indexOf('revision');
 check_(idIndex>=0&&revIndex>=0,'AGENT_SCHEMA_ERROR','معرفات التقارير غير متاحة');
 var n=sh.getLastRow()-1,ids=n>0?sh.getRange(2,idIndex+1,n,1).getValues():[],revs=n>0?sh.getRange(2,revIndex+1,n,1).getValues():[];
 var revisionById=new Map();ids.forEach(function(a,i){if(a[0]){check_(!revisionById.has(text_(a[0])),'AGENT_SCHEMA_ERROR','معرف تقرير مكرر');revisionById.set(text_(a[0]),Number(revs[i][0]));}});
 check_(Array.isArray(t.sourceRefs)&&t.sourceRefs.length>0&&t.sourceRefs.every(function(r){return revisionById.get(text_(r.reportId))===r.revision;}),'REVISION_CONFLICT','تغيرت التقارير المصدرية؛ أعد المعاينة');
 }
 if(!existing&&t.kind==='ADD'){
 var plan=GasAgentRecoveryV2.plan([agent],districtAgentRowsV1_(ss,s).rows,'excel');
 check_(plan.rows[0].kind==='ADD','REVISION_CONFLICT','تغير السجل أو ظهرت مطابقة جديدة؛ أعد المعاينة');
 }
 return districtAgentUpsertCoreV1_(ss,{directorate:agent.directorate,agent:agent,agentId:t.agentId,baseRevision:t.baseRevision,operationId:t.operationId},s,{source:t.source,reason:t.kind,sourceRefs:t.sourceRefs});
}
function gasAgentV2ValidateFresh_(a,prior){
 check_(GasAgentRecoveryV2.personName(a.name),'VALIDATION_ERROR','اسم وكيل غير صالح');
 GasAgentRecoveryV2.FIELDS.forEach(function(k){check_(a[k]==null||typeof a[k]==='string','VALIDATION_ERROR','قيمة حقل الوكيل ليست نصاً');});
 ['phone','phone2'].forEach(function(k){var next=digits_(a[k]).trim(),old=prior?digits_(prior[k]).trim():null;if(prior&&next===old)return;var p=GasAgentRecoveryV2.phoneParts(next);check_(p.valid&&p.values.length<=1,'VALIDATION_ERROR','رقم الجوال يحتاج مراجعة');});
}
function gasAgentV2Manual_(ss,d,s){
 gasAgentV2Require_(ss,s,false);
 check_(dict_(d.agent),'VALIDATION_ERROR','بيانات الوكيل مطلوبة');
 var scope=dir_(d.agent.directorate);
 check_(s.role==='admin'||s.dir===scope,'FORBIDDEN','مديرية غير مصرح بها');
 check_(GasAgentRecoveryV2.personName(d.agent.name),'VALIDATION_ERROR','اسم وكيل غير صالح');
 GasAgentRecoveryV2.FIELDS.forEach(function(k){check_(Object.prototype.hasOwnProperty.call(d.agent,k)&&typeof d.agent[k]==='string','VALIDATION_ERROR','حقول التعديل الصريح غير مكتملة أو غير نصية');});
 var previousEntry=gasAgentV2HistoryRows_(ss).find(function(r){return r[0]===d.operationId;});
 var prior=previousEntry?(check_(previousEntry[1]===scope,'FORBIDDEN','نطاق العملية غير صالح'),JSON.parse(previousEntry[3])):d.agentId?districtAgentRowsV1_(ss,s).rows.find(function(a){return a.agentId===d.agentId;}):null;
 ['phone','phone2'].forEach(function(k){if(!prior||text_(prior[k]).trim()!==text_(d.agent[k]).trim()){var p=GasAgentRecoveryV2.phoneParts(d.agent[k]);check_(p.valid&&p.values.length<=1,'VALIDATION_ERROR','رقم الجوال يحتاج مراجعة');d.agent[k]=p.values[0]||'';}});
 return districtAgentUpsertCoreV1_(ss,d,s,{source:'manual',reason:'MANUAL_EDIT',sourceRefs:[]});
}
function gasAgentV2LegacyAdmin_(ss,d,s){
 gasAgentV2Require_(ss,s,true);
 check_(dict_(d.agent),'VALIDATION_ERROR','بيانات الوكيل مطلوبة');
 var a=d.agent;check_(GasAgentRecoveryV2.personName(a.name),'VALIDATION_ERROR','اسم وكيل غير صالح');var di=dir_(a.directorate),all=districtAgentRowsV1_(ss,s).rows;
 var prior=all.find(function(o){return v54AgentKey_(o.directorate,o.name)===v54AgentKey_(di,a.name);});
 var entry=gasAgentV2HistoryRows_(ss).find(function(r){return r[0]===d.operationId;});
 var previous=entry?JSON.parse(entry[3]):prior;
 var id=entry?(previous?previous.agentId:null):(prior?prior.agentId:null);
 var agent=Object.assign({},previous||{},a,{directorate:di});
 return districtAgentUpsertCoreV1_(ss,{directorate:di,agent:agent,agentId:id,baseRevision:d.baseRevision,operationId:d.operationId},s,{source:'manual',reason:'LEGACY_ADMIN_CLIENT',sourceRefs:[]});
}

var GAS_AGENT_V2_LEGACY_SHEET_='مراجعة_وكلاء_الأجهزة_v2';
var GAS_AGENT_V2_LEGACY_HEADERS_=['offerId','directorate','actor','receivedAt','candidateJson','kind','issuesJson','state','resolutionJson'];
function gasAgentV2LegacySheet_(ss){
 var sh=ss.getSheetByName(GAS_AGENT_V2_LEGACY_SHEET_);
 if(sh)check_(stable_(headers_(sh,9))===stable_(GAS_AGENT_V2_LEGACY_HEADERS_),'AGENT_SCHEMA_ERROR','ترويسة مراجعة الأجهزة غير مطابقة');
 return sh;
}
function gasAgentV2LegacyOffer_(ss,d,s){
 gasAgentV2Require_(ss,s,false);var sh=gasAgentV2LegacySheet_(ss);
 check_(!!sh,'AGENT_SETUP_REQUIRED','سجل مراجعة الأجهزة غير مهيأ');
 var di=dir_(d.directorate);check_(s.role==='admin'||s.dir===di,'FORBIDDEN','مديرية غير مصرح بها');
 check_(dict_(d.agent)&&dir_(d.agent.directorate)===di,'FORBIDDEN','نطاق المصدر غير صالح');
 var candidate={directorate:di};GasAgentRecoveryV2.FIELDS.forEach(function(k){
 var v=d.agent[k];check_(v==null||typeof v==='string'||typeof v==='number','VALIDATION_ERROR','قيمة مصدر غير صالحة');
 candidate[k]=text_(v).trim();check_(candidate[k].length<=1000,'LIMIT','قيمة مصدر طويلة');});
 candidate.status=''; // local status is never a central approval
 check_(candidate.name&&candidate.name.length<=160,'VALIDATION_ERROR','اسم المصدر غير صالح');
 var offerId='LEG-'+computePayloadHash_({directorate:di,candidate:candidate}),prior=rows_(sh,9).find(function(r){return r[0]===offerId;});
 if(prior)return {status:'success',offerId:offerId,kind:prior[5],state:prior[7],idempotentReplay:true};
 var p=GasAgentRecoveryV2.plan([candidate],districtAgentRowsV1_(ss,{role:'admin'}).rows,'legacy').rows[0];
 var state=p.kind==='UNCHANGED'?'UNCHANGED':'REVIEW';
 var row=sh.getLastRow()+1,v=[offerId,di,actor_(s),now_(),JSON.stringify(candidate),p.kind,JSON.stringify(p.issues||[]),state,''];
 ensureRow_(sh,row);write_(sh,row,v);SpreadsheetApp.flush();verifyWrittenRow_(sh,row,v,[],[]);
 return {status:'success',offerId:offerId,kind:p.kind,state:state};
}
function gasAgentV2LegacyReview_(ss,d,s){
 gasAgentV2Require_(ss,s,true);var sh=gasAgentV2LegacySheet_(ss);check_(!!sh,'AGENT_SETUP_REQUIRED','سجل المراجعة غير مهيأ');
 var offset=Number(d.offset||0);check_(Number.isSafeInteger(offset)&&offset>=0,'INVALID_RANGE','صفحة غير صالحة');
 var rows=rows_(sh,9).filter(function(r){return r[7]==='REVIEW';});
 return {status:'success',total:rows.length,rows:rows.slice(offset,offset+100).map(function(r){return {offerId:r[0],directorate:r[1],actor:r[2],receivedAt:r[3],candidate:JSON.parse(r[4]),kind:r[5],issues:JSON.parse(r[6])};})};
}
function gasAgentV2LegacyResolve_(ss,d,s){
 gasAgentV2Require_(ss,s,true);
 var sh=gasAgentV2LegacySheet_(ss);check_(!!sh,'AGENT_SETUP_REQUIRED','سجل المراجعة غير مهيأ');
 var rows=rows_(sh,9),i=rows.findIndex(function(r){return r[0]===d.offerId;});check_(i>=0,'NOT_FOUND','مرشح غير موجود');
 var prev=rows[i];if(prev[7]==='RESOLVED')return {status:'success',offerId:prev[0],state:'RESOLVED'};
 var reason=text_(d.reason).trim();check_(reason&&reason.length<=500,'VALIDATION_ERROR','سبب المراجعة مطلوب');
 var ref=d.agentId? id_(d.agentId):null;
 if(ref)check_(districtAgentRowsV1_(ss,s).rows.some(function(a){return a.agentId===ref&&a.directorate===prev[1];}),'VALIDATION_ERROR','معرف الوكيل غير صالح');
 var resolution=JSON.stringify({actor:actor_(s),at:now_(),reason:reason,agentId:ref});
 sh.getRange(i+2,8,1,2).setValues([['RESOLVED',resolution]]);SpreadsheetApp.flush();
 check_(sh.getRange(i+2,8,1,2).getValues()[0][0]==='RESOLVED','READBACK_MISMATCH','لم تتأكد المراجعة');
 return {status:'success',offerId:prev[0],state:'RESOLVED'};
}
