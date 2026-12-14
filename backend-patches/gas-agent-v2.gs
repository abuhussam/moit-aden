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
 var registry=districtAgentRowsV1_(ss,s).rows,p=source==='historical'?GasAgentRecoveryV2.planHistoricalIdentity(candidates,registry):GasAgentRecoveryV2.plan(candidates,registry,source==='manual'?'excel':source);
 var issued=Date.now();
 p.rows.forEach(function(r){
 var refs=source==='historical'?(r.candidate.evidence||[]).map(function(e){var fields=[],x=e.raw||{},E=GasAgentRecoveryV2,v=r.desired||{};if(E.strict(x.agent)===E.strict(v.name))fields.push('name');if(v.addr&&E.strict(x.loc)===E.strict(v.addr))fields.push('addr');var phones=E.phoneParts(x.phone).values;['phone','phone2'].forEach(function(k){if(v[k]&&phones.indexOf(v[k])>=0)fields.push(k);});if(v.type==='showroom'&&x.status==='معرض الشركة')fields.push('type');return {reportId:e.reportId,revision:e.revision,date:e.date,row:e.row,sourcePage:e.sourcePage,sourceRow:e.sourceRow,fields:fields};}):[];
 if(source==='historical'&&refs.length&&r.deferredIssues&&r.deferredIssues.length){refs[0].deferredIssues=r.deferredIssues;refs[0].deferredFields=r.deferredFields;refs[0].policy=p.policy;}
 if(['ADD','UPDATE','ENRICH_MISSING'].includes(r.kind)){
 var ticket={source:source,directorate:r.directorate,kind:r.kind,agentId:r.agentId,baseRevision:r.baseRevision,desired:r.desired,operationId:newId_('AGV2'),issued:issued,sourceRefs:refs};
 r.ticket=ticket;r.signature=gasAgentV2Sign_(ticket);
 }
 });
 return {status:'success',contract:'gas-agent-v2',counts:p.counts,rows:p.rows,policy:p.policy||'strict-v22',deferredRows:p.deferredRows||0,incompleteAdds:p.incompleteAdds||0,extraction:ext?ext.stats:null,rejected:ext?ext.rejected:[],providerCalls:0};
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


/* V2.2: bounded batch writes under the existing authenticated doPost script lock.
 * The durable per-operation journal is the differential backup and redo log.
 * No cross-sheet ACID claim. PREPARED is never reported as success. */
