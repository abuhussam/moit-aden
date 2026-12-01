/* MOIT v54.7 client admission adapter. No provider credentials or direct provider calls. */
(function(root){
'use strict';
const error=(code,message,unknown=false)=>Object.assign(new Error(message||code),{code,executionUnknown:unknown});
const privateText=value=>/(?:\+?967[\s-]*)?7[01378](?:[\s-]*\d){7}(?!\d)|رقم الهوية|الرقم الوطني|سري للغاية|بيانات شخصية/.test(String(value||'').normalize('NFKC').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا'));
function create({post,clock=Date.now,uuid=()=>root.crypto.randomUUID(),sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
  const caps=new Map();
  async function capabilities(session,current,scope=''){
    if(!session||!current())throw error('AUTH_REQUIRED','يلزم توثيق الجلسة');
    const key=session+'|'+scope,old=caps.get(key);
    if(old&&old.until>clock())return old.promise;
    const promise=(async()=>{
      const r=await post({action:'ai_capabilities_v547'},8000);
      if(!current())throw error('CANCELLED','تغيرت الجلسة');
      if(r?.code==='UNKNOWN_ACTION')return false;
      if(r?.status==='success'&&r.contract==='v54.7'&&typeof r.enabled==='boolean')return r.enabled;
      throw error(r?.code||'AI_CAPABILITY_UNKNOWN','تعذر التحقق من عقد الجدولة؛ لم يرسل طلب توليد');
    })();
    caps.set(key,{until:clock()+10000,promise});while(caps.size>12)caps.delete(caps.keys().next().value);
    try{return await promise;}catch(e){if(caps.get(key)?.promise===promise)caps.delete(key);throw e;}
  }
  async function run(payload,opt){
    const {session,current,sameSession=current,scope='',legacy,attest=()=>false,onState=()=>{},onCapacity=()=>{}}=opt;
    const strict=await capabilities(session,current,scope);
    if(!current())throw error('CANCELLED','ألغيت المهمة');
    if(!strict)return legacy();
    if(!await attest()||!current())throw error('PRIVACY_REQUIRED','يلزم مصدر عام منقح ومصرح به');
    const id='AI-'+clock()+'-'+uuid(),end=clock()+Math.min(115000,Math.max(3000,opt.timeoutMs||65000));
    const envelope={...payload,aiRequestId:id,aiDataClass:'PUBLIC_REDACTED',aiPrivacyConfirmed:true};
    const matches=r=>r&&r.aiRequestId===id&&(r.aiJobId==null||r.aiJobId===envelope.aiJobId)&&(r.aiPageId==null||r.aiPageId===envelope.aiPageId);
    let sent=false,statusOnly=false;
    const cancel=async()=>{if(sent&&sameSession())try{await post({action:'ai_cancel_v547',aiRequestId:id},4000);}catch(_){}};
    const guard=async()=>{if(!current()){await cancel();throw error('CANCELLED','ألغيت المهمة؛ قد يستمر الطلب المقبول',sent);}};
    try{
      while(clock()<end-500){
        await guard();let r;
        const action=statusOnly?{action:'ai_status_v547',aiRequestId:id}:envelope;
        if(!statusOnly)sent=true;
        try{r=await post(action,Math.min(statusOnly?8000:30000,end-clock()));}
        catch(_){if(statusOnly)throw error('AI_RESULT_UNKNOWN','تعذر استعلام حالة الطلب؛ لا تعِد التوليد',true);statusOnly=true;onState('OUTCOME_UNKNOWN');continue;}
        await guard();
        if(statusOnly){
          if(r?.status!=='success'||!matches(r))throw error('AI_RESULT_UNKNOWN','تعذر التحقق من حالة الطلب',true);
          if(r.state==='COMPLETED'&&matches(r.result))r=r.result;
          else if(r.state==='RUNNING'){onState('RUNNING');await sleep(Math.min(1500,Math.max(0,end-clock())));continue;}
          else throw error('AI_RESULT_UNKNOWN','نتيجة الطلب غير مؤكدة أو غير متاحة؛ لا تعِد الإرسال',true);
        }
        if(!matches(r)){
          if(r?.status==='error'&&['OCR_PRIVACY_REQUIRED','AI_POLICY_UNVERIFIED','AI_FEATURE_OFF','AUTH_REQUIRED','FORBIDDEN','AI_REQUEST_EXPIRED_OR_LEGACY'].includes(r.code))throw error(r.code,r.error);
          throw error('AI_RESULT_UNKNOWN','هوية الرد غير مطابقة؛ لا تعِد التوليد',true);
        }
        if(r.ocrQuotaVerified===true&&Number.isSafeInteger(r.ocrWorkerLimit)&&r.ocrWorkerLimit>=1&&r.ocrWorkerLimit<=9)onCapacity(r.ocrWorkerLimit);
        if(r.status==='success'&&typeof r.text==='string'&&r.text){onState('COMPLETED');return r;}
        if(r.code==='AI_IN_PROGRESS'){statusOnly=true;onState('RUNNING');continue;}
        if(!statusOnly&&r.code==='AI_QUEUE_BUSY'&&r.retrySafe===true){
          const hint=r.retryAfterMs;
          if(typeof hint!=='number'||!Number.isFinite(hint)||hint<0||clock()+Math.max(1000,hint)>=end-500)break;
          onState('QUEUED');await sleep(Math.max(1000,hint));continue;
        }
        throw error(r.code||'AI_RESULT_UNKNOWN',r.error||'تعذر إكمال التحليل',/UNKNOWN|NETWORK|HTTP_ERROR/.test(r.code||''));
      }
      await cancel();throw error('AI_RESULT_UNKNOWN','انتهت نافذة الطلب؛ لم يُعَد توليده بهوية جديدة',sent);
    }catch(e){if(e.code!=='CANCELLED'&&sent&&!statusOnly&&sameSession()&&e.code!=='AI_RESULT_UNKNOWN')await cancel();throw e;}
  }
  return {capabilities,run};
}
async function pages(items,work,current,capacity){
  let next=0;const active=new Set();
  try{while(current()&&(next<items.length||active.size)){
    const raw=capacity(),limit=Number.isSafeInteger(raw)?Math.max(1,Math.min(9,raw)):1;
    while(current()&&next<items.length&&active.size<limit){const p=items[next++];let task;task=Promise.resolve().then(()=>work(p)).finally(()=>active.delete(task));active.add(task);}
    if(!active.size)break;await Promise.race(active);
  }}finally{await Promise.allSettled(active);}
}
root.MoitAi547=Object.freeze({create,pages,privateText});
})(typeof globalThis!=='undefined'?globalThis:window);
