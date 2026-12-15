// V3 shared source-station registry. All calls run within the existing script lock.
var GAS_STATION_REGISTRY_KEY_='GAS_SOURCE_STATIONS_V1';
function gasStationNameV1_(v){
  check_(typeof v==='string','VALIDATION_ERROR','اسم المحطة مطلوب');
  var n=v.normalize('NFKC').replace(/\s+/g,' ').trim();
  check_(n.length>=2&&n.length<=80&&!/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u206f<>]/.test(n)&&!/^[=+\-@]/.test(n),'VALIDATION_ERROR','اسم المحطة غير صالح');
  return n;
}
function gasStationKeyV1_(n){return n.normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/\s+/g,' ').trim().toLowerCase();}
function gasStationRegistryV1_(){
  var raw=props_().getProperty(GAS_STATION_REGISTRY_KEY_);
  if(!raw)return {revision:0,rows:['منشأة البريقة','محطة جعولة','محطة روان','محطة العريش','محطة بئر أحمد','إنماء','الحسوة','محطة أخرى'].map(function(name,i){return {id:'ST-BASE-'+(i+1),name:name,aliases:[],revision:1};})};
  var x;try{x=JSON.parse(raw);}catch(e){fail_('STATION_REGISTRY_CORRUPT','تعذر قراءة سجل المحطات');}
  check_(x&&Number.isSafeInteger(x.revision)&&x.revision>=0&&Array.isArray(x.rows)&&x.rows.length>=8,'STATION_REGISTRY_CORRUPT','سجل المحطات غير صالح');
  var ids=new Set(),keys=new Set();
  x.rows.forEach(function(r){check_(r&&typeof r.id==='string'&&/^ST-[A-Za-z0-9-]+$/.test(r.id)&&!ids.has(r.id)&&Number.isSafeInteger(r.revision)&&r.revision>=1&&Array.isArray(r.aliases),'STATION_REGISTRY_CORRUPT','هوية محطة غير صالحة');ids.add(r.id);
    [r.name].concat(r.aliases).forEach(function(n){var k=gasStationKeyV1_(gasStationNameV1_(n));check_(k&&!keys.has(k),'STATION_REGISTRY_CORRUPT','اسم محطة مكرر');keys.add(k);});});
  for(var i=1;i<=8;i++)check_(ids.has('ST-BASE-'+i),'STATION_REGISTRY_CORRUPT','محطة أصلية مفقودة');
  return x;
}
function gasStationReplyV1_(x,selected){return {status:'success',contract:'gas-source-stations-v1',revision:x.revision,rows:x.rows,selectedId:selected||null};}
function gasStationReadV1_(d){
  check_(Object.keys(d).every(function(k){return k==='action';}),'VALIDATION_ERROR','طلب قراءة غير صالح');
  return gasStationReplyV1_(gasStationRegistryV1_());
}
function gasStationWriteV1_(d,s){
  check_(s&&(s.role==='admin'||s.role==='directorate'),'FORBIDDEN','يلزم توثيق الجلسة');
  var add=d.action==='gas_station_add_v1',rename=d.action==='gas_station_rename_v1';
  check_(add||rename,'UNKNOWN_ACTION','الحذف غير مسموح');
  check_(!rename||s.role==='admin','FORBIDDEN','تعديل الاسم متاح لغرفة العمليات فقط');
  if(s.role==='directorate')check_(dir_(d.directorate)===s.dir,'FORBIDDEN','مديرية غير مصرح بها');
  var name=gasStationNameV1_(d.name),key=gasStationKeyV1_(name),x=gasStationRegistryV1_();
  check_(key,'VALIDATION_ERROR','اسم المحطة غير صالح');
  var match=x.rows.find(function(r){return [r.name].concat(r.aliases).some(function(n){return gasStationKeyV1_(n)===key;});});
  var row;
  if(add){
    if(match)return gasStationReplyV1_(x,match.id);
    row={id:newId_('ST'),name:name,aliases:[],revision:1};x.rows.push(row);
  }else{
    row=x.rows.find(function(r){return r.id===d.stationId;});
    check_(row,'STATION_NOT_FOUND','المحطة غير موجودة');
    if(row.name===name)return gasStationReplyV1_(x,row.id);
    check_(Number.isSafeInteger(d.baseRevision)&&d.baseRevision===row.revision,'REVISION_CONFLICT','تم تعديل المحطة؛ حدّث القائمة');
    check_(!match||match.id===row.id,'STATION_NAME_CONFLICT','الاسم مرتبط بمحطة أخرى');
    // Keep historical names reserved forever; allow returning to a former name.
    var previous=row.name;
    row.aliases=row.aliases.filter(function(n){return gasStationKeyV1_(n)!==key;});
    if(gasStationKeyV1_(previous)!==key)row.aliases.push(previous);
    row.name=name;row.revision++;
  }
  x.revision++;
  var payload=JSON.stringify(x);
  check_(Utilities.newBlob(payload).getBytes().length<=8000,'STATION_REGISTRY_LIMIT','بلغ سجل المحطات حد التخزين الآمن؛ يلزم توسعة معتمدة');
  props_().setProperty(GAS_STATION_REGISTRY_KEY_,payload);
  return gasStationReplyV1_(x,row.id);
}