var GAS_AGENT_BATCH_MAX_=20;
function gasAgentV2GuardIdentity_(desired,prior,others){
 var E=GasAgentRecoveryV2, di=E.dir(desired.directorate), id=desired.agentId||null;
 var oldName=prior?E.key(di,prior.name):null, name=E.key(di,desired.name);
 var oldPhones=prior?E.phoneParts(prior.phone).values.concat(E.phoneParts(prior.phone2).values):[];
 var newPhones=E.phoneParts(desired.phone).values.concat(E.phoneParts(desired.phone2).values).filter(function(p){return oldPhones.indexOf(p)<0;});
 others.forEach(function(o){
  if(!o||(id&&o.agentId===id))return;
  if(name!==oldName&&E.dir(o.directorate)===di){
   check_(E.key(di,o.name)!==name,'DUPLICATE_AGENT','اسم وكيل مكرر');
   check_(E.compact(o.name)!==E.compact(desired.name)&&!E.nearName(o.name,desired.name),'IDENTITY_REVIEW','تشابه اسم يحتاج مراجعة');
  }
  var ps=E.phoneParts(o.phone).values.concat(E.phoneParts(o.phone2).values);
  check_(!newPhones.some(function(p){return ps.indexOf(p)>=0;}),'PHONE_CONFLICT','رقم جوال مرتبط بوكيل آخر؛ يلزم مراجعة');
 });
}
function gasAgentV2PendingTargets_(history,op){
 return history.filter(function(r){return r[5]==='PREPARED'&&r[0]!==op;}).map(function(r){return JSON.parse(r[4]);});
}
function gasAgentV2BatchPayload_(t,item){
 check_(dict_(t)&&dict_(t.desired)&&['ADD','UPDATE','ENRICH_MISSING'].indexOf(t.kind)>=0&&['historical','excel','manual'].indexOf(t.source)>=0,'INVALID_PLAN','خطة غير صالحة');
 check_(item.approved===true&&gasAgentV2Sign_(t)===item.signature,'APPROVAL_REQUIRED','توقيع أو اعتماد غير صالح');
 var di=dir_(t.directorate),id=t.agentId==null?null:id_(t.agentId),op=id_(t.operationId),base=t.baseRevision;
 check_(Number.isSafeInteger(base)&&((id&&base>0)||(!id&&base===0))&&(t.kind==='ADD')===!id,'INVALID_PLAN','هوية أو مراجعة غير صالحة');
 var a=Object.assign({},t.desired,{directorate:di});
 GasAgentRecoveryV2.FIELDS.forEach(function(k){check_(typeof a[k]==='string','VALIDATION_ERROR','حقل غير نصي');});
 if(!a.status){check_(t.kind==='ADD'&&['ACTIVE','INACTIVE'].indexOf(item.approvedStatus)>=0,'VALIDATION_ERROR','حدد اعتماد الوكيل');a.status=item.approvedStatus;}
 var name=a.name.normalize('NFKC').replace(/\s+/g,' ').trim(),addr=a.addr.trim(),phone=digits_(a.phone).trim(),phone2=digits_(a.phone2).trim(),notes=a.notes.trim(),coverage=a.coverage.trim(),type=a.type,status=a.status;
 check_(GasAgentRecoveryV2.personName(name)&&addr.length<=300&&notes.length<=1000&&coverage.length<=500&&/^[0-9+ ()-]{0,30}$/.test(phone)&&/^[0-9+ ()-]{0,30}$/.test(phone2)&&['agent','showroom'].indexOf(type)>=0&&['ACTIVE','INACTIVE'].indexOf(status)>=0,'VALIDATION_ERROR','بيانات الوكيل غير صالحة');
 [name,addr,notes,coverage].forEach(function(x){check_(!/[\u0000-\u001f\u007f]/.test(x)&&!/^\s*[=+@-]/.test(x),'VALIDATION_ERROR','نص غير آمن');});
 var normalized={dir:di,agentId:id,name:name,addr:addr,phone:phone,phone2:phone2,notes:notes,coverage:coverage,type:type,status:status,base:base};
 check_(Array.isArray(t.sourceRefs)&&JSON.stringify(t.sourceRefs).length<=40000,'LIMIT','مراجع المصدر تجاوزت الحد الآمن');
 return {t:t,op:op,id:id,base:base,di:di,agent:Object.assign({},a,{name:name,addr:addr,phone:phone,phone2:phone2,notes:notes,coverage:coverage,type:type,status:status}),hash:computePayloadHash_(normalized)};
}
function gasAgentV2BatchSourceIndex_(ss){
 var sh=sheet_(ss,SHEET_REPORTS),n=sh.getLastRow(),w=sh.getLastColumn();
 check_(n>=1&&n<=20000&&w>=1&&w<=100,'LIMIT','حجم التقارير يتجاوز الحد');
 var rows=sh.getRange(1,1,n,w).getValues(),h=rows[0],i=h.indexOf('reportId'),j=h.indexOf('revision'),k=h.indexOf('المديرية');
 check_(i>=0&&j>=0&&k>=0&&h.lastIndexOf('reportId')===i&&h.lastIndexOf('revision')===j&&h.lastIndexOf('المديرية')===k,'AGENT_SCHEMA_ERROR','ترويسة مصدر غير صالحة');
 check_(!rows_(sheet_(ss,SHEET_OPS_JOURNAL),10).some(function(r){return ['PREPARED','PARTIAL_COMMIT'].indexOf(r[8])>=0;}),'PENDING_OPERATION','تقارير معلقة؛ أعد المحاولة');
 var m=new Map();rows.slice(1).forEach(function(r){var id=text_(r[i]);if(!id)return;check_(!m.has(id),'AGENT_SCHEMA_ERROR','معرف تقرير مكرر');m.set(id,{revision:Number(r[j]),directorate:GasAgentRecoveryV2.dir(r[k])});});return m;
}
function gasAgentV2BatchVerifySource_(p,source){
 if(p.t.source!=='historical')return;
 check_(p.t.sourceRefs.length>0&&p.t.sourceRefs.every(function(r){var x=r&&source.get(text_(r.reportId));return x&&x.revision===r.revision&&x.directorate===p.di&&Number.isSafeInteger(r.row)&&r.row>0;}),'REVISION_CONFLICT','تغير التقرير المصدر؛ أعد المعاينة');
}
function gasAgentV2BatchSame_(a,b){
 return !!a&&['agentId','directorate','revision','operationId','payloadHash'].concat(GasAgentRecoveryV2.FIELDS).every(function(k){return a[k]===b[k];});
}
function gasAgentV2BatchBefore_(a,b){
 return !!a&&!!b&&['agentId','directorate','revision','operationId','payloadHash'].concat(GasAgentRecoveryV2.FIELDS).every(function(k){return b[k]===undefined&&(k==='operationId'||k==='directorate')||a[k]===b[k];});
}
function gasAgentV2BatchRuns_(rows,write){
 rows.sort(function(a,b){return a.row-b.row;});
 for(var i=0;i<rows.length;){var j=i+1;while(j<rows.length&&rows[j].row===rows[j-1].row+1)j++;write(rows[i].row,rows.slice(i,j).map(function(x){return x.values;}));i=j;}
}
function gasAgentV2BatchApply_(ss,d,s){
 gasAgentV2Require_(ss,s,true);
 check_(Array.isArray(d.items)&&d.items.length>0&&d.items.length<=GAS_AGENT_BATCH_MAX_,'LIMIT','حد الدفعة 20 عملية');
 var hist=districtAgentHistoryV1_(ss),sh=v54AgentSheet_(ss),history=gasAgentV2HistoryRows_(ss),registry=districtAgentRowsV1_(ss,{role:'admin'}),all=registry.rows;
 check_(registry.enabled&&Array.isArray(all),'AGENT_SCHEMA_ERROR','السجل المركزي غير جاهز');
 var hm=new Map(),am=new Map(),ids=new Set(),targets=new Set(),ps=[],source=null,canReject=false;
 try{
 history.forEach(function(r,i){if(!r[0]){check_(r.every(function(v){return v==='';}),'AGENT_SCHEMA_ERROR','صف تاريخ ناقص');return;}check_(!hm.has(r[0]),'AGENT_SCHEMA_ERROR','معرف عملية مكرر');hm.set(r[0],{row:i+2,entry:r});});
 all.forEach(function(a){check_(a.agentId&&!am.has(a.agentId),'AGENT_SCHEMA_ERROR','معرف وكيل مكرر');am.set(a.agentId,a);});
 // Full preflight: no PREPARED or registry writes until every request in this chunk is validated.
 d.items.forEach(function(item){check_(dict_(item),'INVALID_PLAN','صف طلب غير صالح');var p=gasAgentV2BatchPayload_(item.ticket,item);check_(!ids.has(p.op),'OPERATION_CONFLICT','عملية مكررة في الدفعة');ids.add(p.op);ps.push(p);});
 canReject=!ps.some(function(p){return hm.has(p.op);});
 check_(!history.some(function(r){return r[5]==='PREPARED'&&!ids.has(r[0]);}),'PENDING_AGENT_OPERATION','توجد عملية معلقة خارج الدفعة؛ استأنفها أولاً');
 ps.forEach(function(p){
  var e=hm.get(p.op),prior=p.id?am.get(p.id):null;
  if(e){
   var r=e.entry;check_(r[1]===p.di&&r[2]===p.hash&&['PREPARED','COMMITTED'].indexOf(r[5])>=0,'OPERATION_CONFLICT','معرف العملية مستخدم لمحتوى آخر');
   p.before=JSON.parse(r[3]);p.after=JSON.parse(r[4]);p.hr=e.row;p.committed=r[5]==='COMMITTED';
   check_(p.after.directorate===p.di&&p.after.operationId===p.op&&p.after.payloadHash===p.hash&&p.after.revision===p.base+1&&(!p.id||p.after.agentId===p.id)&&GasAgentRecoveryV2.FIELDS.every(function(k){return p.after[k]===p.agent[k];}),'AGENT_SCHEMA_ERROR','تاريخ العملية غير مطابق');
  }else{
   check_(Number.isSafeInteger(p.t.issued)&&p.t.issued<=Date.now()&&Date.now()-p.t.issued<86400000,'PLAN_EXPIRED','انتهت المعاينة');
   check_(!all.some(function(a){return a.operationId===p.op;}),'OPERATION_CONFLICT','معرف العملية مستخدم دون سجل');
   check_(p.id?prior&&prior.directorate===p.di&&prior.revision===p.base:!prior,'REVISION_CONFLICT','تغير سجل الوكيل');
   if(p.t.source==='historical'){if(!source)source=gasAgentV2BatchSourceIndex_(ss);gasAgentV2BatchVerifySource_(p,source);}
   gasAgentV2ValidateFresh_(p.agent,prior);
   p.before=prior?Object.assign({},prior):null;p.after=Object.assign({},p.agent,{updatedAt:now_(),agentId:p.id||newId_('AGT'),directorate:p.di,revision:p.base+1,operationId:p.op,payloadHash:p.hash});
   p.fresh=true;
  }
  check_(!targets.has(p.after.agentId),'OPERATION_CONFLICT','تكرار هدف في الدفعة');targets.add(p.after.agentId);
  if(!p.committed){var current=am.get(p.after.agentId);p.written=gasAgentV2BatchSame_(current,p.after);check_(p.written||(p.before?current&&current.directorate===p.di&&gasAgentV2BatchBefore_(current,p.before):!current),'REVISION_CONFLICT','تغير الوكيل أثناء الاستئناف');}
 });
 // Compare final targets against live identities AND one another, never auto-merge.
 ps.filter(function(p){return !p.committed;}).forEach(function(p){
  var other=all.filter(function(a){return a.agentId!==p.after.agentId;}).concat(ps.filter(function(q){return q!==p&&!q.committed;}).map(function(q){return q.after;}));
  gasAgentV2GuardIdentity_(p.after,p.before,other);
 });
 }catch(e){
  if(canReject&&['REVISION_CONFLICT','DUPLICATE_AGENT','PLAN_EXPIRED','INVALID_PLAN','VALIDATION_ERROR','IDENTITY_REVIEW','PHONE_CONFLICT','OPERATION_CONFLICT'].indexOf(e.code)>=0)return {status:'success',contract:'gas-agent-batch-v22-rejected',errorCode:e.code,error:String(e.message||e),operationIds:ps.map(function(p){return p.op;})};
  throw e;
 }
 var fresh=ps.filter(function(p){return p.fresh;}),first=hist.getLastRow()+1;
 if(fresh.length){
  var journal=fresh.map(function(p,i){p.hr=first+i;return [p.op,p.di,p.hash,JSON.stringify(p.before),JSON.stringify(p.after),'PREPARED',now_(),actor_(s),p.t.source,p.t.kind,JSON.stringify(p.t.sourceRefs)];});
  ensureRow_(hist,first+fresh.length-1);hist.getRange(first,1,fresh.length,11).setValues(journal);SpreadsheetApp.flush();
  var actual=hist.getRange(first,1,fresh.length,11).getValues();
  check_(actual.length===journal.length&&actual.every(function(r,i){return r.every(function(v,j){return String(v)===String(journal[i][j]);});}),'READBACK_MISMATCH','لم يتأكد السجل الاحتياطي؛ استأنف الدفعة');
 }
 var rawLast=sh.getLastRow(),raw=rawLast>1?sh.getRange(2,1,rawLast-1,14).getValues():[],positions=new Map();
 raw.forEach(function(r,i){if(r[1]){check_(!positions.has(r[1]),'AGENT_SCHEMA_ERROR','معرف صف مكرر');positions.set(r[1],i+2);}});
 var writes=[],next=rawLast+1;
 ps.filter(function(p){return !p.committed&&!p.written;}).forEach(function(p){
  var row=positions.get(p.after.agentId);check_(p.before?!!row:!row,'AGENT_SCHEMA_ERROR','صف الوكيل غير مطابق');
  writes.push({row:row||next++,values:V54_AGENT_HEADERS.concat(DISTRICT_AGENT_DETAILS_V1_).map(function(k){return p.after[k];})});
 });
 if(writes.length){
  ensureRow_(sh,next-1);
  gasAgentV2BatchRuns_(writes,function(row,values){sh.getRange(row,6,values.length,1).setNumberFormat('@');sh.getRange(row,12,values.length,1).setNumberFormat('@');sh.getRange(row,1,values.length,14).setValues(values);});
  SpreadsheetApp.flush();
 }
 var verified=new Map();districtAgentRowsV1_(ss,{role:'admin'}).rows.forEach(function(a){check_(!verified.has(a.agentId),'AGENT_SCHEMA_ERROR','معرف مكرر بعد الكتابة');verified.set(a.agentId,a);});
 ps.filter(function(p){return !p.committed;}).forEach(function(p){check_(gasAgentV2BatchSame_(verified.get(p.after.agentId),p.after),'READBACK_MISMATCH','لم تتأكد كتابة الوكيل؛ استأنف الدفعة');});
 var marks=ps.filter(function(p){return !p.committed;}).map(function(p){return {row:p.hr,values:['COMMITTED']};});
 if(marks.length){gasAgentV2BatchRuns_(marks,function(row,values){hist.getRange(row,6,values.length,1).setValues(values);});SpreadsheetApp.flush();}
 var finalRows=gasAgentV2HistoryRows_(ss),final=new Map(finalRows.map(function(r){return [r[0],r];}));
 ps.forEach(function(p){var r=final.get(p.op);check_(r&&r[5]==='COMMITTED'&&r[2]===p.hash&&gasAgentV2BatchSame_(JSON.parse(r[4]),p.after),'READBACK_MISMATCH','لم يتأكد إيصال الدفعة');});
 return {status:'success',contract:'gas-agent-batch-v22',receipts:ps.map(function(p){return {status:'success',agent:p.after,idempotentReplay:!!p.committed};}),providerCalls:0};
}

