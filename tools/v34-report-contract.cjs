'use strict';
// Pure reporting contracts; also embedded into the protected hosting transform.
function v34Reconcile(rows){
 const integer=x=>Number.isSafeInteger(x)&&x>=0;
 const sum=xs=>{if(!xs.length||!xs.every(Number.isSafeInteger))return null;const n=xs.reduce((a,b)=>a+b,0);return Number.isSafeInteger(n)?n:null;};
 const reports=rows.map(x=>{
  const declared=integer(x.declared)?x.declared:null,detail=integer(x.rawTotal)?x.rawTotal:null;
  const vals=Object.values(x.amounts||{}),observed=vals.filter(integer);
  const classified=observed.length&&vals.every(v=>v===null||integer(v))?sum(observed):null;
  const missing=Number.isSafeInteger(x.missing)?x.missing:null,unproven=Number.isSafeInteger(x.unprovenZeros)?x.unprovenZeros:null;
  const classificationDelta=detail===null||classified===null?null:detail-classified;
  const declaredDelta=declared===null||detail===null?null:declared-detail;
  return {date:x.date,dir:x.dir,reportId:x.reportId,declaredQty:declared,detailQty:detail,matchedQty:x.amounts?.matched??null,unresolvedQty:x.amounts?.unresolved??null,nonAgentQty:x.amounts?.nonAgent??null,missingQtyRows:missing,invalidQtyRows:Number.isSafeInteger(x.invalidQtyRows)?x.invalidQtyRows:null,unprovenZeroRows:unproven,placeholderRows:x.placeholderRows??null,classificationDelta,declaredDelta,classificationStatus:classificationDelta===null?'UNKNOWN':classificationDelta===0?'MATCH':'DIFFERENCE',declaredStatus:declaredDelta===null?'UNKNOWN':declaredDelta!==0?'DIFFERENCE':missing===0&&unproven===0?'MATCH':'PARTIAL'};
 });
 const aggregate=rs=>{
  const deltas=rs.map(x=>x.declaredDelta).filter(Number.isSafeInteger),differences=rs.filter(x=>x.declaredStatus==='DIFFERENCE').length,unknown=rs.filter(x=>['PARTIAL','UNKNOWN'].includes(x.declaredStatus)).length;
  const known=k=>sum(rs.map(x=>x[k]).filter(Number.isSafeInteger));
  return {declaredQty:known('declaredQty'),detailQty:known('detailQty'),matchedQty:known('matchedQty'),unresolvedQty:known('unresolvedQty'),nonAgentQty:known('nonAgentQty'),missingQtyRows:known('missingQtyRows'),invalidQtyRows:known('invalidQtyRows'),unprovenZeroRows:known('unprovenZeroRows'),placeholderRows:known('placeholderRows'),classificationDelta:known('classificationDelta'),declaredDelta:sum(deltas),absoluteDelta:sum(deltas.map(Math.abs)),differentReports:differences,unknownReports:unknown,comparableReports:deltas.length,totalReports:rs.length,declaredStatus:differences?'DIFFERENCE':!rs.length||unknown?'UNKNOWN':'MATCH',classificationStatus:rs.some(x=>x.classificationStatus==='DIFFERENCE')?'DIFFERENCE':!rs.length||rs.some(x=>x.classificationStatus==='UNKNOWN')?'UNKNOWN':'MATCH'};
 };
 return {reports,period:aggregate(reports),directorates:[...new Set(reports.map(x=>x.dir))].map(dir=>({dir,...aggregate(reports.filter(x=>x.dir===dir))}))};
}
function v34Coverage(meta,filters,today,sourceReady){
 const valid=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
 const from=filters.f||'',to=filters.t||today;
 const bounded=meta?.days!=='all',cutoff=valid(meta?.cutoff)?meta.cutoff:null;
 const asOf=typeof meta?.asOf==='string'?meta.asOf:null;
 const end=asOf&&/(?:Z|[+-]\\d{2}:\\d{2})$/i.test(asOf)&&Number.isFinite(Date.parse(asOf))?new Date(Date.parse(asOf)+3*3600000).toISOString().slice(0,10):null;
 const reasons=[];
 if(!sourceReady)reasons.push('لم يثبت تحديث مصدر التقارير في الجلسة الحالية');
 if(!valid(to)||from&&!valid(from)||from&&from>to||to>today)reasons.push('التواريخ غير صالحة أو خارج الفترة المتاحة');
 if(!meta||meta.truncated===true||!(meta.complete===true||meta.truncated===false))reasons.push('اكتمال استجابة المصدر غير مثبت');
 if(bounded&&(!cutoff||!from||from<cutoff))reasons.push('الفترة تتجاوز نطاق السحب المثبت؛ حمّل النطاق المطلوب من المزامنة');
 if(!end||to>end)reasons.push('نهاية نطاق المصدر غير مثبتة أو أقدم من المطلوب');
 return {complete:reasons.length===0,from,to,sourceFrom:bounded?cutoff:'كامل الأرشيف',sourceTo:end,asOf,reasons};
}
function v34Freeze(value){
 const copy=JSON.parse(JSON.stringify(value));
 const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
 return freeze(copy);
}
function v34Status(x){return ({MATCH:'متطابق',DIFFERENCE:'فرق يحتاج مراجعة',PARTIAL:'تغطية ناقصة',UNKNOWN:'غير قابل للتحقق'})[x]||'غير قابل للتحقق';}
module.exports={v34Reconcile,v34Coverage,v34Freeze,v34Status};
