// V3.3 candidate, opt-in, existing report row + operation journal only.
var V33_GAS_CONTRACT_='v33-gas-collaboration-v1';
var V33_GAS_ACTION_='gas_section_patch_v33';
function v33GasEnabled_(){return props_().getProperty('MOIT_V33_GAS_COLLAB_ENABLED')==='YES';}
function v33GasScope_(d,s){
 check_(v33GasEnabled_(),'FEATURE_DISABLED','مسار الغاز المشترك غير مفعل');
 var dir=dir_(d.directorate),dt=date_(d.visitDate);
 check_(s.role==='admin'||s.role==='directorate'&&s.dir===dir,'FORBIDDEN','مديرية غير مصرح بها');
 check_(dt<=day_(),'INVALID_DATE','تاريخ مستقبلي غير صالح');
 return {dir:dir,dt:dt,source:s.role==='admin'?'admin':'directorate'};
}
function v33GasOwn_(o,k){return Object.prototype.hasOwnProperty.call(o,k);}
function v33GasKeys_(o,allowed){check_(dict_(o)&&Object.keys(o).every(k=>allowed.includes(k)),'VALIDATION_ERROR','حقول غير مسموحة في طلب الغاز');}
function v33GasText_(v,max,required){check_(typeof v==='string'&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v)&&(!required||v.trim()),'VALIDATION_ERROR','حقل نصي غير صالح');return v.trim();}
function v33GasRowId_(rid,i,row){return 'G33L-'+computePayloadHash_({reportId:rid,index:i,row:row}).slice(0,40);}
function v33GasSnapshot_(old,dir,dt){
 var raw=old?old.r:null,extra=raw?json_(raw[26]||{},'object','extraDataJson'):{},rid=raw?text_(raw[22]):null,revision=raw?Number(raw[23])||1:0;
 check_(!raw||rid&&Number.isSafeInteger(revision)&&revision>=1,'SCHEMA_ERROR','هوية التقرير غير صالحة');
 var station=raw?text_(raw[20]):'',total=raw?num_(raw[7],'gasTotal',true):null,rows=raw?gas_(raw[21]||[]):[],observation=extra.observationStates?.gasTotal??null;
 // The legacy zero without an observation declaration is ambiguous, not a new empty report.
 var state=rows.length||station.trim()||total>0||total===0&&observation==='observedZero'?'FOUND':total===null?'NOT_FOUND_CONFIRMED':'UNKNOWN';
 var hash=computePayloadHash_({directorate:dir,visitDate:dt,reportId:rid,station:station,rows:rows,total:total,observation:observation});
 var seen=new Set();rows=rows.map((r,i)=>{var key=r.gasRowId||v33GasRowId_(rid,i,r);id_(key);check_(!seen.has(key),'SCHEMA_ERROR','معرف صف غاز مكرر');seen.add(key);return Object.assign({},r,{gasRowId:key});});
 return {contract:V33_GAS_CONTRACT_,directorate:dir,visitDate:dt,reportFound:!!raw,reportId:rid,revision:revision,gasFound:state==='UNKNOWN'?null:state==='FOUND',gasState:state,gasHash:hash,gasStation:station,gasRows:rows,gasTotal:total,observation:observation,authority:dict_(extra.opsGasAuthority)?extra.opsGasAuthority:null,metadata:dict_(extra.gasSectionV33)?extra.gasSectionV33:null};
}
function v33GasRead_(ss,d,s){
 v33GasKeys_(d,['action','directorate','visitDate','sessionToken']);var q=v33GasScope_(d,s);
 check_(!pending_(ss,q.dir,q.dt,''),'PENDING_OPERATION','استأنف العملية السابقة أولاً');
 return Object.assign({status:'success'},v33GasSnapshot_(reportRow_(ss,q.dir,q.dt),q.dir,q.dt));
}
function v33GasMeta_(oldExtra,source,op,rev,observation,existingGas){
 var prior=dict_(oldExtra.gasSectionV33)?oldExtra.gasSectionV33:null,authority=dict_(oldExtra.opsGasAuthority)?oldExtra.opsGasAuthority:null;
 return {createdBy:prior?prior.createdBy:authority?'admin':existingGas?'legacy_unknown':source,createdOperationId:prior?prior.createdOperationId:authority?authority.operationId:existingGas?null:op,createdRevision:prior?prior.createdRevision:authority?authority.revision:existingGas?null:rev,lastSource:source,lastOperationId:op,lastRevision:rev,observation:observation};
}
function v33GasAgentValidate_(ss,s,dir,row,cache){
 if(!v33GasOwn_(row,'agentId')||row.agentId===null||row.agentId===''){
  check_(!row.agentRevision&&!row.agentType,'VALIDATION_ERROR','هوية وكيل غير مكتملة');delete row.agentId;delete row.agentRevision;delete row.agentType;return;
 }
 id_(row.agentId);check_(Number.isSafeInteger(row.agentRevision)&&row.agentRevision>0,'VALIDATION_ERROR','مراجعة الوكيل مطلوبة');
 var registry=cache.registry||(cache.registry=districtAgentRowsV1_(ss,s));check_(registry.enabled&&Array.isArray(registry.rows),'REGISTRY_UNAVAILABLE','تعذر تأكيد السجل المركزي');
 var matches=registry.rows.filter(a=>a.agentId===row.agentId&&a.directorate===dir);
 check_(matches.length===1&&matches[0].status==='ACTIVE'&&matches[0].revision===row.agentRevision&&text_(matches[0].name).trim()===row.agent,'AGENT_CONFLICT','هوية الوكيل أو مراجعته تغيرت؛ أعد الاختيار');
 check_(matches[0].type==='agent'||matches[0].type==='showroom','AGENT_CONFLICT','تصنيف الوكيل غير صالح');
 check_(!row.agentType||row.agentType===matches[0].type,'AGENT_CONFLICT','تصنيف الوكيل غير مطابق');row.agentType=matches[0].type;
}
function v33GasFields_(obj,adding){
 var keys=['loc','phone','qty','status','notes'];if(adding)keys=keys.concat(['agent','agentId','agentRevision','agentType']);
 v33GasKeys_(obj,keys);var result={};
 Object.keys(obj).forEach(k=>{
  if(k==='qty'){result.qty=num_(obj.qty,'كمية الغاز',true);return;}
  if(k==='agentId'||k==='agentRevision'||k==='agentType'){result[k]=obj[k];return;}
  result[k]=v33GasText_(obj[k],k==='phone'?60:k==='notes'?1000:300,k==='agent'||k==='status');
 });
 if(v33GasOwn_(result,'status'))check_(['صرف طبيعي','موقف','تغطية مربع وكيل','معرض الشركة'].includes(result.status),'VALIDATION_ERROR','حالة غاز غير معتمدة');
 if(adding){check_(result.agent&&result.status&&v33GasOwn_(result,'qty'),'VALIDATION_ERROR','اسم وحالة وكمية صريحة أو غير مرصودة مطلوبة');['loc','phone','notes'].forEach(k=>{if(!v33GasOwn_(result,k))result[k]='';});}
 else check_(Object.keys(result).length>0,'VALIDATION_ERROR','لا توجد حقول تعديل');
 return result;
}
function v33GasPatch_(ss,d,s){
 var q=v33GasScope_(d,s),dir=q.dir,dt=q.dt,op=id_(d.operationId);
 v33GasKeys_(d,['action','directorate','visitDate','sessionToken','operationId','baseRevision','baseReportId','baseGasHash','intent','changes','gasStation','confirmNoDistribution','reason']);
 check_(Number.isSafeInteger(d.baseRevision)&&d.baseRevision>=0,'REVISION_REQUIRED','يلزم إصدار أساس صحيح');
 check_(d.baseReportId===null||typeof d.baseReportId==='string'&&id_(d.baseReportId),'INVALID_ID','معرف التقرير غير صالح');
 check_(typeof d.baseGasHash==='string'&&/^[a-f0-9]{64}$/.test(d.baseGasHash),'VALIDATION_ERROR','بصمة الكشف مطلوبة');
 check_(['create','edit'].includes(d.intent)&&Array.isArray(d.changes)&&d.changes.length<=1000&&typeof d.confirmNoDistribution==='boolean','VALIDATION_ERROR','قصد التعديل والعمليات مطلوبة');
 var canonical={action:V33_GAS_ACTION_,directorate:dir,visitDate:dt,source:q.source,baseRevision:d.baseRevision,baseReportId:d.baseReportId,baseGasHash:d.baseGasHash,intent:d.intent,changes:[],confirmNoDistribution:d.confirmNoDistribution,reason:v33GasText_(d.reason,300,true)};
 if(v33GasOwn_(d,'gasStation'))canonical.gasStation=v33GasText_(d.gasStation,300,false);
 var touched=new Set();d.changes.forEach(ch=>{
  v33GasKeys_(ch,['kind','rowId','fields']);check_(['add','update','remove'].includes(ch.kind),'VALIDATION_ERROR','نوع عملية صف غير صالح');
  if(ch.kind==='add'){check_(!v33GasOwn_(ch,'rowId'),'VALIDATION_ERROR','معرف الصف الجديد يخصصه الخادم');canonical.changes.push({kind:'add',fields:v33GasFields_(ch.fields,true)});return;}
  var rowId=id_(ch.rowId);check_(!touched.has(rowId),'VALIDATION_ERROR','تعديل مكرر لنفس الصف');touched.add(rowId);
  if(ch.kind==='update')canonical.changes.push({kind:'update',rowId:rowId,fields:v33GasFields_(ch.fields,false)});
  else{check_(!v33GasOwn_(ch,'fields'),'VALIDATION_ERROR','الحذف يستهدف معرف صف فقط');canonical.changes.push({kind:'remove',rowId:rowId});}
 });
 check_(canonical.changes.length||v33GasOwn_(canonical,'gasStation')||canonical.confirmNoDistribution,'VALIDATION_ERROR','لا توجد تغييرات');
 var hash=computePayloadHash_(canonical),j=jFind_(ss,op),old=reportRow_(ss,dir,dt),isNew=!j;
 if(j){
  check_(j.action===V33_GAS_ACTION_&&j.dir===dir&&j.date===dt&&j.hash===hash&&j.state!=='CANCELLED','OPERATION_CONFLICT','محتوى العملية غير مطابق');
  if(j.state==='COMMITTED')return replay_(j);
  // Same logical operation after lost response/readback failure. The existing
  // row hash + metadata are checked, with a native readback verification.
  if(old&&old.r[24]===op){
   var applied=v33GasSnapshot_(old,dir,dt);
   check_(old.r[22]===j.reportId&&Number(old.r[23])===j.revision&&old.r[25]===hash&&applied.metadata?.lastOperationId===op&&applied.metadata?.lastSource===q.source&&applied.metadata?.resultHash===computePayloadHash_({station:applied.gasStation,rows:applied.gasRows,total:applied.gasTotal,observation:applied.observation}),'READBACK_MISMATCH','تعذر التحقق من نتيجة العملية المعلقة');
   verifyWrittenRow_(sheet_(ss,SHEET_REPORTS),old.row,old.r,[2],[16,21,26]);
   return complete_(ss,j,s,{mode:j.revision===1?'inserted':'updated',section:'gas',contract:V33_GAS_CONTRACT_,gasHash:applied.gasHash,gasTotal:applied.gasTotal,observation:applied.observation,evidenceSavedCount:0});
  }
 }
 check_(!pending_(ss,dir,dt,op),'PENDING_OPERATION','استأنف العملية السابقة أولاً');
 var snap=v33GasSnapshot_(old,dir,dt);
 check_(snap.gasState!=='UNKNOWN','GAS_STATE_UNKNOWN','لا يمكن إثبات حالة الرصد القديمة');
 if(canonical.intent==='create')check_(!snap.gasFound,'GAS_ALREADY_EXISTS','يوجد كشف غاز لهذا التاريخ؛ حمّل الكشف الحالي وعدل البيانات المطلوبة فقط');
 else check_(snap.gasFound,'GAS_NOT_FOUND','يلزم تحميل كشف موجود');
 check_(canonical.baseRevision===snap.revision&&canonical.baseReportId===snap.reportId&&canonical.baseGasHash===snap.gasHash,'REVISION_CONFLICT','تغير التقرير أو كشف الغاز؛ حمّل الأحدث وراجع التغييرات');
 var next=snap.gasRows.map(r=>Object.assign({},r)),index=new Map(next.map(r=>[r.gasRowId,r])),audit=[],cache={};
 canonical.changes.forEach((ch,i)=>{
  if(ch.kind==='add'){
   var row=Object.assign({},ch.fields);v33GasAgentValidate_(ss,s,dir,row,cache);
   if(row.agentType==='showroom')check_(!next.some(x=>x.agentId===row.agentId),'AGENT_CONFLICT','المعرض موجود في الكشف');
   row.gasRowId='G33N-'+computePayloadHash_({op:op,index:i}).slice(0,40);check_(!index.has(row.gasRowId),'OPERATION_CONFLICT','معرف صف مكرر');index.set(row.gasRowId,row);next.push(row);
   audit.push({kind:'add',rowId:row.gasRowId,qty:[null,row.qty],fields:Object.keys(ch.fields)});return;
  }
  var current=index.get(ch.rowId);check_(!!current,'ROW_CONFLICT','صف التوزيع غير موجود في الكشف المحمل');
  if(ch.kind==='remove'){next=next.filter(r=>r.gasRowId!==ch.rowId);index.delete(ch.rowId);audit.push({kind:'remove',rowId:ch.rowId,qty:[current.qty,null]});return;}
  var before=current.qty;Object.assign(current,ch.fields);audit.push({kind:'update',rowId:ch.rowId,qty:[before,current.qty],fields:Object.keys(ch.fields)});
 });
 check_(next.length<=500,'LIMIT','عدد صفوف الغاز يتجاوز الحد');
 var station=v33GasOwn_(canonical,'gasStation')?canonical.gasStation:snap.gasStation;
 check_(next.length===0?canonical.confirmNoDistribution:!canonical.confirmNoDistribution,'CONFIRMATION_REQUIRED','عدم التوزيع يتطلب تأكيداً صريحاً وكشفاً بلا صفوف');
 check_(next.length===0||station.trim(),'VALIDATION_ERROR','المحطة مطلوبة');
 var known=0,missing=false;next.forEach(r=>{if(r.qty===null)missing=true;else{known+=r.qty;check_(Number.isSafeInteger(known),'TOTAL_MISMATCH','إجمالي الكميات يتجاوز الحد');}});
 var total=missing?null:known,observation=missing?'missing':total===0?'observedZero':'observed';
 var rid=snap.reportId||(j?j.reportId:newId_('REP')),revision=snap.revision+1;
 if(j){check_(j.reportId===rid&&j.revision===revision,'OPERATION_CONFLICT','تغير معرف أو مراجعة العملية');}
 var v=old?old.r.slice(0,27):[now_(),dir,dt].concat(NUM_FIELDS.map(()=>null),['','','','','{}','','','','','[]',rid,revision,op,hash,'{}']);
 check_(v.length===27,'SCHEMA_ERROR','بنية التقرير غير مطابقة');
 var extra=json_(v[26]||{},'object','extraDataJson');var meta=v33GasMeta_(extra,q.source,op,revision,observation,snap.gasFound);
 if(!dict_(extra.observationStates))extra.observationStates={};extra.observationStates.gasTotal=observation;
 meta.resultHash=computePayloadHash_({station:station,rows:next,total:total,observation:observation});extra.gasSectionV33=meta;
 if(q.source==='admin'&&!dict_(extra.opsGasAuthority))extra.opsGasAuthority={operationId:op,revision:revision};
 v[0]=now_();v[2]=dt;v[7]=total;v[20]=station;v[21]=safeJson_(next);v[22]=rid;v[23]=revision;v[24]=op;v[25]=hash;v[26]=safeJson_(extra);v.forEach(cell_);
 // Reuse the native journal, lock (doPost), readback and audit. The audit
 // contains row IDs, quantities, field names and hashes, not contact values.
 var auditDetail=safeJson_({operationId:op,visitDate:dt,source:q.source,beforeGasHash:snap.gasHash,afterRowsHash:computePayloadHash_(next),beforeTotal:snap.gasTotal,afterTotal:total,stationChanged:station!==snap.gasStation,reasonHash:computePayloadHash_({reason:canonical.reason}),changes:audit});
 if(isNew)j=startOp_(ss,op,V33_GAS_ACTION_,dir,dt,rid,revision,hash);
 v54AuditOnce_(ss,'v33_gas_change_intent',dir,s,auditDetail);
 prepareWrite_(ss,j);var sh=sheet_(ss,SHEET_REPORTS),target=old?old.row:sh.getLastRow()+1;ensureRow_(sh,target);sh.getRange(target,3).setNumberFormat('@');write_(sh,target,v);SpreadsheetApp.flush();verifyWrittenRow_(sh,target,v,[2],[16,21,26]);
 var after=v33GasSnapshot_({r:v,row:target},dir,dt);
 return complete_(ss,j,s,{mode:revision===1?'inserted':'updated',section:'gas',contract:V33_GAS_CONTRACT_,gasHash:after.gasHash,gasTotal:total,observation:observation,evidenceSavedCount:0});
}
function v33GasCompatibleIdentities_(requested,trusted){
 if(requested.length!==trusted.length)return false;
 return requested.every((r,i)=>['gasRowId','agentId','agentRevision','agentType'].every(k=>!v33GasOwn_(r,k)||r[k]===null||r[k]===''||r[k]===trusted[i][k]));
}