/* Restore a previously updated agent by a NEW approved revision, never rewinding history or deleting additions. */
function gasAgentV2RestorePlan_(ss,d,s){
 gasAgentV2Require_(ss,s,true);
 var op=id_(d.operationId),matches=gasAgentV2HistoryRows_(ss).filter(function(r){return r[0]===op;});
 check_(matches.length===1&&matches[0][5]==='COMMITTED','NOT_FOUND','عملية معتمدة غير متاحة');
 var r=matches[0],before=JSON.parse(r[3]),after=JSON.parse(r[4]);
 check_(before&&before.agentId===after.agentId,'RESTORE_REVIEW','الإضافات لا تحذف؛ تحتاج قراراً إدارياً مستقلاً');
 var current=districtAgentRowsV1_(ss,{role:'admin'}).rows.find(function(a){return a.agentId===after.agentId;});
 check_(gasAgentV2BatchSame_(current,after),'REVISION_CONFLICT','توجد تعديلات لاحقة؛ الاستعادة تحتاج مراجعة');
 var desired={};GasAgentRecoveryV2.FIELDS.forEach(function(k){check_(typeof before[k]==='string','AGENT_SCHEMA_ERROR','النسخة الاحتياطية غير مكتملة');desired[k]=before[k];});
 var ticket={source:'manual',directorate:after.directorate,kind:'UPDATE',agentId:after.agentId,baseRevision:after.revision,desired:desired,operationId:newId_('AGV2'),issued:Date.now(),sourceRefs:[{restoreOf:op,backupHash:r[2]}]};
 return {status:'success',ticket:ticket,signature:gasAgentV2Sign_(ticket),current:current,desired:desired};
}

