/* District agent registry v1: additive GAS patch. Requires explicit setup. */
function districtAgentHistoryV1_(ss) {
  var sh=ss.getSheetByName('سجل_تاريخ_الوكلاء_v1');
  var hdr=['operationId','directorate','payloadHash','beforeJson','afterJson','state','createdAt'];
  if(sh) check_(stable_(headers_(sh,hdr.length))===stable_(hdr),'AGENT_SCHEMA_ERROR','ترويسة تاريخ الوكلاء غير مطابقة');
  return sh;
}
var DISTRICT_AGENT_DETAILS_V1_=['phone2','notes','coverage'];
function districtAgentDetailsReadyV1_(sh) {
  if(!sh||sh.getMaxColumns()<14)return false;
  return stable_(sh.getRange(1,12,1,3).getDisplayValues()[0])===stable_(DISTRICT_AGENT_DETAILS_V1_);
}
function districtAgentRowsV1_(ss,s) {
  var registry=v54AgentRead_(ss,s),sh=v54AgentSheet_(ss);
  if(!registry.enabled||!districtAgentDetailsReadyV1_(sh))return registry;
  var byId=new Map();
  rows_(sh,14).forEach(function(r){if(r[1])byId.set(r[1],{phone2:text_(r[11]),notes:text_(r[12]),coverage:text_(r[13])});});
  registry.rows=registry.rows.map(function(a){return Object.assign({},a,byId.get(a.agentId)||{});});
  return registry;
}
function initializeDistrictAgentV1() {
  var lock=LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var ss=getSS_(); schema_(ss);
    check_(props_().getProperty('DISTRICT_AGENT_V1_CONFIRM')==='YES','SETUP_REQUIRED','يلزم تأكيد التهيئة');
    var registry=v54AgentSheet_(ss);
    check_(registry,'AGENT_SETUP_REQUIRED','سجل الوكلاء المركزي غير مهيأ');
    if(!districtAgentDetailsReadyV1_(registry)){
      // Refuse to repurpose nonempty cells, even if the headers are blank.
      var available=Math.max(0,Math.min(3,registry.getMaxColumns()-11));
      if(available)check_(registry.getRange(1,12,Math.max(1,registry.getLastRow()),available).getDisplayValues().every(function(r){return r.every(function(v){return v==='';});}),'AGENT_SCHEMA_ERROR','أعمدة التفاصيل الحالية غير فارغة');
      ensureCols_(registry,14);
      registry.getRange(1,12,1,3).setValues([DISTRICT_AGENT_DETAILS_V1_]);
      SpreadsheetApp.flush();
    }
    check_(districtAgentDetailsReadyV1_(registry),'AGENT_SCHEMA_ERROR','تعذر تهيئة أعمدة التفاصيل');
    var sh=districtAgentHistoryV1_(ss);
    if(!sh) create_(ss,'سجل_تاريخ_الوكلاء_v1',['operationId','directorate','payloadHash','beforeJson','afterJson','state','createdAt']);
    check_(districtAgentHistoryV1_(ss),'AGENT_SETUP_REQUIRED','تعذر تهيئة التاريخ');
    props_().deleteProperty('DISTRICT_AGENT_V1_CONFIRM');
    return {status:'success',enabled:false};
  } finally {lock.releaseLock();}
}
function districtAgentWriteEnabledV1_(ss,s) {
  return s.role==='directorate'&&props_().getProperty('DISTRICT_AGENT_V1_ENABLED')==='YES'&&districtAgentDetailsReadyV1_(v54AgentSheet_(ss))&&!!districtAgentHistoryV1_(ss);
}
function districtAgentUpsertV1_(ss,d,s) {
  // Called only inside existing authenticated doPost script lock.
  check_(s.role==='directorate','FORBIDDEN','صلاحية المديرية مطلوبة');
  var a=d.agent; check_(dict_(a),'VALIDATION_ERROR','بيانات الوكيل مطلوبة');
  var dir=dir_(a.directorate);
  check_(dir===s.dir&&dir===dir_(d.directorate),'FORBIDDEN','لا يمكن تعديل وكلاء مديرية أخرى');
  check_(districtAgentWriteEnabledV1_(ss,s),'FEATURE_DISABLED','الحفظ المركزي غير مفعل');
  var sh=v54AgentSheet_(ss),hist=districtAgentHistoryV1_(ss);
  var name=text_(a.name).normalize('NFKC').replace(/\s+/g,' ').trim(),addr=text_(a.addr).trim(),phone=digits_(a.phone).trim(),type=text_(a.type),status=text_(a.status),base=d.baseRevision,op=id_(d.operationId),agentId=d.agentId==null?null:id_(d.agentId);
  check_(name&&name.length<=160&&addr.length<=300&&/^[0-9+ ()-]{0,30}$/.test(phone)&&['agent','showroom'].includes(type)&&['ACTIVE','INACTIVE'].includes(status)&&Number.isSafeInteger(base)&&base>=0&&(agentId?base>0:base===0)&&!/[\u0000-\u001f\u007f]/.test(name+addr)&&!/^\s*[=+@-]/.test(name)&&!/^\s*[=+@-]/.test(addr),'VALIDATION_ERROR','بيانات وكيل غير صالحة');
  var phone2=digits_(a.phone2).trim(),notes=text_(a.notes).trim(),coverage=text_(a.coverage).trim();
  check_(/^[0-9+ ()-]{0,30}$/.test(phone2)&&notes.length<=1000&&coverage.length<=500&&!/[\u0000-\u001f\u007f]/.test(notes+coverage)&&!/^\s*[=+@-]/.test(notes)&&!/^\s*[=+@-]/.test(coverage),'VALIDATION_ERROR','تفاصيل الوكيل غير صالحة');
  var hash=computePayloadHash_({dir:dir,agentId:agentId,name:name,addr:addr,phone:phone,phone2:phone2,notes:notes,coverage:coverage,type:type,status:status,base:base});
  var history=rows_(hist,7),at=history.findIndex(function(r){return r[0]===op;});
  var all=districtAgentRowsV1_(ss,{role:'admin'}).rows,prior=agentId?all.find(function(o){return o.agentId===agentId;}):null;
  if(agentId) check_(prior&&prior.directorate===dir,'FORBIDDEN','الوكيل غير متاح في المديرية');
  var previous,desired,hr;
  if(at>=0) {
    var entry=history[at];hr=at+2;
    check_(entry[1]===dir&&entry[2]===hash,'OPERATION_CONFLICT','معرف العملية مستخدم لبيانات أخرى');
    previous=JSON.parse(entry[3]); desired=JSON.parse(entry[4]);
    check_(desired.directorate===dir&&desired.operationId===op&&desired.payloadHash===hash,'AGENT_SCHEMA_ERROR','سجل العملية غير صالح');
    if(entry[5]==='COMMITTED')return {status:'success',agent:desired,idempotentReplay:true};
    check_(entry[5]==='PREPARED','OPERATION_CONFLICT','حالة عملية غير صالحة');
  } else {
    check_(!all.some(function(o){return o.operationId===op;}),'OPERATION_CONFLICT','معرف العملية مستخدم');
    check_((prior?prior.revision:0)===base,'REVISION_CONFLICT','تغير سجل الوكيل؛ أعد المزامنة');
    check_(!all.some(function(o){return o.agentId!==agentId&&v54AgentKey_(o.directorate,o.name)===v54AgentKey_(dir,name); }),'DUPLICATE_AGENT','وكيل بالاسم نفسه موجود');
    previous=prior?{agentId:prior.agentId,revision:prior.revision,payloadHash:prior.payloadHash,name:prior.name,addr:prior.addr,phone:prior.phone,phone2:prior.phone2,notes:prior.notes,coverage:prior.coverage,type:prior.type,status:prior.status}:null;
    desired={updatedAt:now_(),agentId:agentId||newId_('AGT'),directorate:dir,name:name,addr:addr,phone:phone,phone2:phone2,notes:notes,coverage:coverage,type:type,status:status,revision:base+1,operationId:op,payloadHash:hash};
    hr=hist.getLastRow()+1;write_(hist,hr,[op,dir,hash,JSON.stringify(previous),JSON.stringify(desired),'PREPARED',now_()]);
    SpreadsheetApp.flush();
  }
  var current=all.find(function(o){return o.agentId===desired.agentId;});
  if(!(current&&current.operationId===op&&current.payloadHash===hash&&current.revision===desired.revision)) {
    check_(previous?current&&current.revision===previous.revision&&current.payloadHash===previous.payloadHash&&current.directorate===dir:!current,'REVISION_CONFLICT','تغير سجل الوكيل؛ أعد المزامنة');
    check_(!all.some(function(o){return o.agentId!==desired.agentId&&v54AgentKey_(o.directorate,o.name)===v54AgentKey_(dir,name); }),'DUPLICATE_AGENT','وكيل بالاسم نفسه موجود');
    var row=current?rows_(sh,11).findIndex(function(r){return r[1]===desired.agentId;})+2:sh.getLastRow()+1;
    check_(row>=2,'AGENT_SCHEMA_ERROR','صف الوكيل مفقود');
    var v=V54_AGENT_HEADERS.concat(DISTRICT_AGENT_DETAILS_V1_).map(function(k){return desired[k];});
    ensureRow_(sh,row);sh.getRange(row,6).setNumberFormat('@');sh.getRange(row,12).setNumberFormat('@');write_(sh,row,v);SpreadsheetApp.flush();verifyWrittenRow_(sh,row,v,[],[]);
  }
  var verified=districtAgentRowsV1_(ss,s).rows.find(function(o){return o.agentId===desired.agentId;});
  check_(verified&&verified.operationId===op&&verified.payloadHash===hash&&verified.revision===desired.revision&&verified.name===desired.name&&String(verified.phone)===desired.phone&&verified.addr===desired.addr&&verified.type===desired.type&&verified.status===desired.status&&verified.phone2===desired.phone2&&verified.notes===desired.notes&&verified.coverage===desired.coverage,'READBACK_MISMATCH','لم يتأكد حفظ الوكيل');
  hist.getRange(hr,6).setValue('COMMITTED');SpreadsheetApp.flush();
  check_(hist.getRange(hr,6).getValue()==='COMMITTED','READBACK_MISMATCH','لم يتأكد تاريخ العملية');
  return {status:'success',agent:desired};
}