// Owner-run diagnostic from the project editor only. No doPost route,
// mutation, account IDs, deployment URLs, report data or contact values.
function verifyMoitV33ReadOnly(){
 var result={readOnly:true,contract:V33_GAS_CONTRACT_,sameSpreadsheet:false,schemaVerified:false,registryReady:false,publicChoices:false,businessFields:false,collaborationEnabled:false,readyForIsolatedChecks:false};
 try{
  var ss=getSS_();result.sameSpreadsheet=ss.getId()===SPREADSHEET_ID;
  if(!result.sameSpreadsheet)return result;
  schema_(ss);
  var sig=JSON.parse(props_().getProperty('V53_SCHEMA_SIGNATURE')||'{}');
  result.schemaVerified=[SHEET_REPORTS,SHEET_EVIDENCE].every(function(n){return Array.isArray(sig[n])&&sig[n].length>=BASE[n];});
  result.registryReady=!!gasAgentV2Enabled_(ss);
  result.publicChoices=result.registryReady&&props_().getProperty('GAS_AGENT_V3_PUBLIC_CHOICES_ENABLED')==='YES';
  result.businessFields=result.publicChoices&&props_().getProperty('GAS_AGENT_V3_PUBLIC_BUSINESS_CONTACTS_ENABLED')==='YES';
  result.collaborationEnabled=v33GasEnabled_();
  result.readyForIsolatedChecks=result.schemaVerified&&result.registryReady&&result.publicChoices&&result.businessFields&&result.collaborationEnabled;
 }catch(e){result.error='VERIFY_CONFIGURATION_OR_SCHEMA';}
 finally{Logger.log(JSON.stringify(result));}
 return result;
}