/* Recover already approved PREPARED operations if the original browser storage is gone.
 * No new rows are planned: identities and payload hashes must match the durable journal. */
function gasAgentV2RecoverBatch_(ss,d,s){
 gasAgentV2Require_(ss,s,true);
 var history=gasAgentV2HistoryRows_(ss),pending=history.filter(function(r){return r[5]==='PREPARED';});
 check_(pending.length<=GAS_AGENT_BATCH_MAX_,'LIMIT','عمليات معلقة تتجاوز الحد؛ تحتاج مراجعة إدارية');
 var ids=pending.map(function(r){return r[0];});
 check_(new Set(ids).size===ids.length,'AGENT_SCHEMA_ERROR','معرف عملية معلق مكرر');
 if(d.preview===true)return {status:'success',readOnly:true,operationIds:ids,count:ids.length};
 check_(d.approved===true&&Array.isArray(d.operationIds)&&stable_(d.operationIds)===stable_(ids),'REVISION_CONFLICT','تغيرت العمليات المعلقة؛ أعد المعاينة');
 if(!ids.length)return {status:'success',contract:'gas-agent-batch-v22',receipts:[]};
 var items=pending.map(function(r){
  var before=JSON.parse(r[3]),after=JSON.parse(r[4]),desired={};
  check_(after&&after.operationId===r[0]&&after.directorate===r[1]&&after.payloadHash===r[2]&&Number.isSafeInteger(after.revision),'AGENT_SCHEMA_ERROR','نسخة استرداد غير مطابقة');
  GasAgentRecoveryV2.FIELDS.forEach(function(k){check_(typeof after[k]==='string','AGENT_SCHEMA_ERROR','نسخة استرداد ناقصة');desired[k]=after[k];});
  var ticket={source:['historical','excel','manual'].indexOf(r[8])>=0?r[8]:'manual',directorate:after.directorate,kind:before?(['UPDATE','ENRICH_MISSING'].indexOf(r[9])>=0?r[9]:'UPDATE'):'ADD',agentId:before?after.agentId:null,baseRevision:after.revision-1,desired:desired,operationId:r[0],issued:Date.now(),sourceRefs:r[10]?JSON.parse(r[10]):[]};
  var item={ticket:ticket,signature:gasAgentV2Sign_(ticket),approved:true,approvedStatus:after.status};
  check_(gasAgentV2BatchPayload_(ticket,item).hash===r[2],'OPERATION_CONFLICT','بصمة الاسترداد لا تطابق السجل');
  return item;
 });
 return gasAgentV2BatchApply_(ss,{items:items},s);
}

/* Editor-only diagnostic: read current registry and historical plan without issuing write tickets. */
function preflightGasAgentV23(){
 var lock=LockService.getScriptLock();lock.waitLock(30000);
 try{
  var ss=getSS_(),base=preflightGasAgentV2();
  check_(base.enabled===true,'FEATURE_DISABLED','سجل الوكلاء غير مفعل');
  var registry=districtAgentRowsV1_(ss,{role:'admin'}).rows,ext=gasAgentV2Extract_(ss),p=GasAgentRecoveryV2.planHistoricalIdentity(ext.candidates,registry);
  var byDirectorate={};
  GasAgentRecoveryV2.DIRS.forEach(function(d){byDirectorate[d]={central:0,add:0,enrich:0,unchanged:0,review:0};});
  registry.forEach(function(a){byDirectorate[GasAgentRecoveryV2.dir(a.directorate)].central++;});
  var keys={ADD:'add',ENRICH_MISSING:'enrich',UNCHANGED:'unchanged',REVIEW_CONFLICT:'review'};
  p.rows.forEach(function(r){if(byDirectorate[r.directorate]&&keys[r.kind])byDirectorate[r.directorate][keys[r.kind]]++;});
  var result=Object.assign({},base,{policy:p.policy,counts:p.counts,deferredRows:p.deferredRows,incompleteAdds:p.incompleteAdds,sourceRejected:ext.rejected.length,byDirectorate:byDirectorate});
  Logger.log(JSON.stringify(result,null,2));return result;
 }finally{lock.releaseLock();}
}
