/* MOIT v54.7 client admission adapter. No provider credentials or direct provider calls. */
(function(root){
'use strict';
const error=(code,message,unknown=false)=>Object.assign(new Error(message||code),{code,executionUnknown:unknown});
const privateText=value=>/(?:\+?967[\s-]*)?7[01378](?:[\s-]*\d){7}(?!\d)|رقم الهوية|الرقم الوطني|سري للغاية|بيانات شخصية/.test(String(value||'').normalize('NFKC').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا'));
function create({post,clock=Date.now,uuid=()=>root.crypto.randomUUID(),sleep=ms=>new Promise(r=>setTimeout(r,ms))}){
  const caps=new Map();
  async function capabilities(session,current,scope=''){
    if(!session||!current())throw error('AUTH_REQUIRED','يلزم توثيق الجلسة');
    const key=JSON.stringify([session,scope]),old=caps.get(key);
    if(old&&(old.pending||old.until>clock())){const value=await old.promise;if(!current())throw error('CANCELLED','تغيرت الجلسة');return value;}
    const promise=(async()=>{
      const r=await post({action:'ai_capabilities_v547'},8000);
      if(!current())throw error('CANCELLED','تغيرت الجلسة');
      // The exact v54.2 dispatcher rejects unknown directorate actions at its admin-only gate.
      if(r?.code==='UNKNOWN_ACTION'||scope&&scope!=='ADMIN'&&r?.code==='FORBIDDEN'&&r.error==='يتطلب تصريح غرفة العمليات')return false;
      if(r?.status==='success'&&r.contract==='v54.7'&&typeof r.enabled==='boolean')return r.enabled;
      throw error(r?.code||'AI_CAPABILITY_UNKNOWN','تعذر التحقق من عقد الجدولة؛ لم يرسل طلب توليد');
    })();
    const entry={pending:true,until:0,promise};caps.set(key,entry);for(const [k,v] of caps){if(caps.size<=12)break;if(!v.pending)caps.delete(k);}
    try{const value=await promise;entry.pending=false;entry.until=clock()+10000;return value;}catch(e){if(caps.get(key)===entry)caps.delete(key);throw e;}
  }
  async function run(payload,opt){
    const began=clock(),m={route:'capability',capabilityMs:null,roundTripMs:0,waitMs:0,networkCalls:0,code:'UNKNOWN',serverMetrics:null,serverWallMs:null,providerCalls:null,generationCalls:null,ocrCacheHit:null,model:null};
    const elapsed=t=>Math.max(0,clock()-t);
    const transport=async(d,ms)=>{const t=clock();m.networkCalls++;try{return await post(d,ms);}finally{m.roundTripMs+=elapsed(t);}};
    const pause=async(ms)=>{const t=clock();try{await sleep(ms);}finally{m.waitMs+=elapsed(t);}};
    const safeNum=x=>Number.isFinite(x)&&x>=0?x:null;
    const capture=r=>{m.serverMetrics=Object.fromEntries(['authMs','inputParseMs','lockMs','discoveryMs','geminiMs','parseMs','backoffMs','estimatedTokens','generationCalls','discoveryCalls'].map(k=>[k,safeNum(r.metrics?.[k])]));m.serverWallMs=safeNum(r.serverWallMs);m.providerCalls=safeNum(r.providerCalls);m.generationCalls=safeNum(r.metrics?.generationCalls);m.ocrCacheHit=typeof r.ocrCacheHit==='boolean'?r.ocrCacheHit:null;m.model=typeof r.model==='string'&&/^gemini-[A-Za-z0-9._-]{1,80}$/.test(r.model)?r.model:null;};
    try{
      const result=await runCore(payload,opt,m,transport,pause,capture);
      m.code=m.route==='legacy'?'LEGACY_HANDOFF':'SUCCESS';return result;
    }catch(e){m.code=typeof e?.code==='string'&&/^[A-Z_]{3,60}$/.test(e.code)?e.code:'NETWORK_OR_RESPONSE_ERROR';throw e;}
    finally{m.elapsedMs=elapsed(began);if((opt.sameSession||opt.current)()&&opt.current()){try{opt.onMetrics?.(Object.freeze(m));}catch(_){/* telemetry never changes request result */}}}
  }
  async function runCore(payload,opt,m,transport,pause,capture){
    const {session,current,sameSession=current,scope='',legacy,attest=()=>false,onState=()=>{},onCapacity=()=>{}}=opt;
    const capStart=clock();let strict;try{strict=await capabilities(session,sameSession,scope);}finally{m.capabilityMs=Math.max(0,clock()-capStart);}
    m.route=strict?'strict':'legacy';
    if(!current())throw error('CANCELLED','ألغيت المهمة');
    if(!strict)return legacy();
    if(!await attest()||!current())throw error('PRIVACY_REQUIRED','يلزم مصدر عام منقح ومصرح به');
    const issued=clock(),id='AI-'+issued+'-'+uuid(),end=issued+Math.min(115000,Math.max(3000,Number.isFinite(opt.timeoutMs)?Math.trunc(opt.timeoutMs):65000));
    const envelope={...payload,aiRequestId:id,aiDeadlineAt:end,aiDataClass:'PUBLIC_REDACTED',aiPrivacyConfirmed:true};
    const matches=r=>r&&r.aiRequestId===id&&(r.aiJobId==null||r.aiJobId===envelope.aiJobId)&&(r.aiPageId==null||r.aiPageId===envelope.aiPageId);
    const matchesResult=r=>matches(r)&&(r.aiJobId??null)===(envelope.aiJobId??null)&&(r.aiPageId??null)===(envelope.aiPageId??null);
    let sent=false,statusOnly=false;
    const cancel=async()=>{if(sent&&sameSession())try{await transport({action:'ai_cancel_v547',aiRequestId:id},4000);}catch(_){}};
    const guard=async()=>{if(!current()){await cancel();throw error('CANCELLED','ألغيت المهمة؛ قد يستمر الطلب المقبول',sent);}};
    try{
      while(clock()<end-500){
        await guard();let r;
        const action=statusOnly?{action:'ai_status_v547',aiRequestId:id}:envelope;
        if(!statusOnly)sent=true;
        try{r=await transport(action,Math.min(statusOnly?8000:30000,end-clock()));}
        catch(_){if(statusOnly)throw error('AI_RESULT_UNKNOWN','تعذر استعلام حالة الطلب؛ لا تعِد التوليد',true);statusOnly=true;onState('OUTCOME_UNKNOWN');continue;}
        await guard();
        if(statusOnly){
          if(r?.status!=='success'||!matches(r))throw error('AI_RESULT_UNKNOWN','تعذر التحقق من حالة الطلب',true);
          if(r.state==='COMPLETED'&&matchesResult(r.result))r=r.result;
          else if(r.state==='RUNNING'){onState('RUNNING');await pause(Math.min(1500,Math.max(0,end-clock())));continue;}
          else throw error('AI_RESULT_UNKNOWN','نتيجة الطلب غير مؤكدة أو غير متاحة؛ لا تعِد الإرسال',true);
        }
        if(!matches(r)){
          if(r?.status==='error'&&['OCR_PRIVACY_REQUIRED','AI_POLICY_UNVERIFIED','AI_FEATURE_OFF','AUTH_REQUIRED','FORBIDDEN','AI_REQUEST_EXPIRED_OR_LEGACY','AI_DEADLINE'].includes(r.code))throw error(r.code,r.error);
          throw error('AI_RESULT_UNKNOWN','هوية الرد غير مطابقة؛ لا تعِد التوليد',true);
        }
        // The provider may have accepted the request even when the code claims retry safety.
        if(r.executionUnknown===true){capture(r);throw error('AI_RESULT_UNKNOWN','نتيجة الطلب غير مؤكدة؛ لا تعِد التوليد',true);}
        if(r.ocrQuotaVerified===true&&Number.isSafeInteger(r.ocrWorkerLimit)&&r.ocrWorkerLimit>=1&&r.ocrWorkerLimit<=9)onCapacity(r.ocrWorkerLimit);
        if(r.status==='success'&&typeof r.text==='string'&&r.text){if(!matchesResult(r))throw error('AI_RESULT_UNKNOWN','هوية الصفحة أو المهمة غير مطابقة',true);capture(r);onState('COMPLETED');return r;}
        if(r.code==='AI_IN_PROGRESS'){statusOnly=true;onState('RUNNING');continue;}
        if(!statusOnly&&r.code==='AI_QUEUE_BUSY'&&r.retrySafe===true){
          const hint=r.retryAfterMs;
          if(typeof hint!=='number'||!Number.isFinite(hint)||hint<0||clock()+Math.max(1000,hint)>=end-500)break;
          onState('QUEUED');await pause(Math.max(1000,hint));continue;
        }
        capture(r);throw error(r.code||'AI_RESULT_UNKNOWN',r.error||'تعذر إكمال التحليل',/UNKNOWN|NETWORK|HTTP_ERROR|TIMEOUT/.test(r.code||''));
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

// Page-scoped PDF preparation for the operations gas importer. All pages or a visible error.
async function prepareGasPdf(pdf,current,ops={},makeCanvas=()=>document.createElement('canvas')){
  const out=[];let bytes=0;
  try{
    if(!Number.isSafeInteger(pdf.numPages)||pdf.numPages<1||pdf.numPages>30)throw error('PDF_PAGE_LIMIT','الحد من صفحة واحدة إلى 30 صفحة دون اقتطاع');
    const rasterOps=Object.keys(ops).filter(k=>/paint.*(?:Image|Jpeg)/.test(k)).map(k=>ops[k]);
    for(let n=1;n<=pdf.numPages;n++){
      if(!current())throw error('CANCELLED');
      const page=await pdf.getPage(n);let canvas=null;
      try{
        let text='',textRows=[],hasRaster=true;
        try{
          const tc=await page.getTextContent(),rows=new Map();
          for(const it of tc.items||[]){const s=String(it.str||'').trim();if(!s)continue;const y=Math.round(it.transform[5]/5)*5;if(!rows.has(y))rows.set(y,[]);rows.get(y).push({x:it.transform[4],s});}
          textRows=Array.from(rows.keys()).sort((a,b)=>b-a).map(y=>rows.get(y).sort((a,b)=>b.x-a.x));
          text=textRows.map(row=>row.map(it=>it.s).join(' | ')).join('\n');
          const list=await page.getOperatorList();hasRaster=!rasterOps.length||!Array.isArray(list.fnArray)&&!ArrayBuffer.isView(list.fnArray)||Array.from(list.fnArray).some(x=>rasterOps.includes(x));
        }catch(_){hasRaster=true;}
        if(!current())throw error('CANCELLED');
        const vp0=page.getViewport({scale:1}),scale=Math.min(2,1700/Math.max(vp0.width,vp0.height)),vp=page.getViewport({scale});
        if(!Number.isFinite(scale)||scale<=0)throw error('PDF_PAGE_INVALID','أبعاد صفحة غير صالحة');
        canvas=makeCanvas();canvas.width=Math.max(1,Math.round(vp.width));canvas.height=Math.max(1,Math.round(vp.height));
        await page.render({canvasContext:canvas.getContext('2d'),viewport:vp}).promise;
        if(!current())throw error('CANCELLED');
        const dataUrl=canvas.toDataURL('image/jpeg',.88),base64=dataUrl.split(',')[1];
        if(!base64)throw error('PDF_PAGE_INVALID','تعذر تحويل الصفحة إلى صورة');
        bytes+=base64.length;if(bytes>16*1024*1024)throw error('PDF_SIZE_LIMIT','قسّم الكشف إلى دفعات أصغر؛ لم تُحذف أي صفحة');
        const route=!hasRaster&&!page.rotate&&text.length>=60&&/(?:اسم\s+(?:المسوق|الوكيل)|المعرض)/.test(text)&&/(?:الكمية|عدد\s+الأسطوانات)/.test(text)?'text':'vision';
        out.push({id:n,text,textRows,base64,mime:'image/jpeg',route,result:null,blocked:false});
      }finally{if(canvas){canvas.width=0;canvas.height=0;}page.cleanup?.();}
    }
    return out;
  }finally{await pdf.destroy?.();}
}

// Only recognized, complete coordinate tables qualify for a local result; uncertainty falls back to review.
function localGasPage(p){
  if(p.route!=='text'||!Array.isArray(p.textRows)||!p.textRows.length||p.textRows.length>800)return null;
  const digits=s=>String(s??'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
  const norm=s=>digits(s).normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/\s+/g,' ').trim();
  const aliases={agent:['اسم الوكيل','اسم المسوق','اسم المعرض'],qty:['الكميه','عدد الاسطوانات','كميه الغاز'],loc:['العنوان','الموقع','المنطقه'],phone:['رقم الجوال','الهاتف','رقم الهاتف'],status:['الحاله','حاله الصرف'],notes:['ملاحظات','الملاحظات'],serial:['م','مسلسل','الرقم']};
  const header=s=>Object.keys(aliases).find(k=>aliases[k].includes(norm(s)))||'';
  const integer=s=>{let t=digits(s).trim().replace(/[٬،]/g,',');if(/^\d{1,3}(,\d{3})+$/.test(t))t=t.replace(/,/g,'');if(!/^\d+$/.test(t))return null;const n=Number(t);return Number.isSafeInteger(n)&&n>=0?n:null;};
  const result={directorate:'',visitDate:'',station:'',rows:[]};let cols=null,declaredTotal=null,sum=0;
  const dirNames=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'];
  for(const row of p.textRows){
    if(!row.length)continue;
    if(row.some(c=>typeof c.s!=='string'||!Number.isFinite(c.x)))return null;
    const hs=row.map(c=>({x:c.x,k:header(c.s)})),keys=hs.map(c=>c.k);
    if(keys.includes('agent')&&keys.includes('qty')){
      if(cols||keys.some(k=>!k)||new Set(keys).size!==keys.length||hs.some((c,i)=>i&&Math.abs(c.x-hs[i-1].x)<12))return null;
      cols=hs;continue;
    }
    if(!cols&&row.length===1){
      const raw=row[0].s.trim(),t=norm(raw);
      if(/^(الجمهوريه اليمنيه|وزاره الصناعه والتجاره|الشركه اليمنيه للغاز|كشف توزيع الغاز|كشف صرف الغاز)$/.test(t))continue;
      const d=/^مديريه\s*[:：]?\s*(.+)$/.exec(t);if(d){const found=dirNames.find(x=>norm(x)===d[1]);if(!found||result.directorate&&result.directorate!==found)return null;result.directorate=found;continue;}
      const dt=/^التاريخ\s*[:：]?\s*(\d{4}-\d{2}-\d{2})$/.exec(t);if(dt){const date=new Date(dt[1]+'T00:00:00Z');if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==dt[1]||result.visitDate&&result.visitDate!==dt[1])return null;result.visitDate=dt[1];continue;}
      const st=/^(?:محطه|منشاه)\s*[:：]?\s*(البريقه|جعوله|العريش|بئر احمد)$/.exec(t);if(st){const station=({'البريقه':'منشأة البريقة','جعوله':'جعولة','العريش':'العريش','بئر احمد':'بئر أحمد'})[st[1]];if(result.station&&result.station!==station)return null;result.station=station;continue;}
    }
    if(!cols||declaredTotal!==null)return null;
    if(row.length===2&&row.some(c=>/^(الاجمالي|المجموع)$/.test(norm(c.s)))){
      const totalCell=row.find(c=>! /^(الاجمالي|المجموع)$/.test(norm(c.s)));declaredTotal=integer(totalCell?.s);if(declaredTotal===null)return null;continue;
    }
    const cells={};
    for(const c of row){const ds=cols.map(h=>Math.abs(h.x-c.x)),min=Math.min(...ds),i=ds.indexOf(min);if(min>18||ds.filter(n=>n===min).length!==1||Object.hasOwn(cells,cols[i].k))return null;cells[cols[i].k]=c.s.trim();}
    if(!cells.agent||!Object.hasOwn(cells,'qty')||cells.serial!=null&&integer(cells.serial)===null)return null;
    const qty=integer(cells.qty);if(qty===null)return null;
    const statusRaw=norm(cells.status||'');const status=['صرف طبيعي','موقف','تغطية مربع وكيل','معرض الشركة'].find(x=>norm(x)===statusRaw)||'غير محدد';
    if(cells.status&&status==='غير محدد')return null;
    sum+=qty;if(!Number.isSafeInteger(sum))return null;
    result.rows.push({agent:cells.agent,qty,loc:cells.loc||'',phone:cells.phone||'',status,notes:cells.notes||''});
  }
  if(!cols||!result.rows.length||declaredTotal===null||declaredTotal!==sum)return null;
  return result;
}

function mergeGasPages(pages){
  const result={directorate:'',visitDate:'',station:'',rows:[]};
  if(!pages.length)throw error('GAS_INCOMPLETE','لا صفحات');
  for(const p of pages){
    const v=p.result;
    if(!v||!Array.isArray(v.rows)||v.rows.length>500||(!v.rows.length&&v.noData!==true)||v.rows.length&&v.noData===true)throw error('GAS_INCOMPLETE','الصفحة '+p.id+' غير مكتملة');
    for(const key of ['directorate','visitDate','station']){
      if(v[key]!=null&&typeof v[key]!=='string')throw error('GAS_SCHEMA','حقل نطاق غير صالح');
      const val=String(v[key]||'').normalize('NFKC').trim();
      if(val&&result[key]&&val!==result[key])throw error('GAS_SCOPE_CONFLICT','تعارض المديرية أو التاريخ أو المحطة بين الصفحات');
      if(val)result[key]=val;
    }
    for(const row of v.rows){
      if(!row||typeof row.agent!=='string'||!row.agent.trim()||row.agent.length>200)throw error('GAS_SCHEMA','صف غير صالح في الصفحة '+p.id);
      result.rows.push({...row,sourcePage:p.id});
    }
  }
  if(result.rows.length>500)throw error('GAS_ROW_LIMIT','تجاوز 500 صف؛ قسّم الكشف دون اقتطاع');
  return result;
}

root.MoitAi547=Object.freeze({create,pages,privateText,prepareGasPdf,mergeGasPages,localGasPage});
})(typeof globalThis!=='undefined'?globalThis:window);


/* MOIT v54.9.4 — independent source-linked document candidates, LAB shadow.
 * No network, no Sheets, no automatic approval, no document persistence. */
(function(root){
'use strict';
const norm=v=>String(v??'').normalize('NFKC').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[\u064B-\u065F\u0670\u0640\u200e\u200f]/g,'').replace(/[أإآ]/g,'ا').replace(/\s+/g,' ').trim();
const parseNumber=(v,{zero=false,integer=true}={})=>{
 if(typeof v!=='string'&&typeof v!=='number')return null;
 let s=norm(v).replace(/٫/g,'.').replace(/[٬،]/g,',');
 if(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s))s=s.replace(/,/g,'');
 if(!/^\d+(\.\d+)?$/.test(s))return null;
 const n=Number(s);
 return Number.isFinite(n)&&n<=Number.MAX_SAFE_INTEGER&&(zero?n>=0:n>0)&&(!integer||Number.isSafeInteger(n))?n:null;
};
const unit=v=>{let s=norm(v).replace(/٫/g,'.').replace(/\s/g,'');if(s==='لترونصف')return '1.5L';if(/^(حبة|حبه|1حبة|1حبه)$/.test(s))return '1piece';
 const m=/^(\d+(?:\.\d+)?)(كجم|كيلوجرام|كيلوغرام|كيلو|ك|kg|جرام|جم|غرام|غ|g|لتر|[Ll])$/.exec(s);
 if(!m)return null;const n=Number(m[1]);if(!Number.isFinite(n)||n<=0)return null;
 return String(n*(/^(كجم|كيلوجرام|كيلوغرام|كيلو|ك|kg)$/.test(m[2])?1000:1))+(/^(لتر|[Ll])$/.test(m[2])?'L':'g');
};
const catalogUnit=c=>c.unit||(/^p\d+$/.test(c.id)?'حبة':'1 كجم');
const labels=c=>{const n=norm(c.name),prefix=/^o\d+$/.test(c.id)?'زيت':/^r\d+$/.test(c.id)?'ارز':/^s\d+$/.test(c.id)?'سكر':/^m\d+$/.test(c.id)?'حليب':'';return c.id==='f1'?[n,'بر مطحون استرالي']:/^p\d+$/.test(c.id)?[n,'دجاج حي '+n,'دجاج '+n]:prefix?[n,prefix+' '+n]:[n];};
const aliases={name:['الصنف','اسم الصنف','السلعة','اسم السلعة','البيان'],unit:['الوحدة','الوزن','العبوة','الحجم'],cat:['القسم','المجموعة'],current:['السعر الحالي','الحالي','سعر اليوم'],previous:['السعر السابق','السابق'],serial:['م','التسلسل','رقم'],currency:['العملة','نوع العملة'],sell:['بيع','سعر البيع'],buy:['شراء','سعر الشراء'],agent:['اسم الوكيل','اسم المسوق','اسم الوكيل / المسوق','اسم الوكيل/المسوق'],qty:['الكمية','عدد الاسطوانات','عدد الاسطوانات المصروفة'],loc:['العنوان','المربع','المنطقة'],phone:['رقم الجوال','الجوال','الهاتف'],status:['الحالة'],notes:['ملاحظات','الملاحظات']};
const header=s=>Object.keys(aliases).find(k=>aliases[k].includes(norm(s)))||null;
const DIRS=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'];
const iso=v=>{const s=norm(v);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s?s:null;};
const sectionFields={'عدد الزيارات':'visits','المنشات المشمولة بالنزول':'firmsCovered','عدد المنشات المشمولة':'firmsCovered','عدد المنشات المخالفة':'violatingFirms','اجمالي المخالفات':'reportedViolations','اجمالي الاجراءات':'reportedActions','مقدمة النزول الميداني':'visitIntro','المناطق المستهدفة':'visitAreas','الانشطة المنفذة':'visitActivities','الملاحظات':'notes','حالة توفر السلع':'supplyStatus'};
const textFields=new Set(['visitIntro','visitAreas','visitActivities','notes','supplyStatus']);
const validPage=p=>p&&p.fromPdf===true&&typeof p.fileHash==='string'&&/^[a-f0-9]{64}$/.test(p.fileHash)&&Number.isSafeInteger(p.pageNum)&&p.pageNum>0&&p.pageNum<=30&&Array.isArray(p.textRows)&&p.textRows.length<=800;
function extractPage(page,catalog,scope){
 const out={version:'v54.9.4-shadow1',state:'NEEDS_REVIEW',candidates:[],issues:[],meta:{directorate:null,date:null,station:null},rowCount:0,tableCount:0,visualUnverified:true,bulkAllowed:false};
 if(!validPage(page)){out.state='UNREADABLE';out.issues.push({code:'DOCUMENT_UNREADABLE',row:null});return out;}
 if(!Array.isArray(catalog)||catalog.length>500||new Set(catalog.map(c=>c.id)).size!==catalog.length){out.state='CONFLICT';out.issues.push({code:'CATALOG_INVALID',row:null});return out;}
 const issue=(code,row)=>out.issues.push({code,row});
 const add=(kind,key,value,rawName,rawUnit,row,col,cells)=>out.candidates.push({kind,key,value,rawName,rawUnit,rawValue:cells[col].s,source:{documentHash:page.fileHash,page:page.pageNum,row,column:col,x:cells[col].x,y:Number.isFinite(cells[col].y)?cells[col].y:null},verificationState:value===null?'D':'B',reviewRequired:true});
 let cols=null,kind=null,gasStart=-1,gasSum=0,gasUnknown=false,gasCount=0,gasTotalSeen=false;
 const finishGas=row=>{if(kind==='gas'&&gasCount&&!gasTotalSeen)issue('GAS_TOTAL_MISSING',row);};
 const meta=(k,v,row)=>{if(!v||out.meta[k]&&out.meta[k]!==v)issue('DOCUMENT_SCOPE_CONFLICT',row);else out.meta[k]=v;};
 for(let i=0;i<page.textRows.length;i++){
  const row=page.textRows[i],ri=i+1;
  if(!Array.isArray(row)||row.length>24||row.some(c=>!c||typeof c.s!=='string'||c.s.length>1000||!Number.isFinite(c.x))){issue('PDF_GEOMETRY_INVALID',ri);continue;}
  if(!row.length)continue;out.rowCount++;
  const hs=row.map(c=>({x:c.x,k:header(c.s)})),keys=hs.map(c=>c.k);
  const next=keys.includes('name')&&keys.includes('unit')&&keys.includes('current')?'price':keys.includes('currency')&&keys.includes('sell')&&keys.includes('buy')?'fx':keys.includes('agent')&&keys.includes('qty')?'gas':null;
  if(next){
   if(hs.some(c=>!c.k)||new Set(keys).size!==keys.length||hs.some((c,j)=>hs.some((d,k)=>j!==k&&Math.abs(c.x-d.x)<12))){finishGas(ri);cols=null;kind=null;issue('AMBIGUOUS_HEADER',ri);continue;}
   // Repeated headers retain the previous gas group only for exactly the same geometry.
   if(next==='gas'&&kind==='gas'&&!gasTotalSeen&&cols&&JSON.stringify(cols)===JSON.stringify(hs))continue;
   finishGas(ri);cols=hs;kind=next;out.tableCount++;gasStart=out.candidates.length;gasSum=0;gasUnknown=false;gasCount=0;gasTotalSeen=false;continue;
  }
  const line=norm(row.map(c=>c.s).join(' '));
  if(row.length===1){
   const d=/^مديرية\s*[:：]\s*(.+)$/.exec(line);if(d){meta('directorate',DIRS.find(x=>norm(x)===d[1])||null,ri);continue;}
   const date=/^التاريخ\s*[:：]\s*(.+)$/.exec(line);if(date){meta('date',iso(date[1]),ri);continue;}
   const st=/^(?:محطة|منشاة)\s*[:：]?\s*(.+)$/.exec(line);if(st){meta('station',st[1],ri);continue;}
   if(/^(الجمهورية اليمنية|وزارة الصناعة والتجارة|الشركة اليمنية للغاز|جدول اسعار السلع|جدول اسعار الصرف|كشف توزيع الغاز|كشف صرف الغاز|قائمة الاسعار|تقرير ميداني)$/.test(line))continue;
  }
  if(row.length===2){
   const field=row.find(c=>Object.hasOwn(sectionFields,norm(c.s)));
   if(field){finishGas(ri);cols=null;kind=null;const k=sectionFields[norm(field.s)],v=row.find(c=>c!==field),value=textFields.has(k)?v.s.trim()||null:parseNumber(v.s,{zero:true});add('report',k,value,field.s,'',ri,'value',{value:v});if(value===null)issue('FIELD_UNREADABLE',ri);continue;}
  }
  if(!cols){issue('UNCLASSIFIED_ROW',ri);continue;}
  if(kind==='gas'&&row.length===2&&row.some(c=>/^(الاجمالي|المجموع)$/.test(norm(c.s)))){
   const cell=row.find(c=>!/^(الاجمالي|المجموع)$/.test(norm(c.s))),qtyCol=cols.find(c=>c.k==='qty');
   const n=parseNumber(cell.s,{zero:true});
   if(gasTotalSeen||!gasCount||!qtyCol||Math.abs(cell.x-qtyCol.x)>Math.min(40,Math.min(...cols.filter(c=>c!==qtyCol).map(c=>Math.abs(c.x-qtyCol.x)))*.24)||n===null||gasUnknown||gasSum!==n){issue('GAS_TOTAL_CONFLICT',ri);for(const c of out.candidates.slice(gasStart))if(c.kind==='gas')c.verificationState='C';}
   gasTotalSeen=true;continue;
  }
  if(kind==='gas'&&gasTotalSeen){issue('ROW_AFTER_GAS_TOTAL',ri);continue;}
  const cells=Object.create(null);let bad=false;
  for(const c of row){
   const ds=cols.map(h=>Math.abs(h.x-c.x)),min=Math.min(...ds),j=ds.indexOf(min),gap=Math.min(...cols.filter((_,k)=>k!==j).map(h=>Math.abs(h.x-cols[j].x)));
   if(min>Math.min(40,gap*.24)||ds.filter(n=>n===min).length!==1||Object.hasOwn(cells,cols[j].k)){bad=true;break;}
   cells[cols[j].k]=c;
  }
  if(bad||cells.serial&&parseNumber(cells.serial.s,{zero:true})===null){issue('ROW_GEOMETRY_CONFLICT',ri);if(kind==='gas')gasUnknown=true;continue;}
  if(kind==='price'){
   if(!cells.name||!cells.unit||!cells.current){issue('PRICE_ROW_INCOMPLETE',ri);continue;}
   const u=unit(cells.unit.s),matches=catalog.filter(c=>u&&unit(catalogUnit(c))===u&&labels(c).includes(norm(cells.name.s))&&(!cells.cat||norm(c.cat)===norm(cells.cat.s)));
   if(matches.length!==1){issue('CATALOG_IDENTITY_CONFLICT',ri);continue;}
   const value=parseNumber(cells.current.s);add('price','price:'+matches[0].id,value,cells.name.s,cells.unit.s,ri,'current',cells);if(value===null)issue('PRICE_UNREADABLE',ri);
  }else if(kind==='fx'){
   const n=norm(cells.currency?.s),prefix=/^(دولار|الدولار|دولار امريكي|الدولار الامريكي)$/.test(n)?'usd':/^(سعودي|ريال سعودي|الريال السعودي)$/.test(n)?'sar':null;
   if(!prefix||!cells.sell||!cells.buy){issue('FX_ROW_INCOMPLETE',ri);continue;}
   for(const [col,suffix] of [['sell','Sell'],['buy','Buy']]){const value=parseNumber(cells[col].s,{integer:false});add('fx','fx:'+prefix+suffix,value,cells.currency.s,'',ri,col,cells);if(value===null)issue('FX_UNREADABLE',ri);}
  }else if(kind==='gas'){
   if(!cells.agent||!cells.qty||!cells.agent.s.trim()){issue('GAS_ROW_INCOMPLETE',ri);gasUnknown=true;continue;}
   const value=parseNumber(cells.qty.s,{zero:true});add('gas','gas:'+page.pageNum+':'+ri,value,cells.agent.s,'أسطوانة',ri,'qty',cells);
   const c=out.candidates[out.candidates.length-1];c.agentOriginal=cells.agent.s;c.station=out.meta.station;c.status=cells.status?.s??null;gasCount++;
   if(value===null||!Number.isSafeInteger(gasSum+value)){gasUnknown=true;issue('GAS_QTY_UNREADABLE',ri);}else gasSum+=value;
  }
 }
 finishGas(page.textRows.length);
 if(!out.candidates.length)issue('NO_VERIFIABLE_CANDIDATES',null);
 const mismatch=out.meta.directorate&&norm(out.meta.directorate)!==norm(scope?.dir)||out.meta.date&&out.meta.date!==scope?.date;
 if(mismatch)issue('DOCUMENT_SCOPE_MISMATCH',null);
 if(!out.meta.directorate||!out.meta.date)issue('DOCUMENT_SCOPE_UNVERIFIED',null);
 const blocking=out.issues.some(i=>/SCOPE_(CONFLICT|MISMATCH)|GEOMETRY_CONFLICT|GEOMETRY_INVALID|AMBIGUOUS_HEADER/.test(i.code));
 const seen=new Map();for(const c of out.candidates){const old=seen.get(c.key);if(old){old.verificationState='C';c.verificationState='C';issue('DUPLICATE_FIELD',c.source.row);}else seen.set(c.key,c);if(blocking)c.verificationState='C';}
 out.state=blocking?'CONFLICT':out.candidates.length?'NEEDS_REVIEW':'UNREADABLE';
 return out;
}
// Re-read source rows; a model's confidence, source claim or bounding box is not proof.
function verifyCandidates(page,catalog,scope,proposals){
 const extracted=extractPage(page,catalog,scope),source=new Map(extracted.candidates.map(c=>[c.source.row+'|'+c.source.column,c]));
 if(!Array.isArray(proposals)||proposals.length>1000)return {state:'CONFLICT',rows:[],issues:[{code:'PROPOSAL_SCHEMA'}]};
 const rows=proposals.map(p=>{
  const s=p?.source&&source.get(p.source.row+'|'+p.source.column);
  const matches=s&&p.source.documentHash===s.source.documentHash&&p.source.page===s.source.page&&p.source.x===s.source.x&&p.source.y===s.source.y&&p.key===s.key&&p.value===s.value&&p.rawName===s.rawName&&p.rawUnit===s.rawUnit&&p.rawValue===s.rawValue;
  return {proposal:p,source:matches?s:null,state:!matches?'C':s.verificationState,bulkAllowed:false,reason:!matches?'OCR_SOURCE_UNVERIFIED':'VISUAL_AND_TEMPLATE_CERTIFICATION_REQUIRED'};
 });
 return {state:rows.some(r=>r.state==='C')?'CONFLICT':'NEEDS_REVIEW',rows,issues:extracted.issues};
}
function route(page,extracted,publicApproval=false){
 if(extracted?.candidates?.length&&extracted.state!=='CONFLICT'&&extracted.issues.every(x=>x.code==='DOCUMENT_SCOPE_UNVERIFIED'))return 'LOCAL_REVIEW';
 // Only an explicit external verified approval permits considering cloud; no dispatch here.
 return publicApproval===true?'CLOUD_ELIGIBILITY_REVIEW':'MANUAL_REVIEW';
}

// Convert native PDF.js items using their font-dependent baselines. Uncertain fragment
// boundaries remain separate cells and cannot become verified values.
function nativeRows(items,viewport){
 if(!Array.isArray(items)||items.length>10000||!viewport||!Array.isArray(viewport.transform)||viewport.transform.length!==6)throw Error('PDF_GEOMETRY_INVALID');
 const v=viewport.transform,rows=[],cells=[];
 if(!v.every(Number.isFinite))throw Error('PDF_GEOMETRY_INVALID');
 for(const item of items){
  const s=typeof item?.str==='string'?item.str.trim():'';if(!s)continue;
  const t=item.transform;if(s.length>1000||!Array.isArray(t)||t.length!==6||!t.every(Number.isFinite))throw Error('PDF_GEOMETRY_INVALID');
  const x=v[0]*t[4]+v[2]*t[5]+v[4],y=v[1]*t[4]+v[3]*t[5]+v[5],dx=v[0]*t[0]+v[2]*t[1],dy=v[1]*t[0]+v[3]*t[1];
  if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(dx)<.001||Math.abs(dy)>Math.abs(dx)*.1)throw Error('PDF_TEXT_ORIENTATION_UNVERIFIED');
  const font=Math.max(1,Math.min(100,Math.abs(item.height)||Math.hypot(t[2],t[3])||Math.abs(dx)));
  cells.push({s,x,y,font});
 }
 cells.sort((a,b)=>a.y-b.y||b.x-a.x);
 for(const c of cells){const r=rows[rows.length-1],tol=r?Math.max(1,Math.min(6,Math.min(r.font,c.font)*.22)):0;
  if(r&&Math.abs(c.y-r.y)<=tol)r.cells.push(c);else rows.push({y:c.y,font:c.font,cells:[c]});
  if(rows.length>800)throw Error('PDF_ROW_LIMIT');
 }
 return rows.map(r=>r.cells.sort((a,b)=>b.x-a.x).map(c=>({x:c.x,y:c.y,s:c.s})));
}
// Manifest explicitly accounts for every requested page, including duplicate and unreadable pages.
function analyzeDocument(pages,catalog,scope){
 if(!Array.isArray(pages)||!pages.length||pages.length>30)return {state:'UNREADABLE',pages:[],bulkAllowed:false,issues:[{code:'DOCUMENT_PAGE_LIMIT'}]};
 const seen=new Set(),results=[];
 for(const p of pages){const k=p?.fileHash&&Number.isSafeInteger(p.pageNum)?p.fileHash+':'+p.pageNum:null;
  if(k&&seen.has(k)){results.push({page:p.pageNum,state:'DUPLICATE',candidates:[],issues:[{code:'DUPLICATE_PAGE'}],bulkAllowed:false});continue;}
  if(k)seen.add(k);
  const v=extractPage(p,catalog,scope);results.push({...v,page:p?.pageNum??null});
 }
 // A field appearing on multiple pages may be repeated or contradictory; never sum or overwrite.
 const byField=new Map();
 for(const p of results)for(const c of p.candidates){
  if(c.kind==='gas')continue;
  const old=byField.get(c.key);
  if(old){old.verificationState='C';c.verificationState='C';p.issues.push({code:old.value===c.value?'REPEATED_DOCUMENT_FIELD':'CONFLICTING_DOCUMENT_FIELD',row:c.source.row});}
  else byField.set(c.key,c);
 }
 const mismatch=results.some(p=>p.issues.some(i=>/DOCUMENT_SCOPE_(CONFLICT|MISMATCH)/.test(i.code)));
 if(mismatch)for(const p of results)for(const c of p.candidates)c.verificationState='C';
 return {state:mismatch?'CONFLICT':'NEEDS_REVIEW',pages:results,bulkAllowed:false,issues:mismatch?[{code:'DOCUMENT_SCOPE_MISMATCH'}]:[],pageCount:pages.length,candidateCount:results.reduce((a,p)=>a+p.candidates.length,0)};
}
// Ephemeral raw extraction cache, never a verified content cache. No disk or cloud writes.
function createLocalExtractionCache(maxBytes=2*1024*1024){
 const m=new Map();let bytes=0;const limit=Math.max(1024,Math.min(4*1024*1024,Number(maxBytes)||1024));
 const key=(hash,page,scope,catalogSignature)=>JSON.stringify(['raw-pdf-v5494.2','schema1','local-only',hash,page,scope.dir,scope.date,scope.session||'',catalogSignature]);
 return Object.freeze({
  key,
  get(k){const x=m.get(k);if(!x)return null;m.delete(k);m.set(k,x);return JSON.parse(x.raw);},
  put(k,p){if(typeof k!=='string'||k.length>30000||!validPage(p)||!p.textRows.length)return false;
   let raw;try{raw=JSON.stringify(p);}catch(_){return false;}const n=(raw.length+k.length)*2;
   if(n>limit)return false;if(m.has(k)){bytes-=m.get(k).size;m.delete(k);}
   while(m.size&&(bytes+n>limit||m.size>=30)){const first=m.keys().next().value;bytes-=m.get(first).size;m.delete(first);}
   m.set(k,{raw,size:n});bytes+=n;return true;
  },
  clear(){m.clear();bytes=0;},stats(){return {entries:m.size,estimatedBytes:bytes,limit};}
 });
}
root.MoitVerified5494=Object.freeze({extractPage,verifyCandidates,route,parseNumber,unit,catalogUnit,nativeRows,analyzeDocument,createLocalExtractionCache});

// Separate, local-only preview attached to the existing field-report importer on explicit
// LAB opt-in. Never intercepts the existing run/apply controls. No upload or persistence.
function installLabPreview(){
 if(!root.document||!root.location||root.__MOIT_V5494_LAB__!==true||!['localhost','127.0.0.1','moit-aden-v54-lab.web.app'].includes(root.location.hostname))return;
 const d=root.document,$=id=>d.getElementById(id),modal=$('dirFullReportModal'),file=$('dirFullReportFile'),run=$('dirFullReportRun');
 if(!modal||!file||!run||$('moitV5494ShadowRun'))return;
 const btn=d.createElement('button'),panel=d.createElement('section');
 btn.id='moitV5494ShadowRun';btn.type='button';btn.className='rounded-lg border border-teal-700 text-teal-900 px-3 py-2 font-bold';btn.textContent='قراءة PDF محلية تجريبية — دون دمج';
 panel.id='moitV5494ShadowPanel';panel.className='rounded-lg border p-2 text-xs space-y-1';panel.setAttribute('aria-live','polite');panel.hidden=true;
 run.insertAdjacentElement('afterend',btn);btn.insertAdjacentElement('afterend',panel);
 let generation=0,running=false,activeTask=null,renderTask=null,visibleCanvas=null;
 const cache=createLocalExtractionCache();
 const scopeNow=()=>({dir:$('directorateSelect')?.value||'',date:$('visitDateInput')?.value||'',session:root.__dirSessionToken||''});
 const releaseCanvas=()=>{if(visibleCanvas){visibleCanvas.width=0;visibleCanvas.height=0;visibleCanvas.remove();visibleCanvas=null;}};
 const clear=(purge=true)=>{generation++;releaseCanvas();if(purge)cache.clear();try{renderTask?.cancel();}catch(_){}if(activeTask)Promise.resolve(activeTask.destroy()).catch(()=>{});panel.replaceChildren();panel.hidden=true;};
 $('dirFullReportFile')?.addEventListener('change',()=>clear(false));
 for(const id of ['directorateSelect','visitDateInput'])$(id)?.addEventListener('change',()=>clear());
 for(const id of ['dirFullReportClose','dirFullReportCancel','openDirFullReportBtn'])$(id)?.addEventListener('click',()=>clear());
 const line=t=>{const p=d.createElement('p');p.textContent=t;panel.append(p);};
 btn.addEventListener('click',async()=>{
  if(running)return;clear(false);const g=generation,scope=scopeNow(),files=Array.from(file.files||[]);
  panel.hidden=false;const valid=()=>g===generation&&!modal.classList.contains('hidden')&&scope.dir===scopeNow().dir&&scope.date===scopeNow().date&&scope.session===scopeNow().session;
  if(!scope.dir||!scope.date||!files.length||files.length>4||files.some(f=>f.size<=0||f.size>14*1024*1024)||files.reduce((a,f)=>a+f.size,0)>28*1024*1024){line('اختر مديرية وتاريخاً وملفات ضمن الحد المعتمد.');return;}
  running=true;btn.disabled=true;line('تجهيز القراءة المحلية — لا إرسال إلى Gemini ولا تعديل للمسودة.');
  try{
   if(!root.pdfjsLib&&root.moitOptionalLoad)await root.moitOptionalLoad('pdfjs');
   if(!valid())return;
   if(!root.pdfjsLib||!root.crypto?.subtle||typeof root.getFull81PriceCatalog!=='function')throw Error('LOCAL_RESOURCES_UNAVAILABLE');
   const catalog=root.getFull81PriceCatalog(),catalogSignature=JSON.stringify(catalog.map(x=>[x.id,x.name,x.unit,x.cat])),pages=[],sources=new Map();let cacheHits=0;
   if(!root.pdfjsLib.GlobalWorkerOptions.workerSrc)root.pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
   for(const f of files){
    if(!valid())return;
    if(f.type!=='application/pdf'&&!/\.pdf$/i.test(f.name)){pages.push({fromPdf:false,pageNum:1});continue;}
    const bytes=await f.arrayBuffer(),hash=Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
    if(!valid())return;
    sources.set(hash,f);
    const task=root.pdfjsLib.getDocument({data:bytes,disableAutoFetch:true,disableStream:true,isEvalSupported:false});activeTask=task;
    const pdf=await task.promise;
    try{
     if(!Number.isSafeInteger(pdf.numPages)||pdf.numPages<1||pages.length+pdf.numPages>30)throw Error('DOCUMENT_PAGE_LIMIT');
     for(let n=1;n<=pdf.numPages;n++){
      if(!valid())return;const k=cache.key(hash,n,scope,catalogSignature),saved=cache.get(k);
      if(saved){pages.push(saved);cacheHits++;}
      else{
       const page=await pdf.getPage(n);
       try{const tc=await page.getTextContent(),rows=nativeRows(tc.items,page.getViewport({scale:1}));const result={fromPdf:true,fileHash:hash,pageNum:n,textRows:rows,rotated:!!page.rotate,hasRaster:null};if(valid()){pages.push(result);cache.put(k,result);}}
       catch(_){if(valid())pages.push({fromPdf:true,fileHash:hash,pageNum:n,textRows:[],rotated:!!page.rotate,hasRaster:null});}
       finally{page.cleanup?.();}
      }
      if(valid())line('صفحات جرى فحصها: '+pages.length+' — من الذاكرة المحلية: '+cacheHits);
      await new Promise(resolve=>setTimeout(resolve,0));
     }
    }finally{if(activeTask===task){activeTask=null;await task.destroy();}}
   }
   if(!valid())return;const result=analyzeDocument(pages,catalog,scope);
   panel.replaceChildren();line('تمت مراجعة '+(result.pageCount??0)+' صفحة محلياً؛ '+(result.candidateCount??0)+' مرشحاً. لا توجد نتائج معتمدة للدمج.');
   line('قراءات أعيد استخدامها من الذاكرة المؤقتة لهذه النافذة: '+cacheHits+' — ليست قيماً معتمدة.');
   let previewBusy=false;
   const showSource=async(source,host)=>{
    if(previewBusy||!valid()||!sources.has(source.documentHash))return;
    previewBusy=true;releaseCanvas();host.replaceChildren();let task=null;
    const canvas=d.createElement('canvas');canvas.style.maxWidth='100%';canvas.setAttribute('aria-label','الصفحة الأصلية للمراجعة');
    try{
     const bytes=await sources.get(source.documentHash).arrayBuffer();if(!valid())return;
     task=root.pdfjsLib.getDocument({data:bytes,disableAutoFetch:true,disableStream:true,isEvalSupported:false});activeTask=task;
     const doc=await task.promise,page=await doc.getPage(source.page);
     try{if(!valid())return;const v0=page.getViewport({scale:1}),v=page.getViewport({scale:Math.min(1.5,1000/Math.max(v0.width,v0.height))});
      canvas.width=Math.ceil(v.width);canvas.height=Math.ceil(v.height);if(canvas.width*canvas.height>1200000)throw Error('PREVIEW_LIMIT');
      renderTask=page.render({canvasContext:canvas.getContext('2d'),viewport:v});await renderTask.promise;if(valid()){if(Number.isFinite(source.y)&&Number.isFinite(source.x)){const ctx=canvas.getContext('2d'),scale=v.scale;ctx.strokeStyle='#b45309';ctx.lineWidth=2;const x=Math.max(0,source.x*scale-24),y=Math.max(0,source.y*scale-16);ctx.strokeRect(x,y,Math.min(130,canvas.width-x),Math.min(24,canvas.height-y));}visibleCanvas=canvas;host.append(canvas);}else{canvas.width=0;canvas.height=0;}
     }finally{page.cleanup?.();}
    }catch(_){if(valid())host.textContent='تعذرت معاينة الصفحة الأصلية.';}
    finally{renderTask=null;if(task&&activeTask===task){activeTask=null;try{await task.destroy();}catch(_){}}previewBusy=false;}
   };
   for(const p of result.pages){
    line('الصفحة '+(p.page??'—')+' — '+p.state);
    if(p.candidates.length){
     const source=p.candidates[0].source,show=d.createElement('button'),host=d.createElement('div');
     show.type='button';show.className='rounded border px-2 py-1';show.textContent='معاينة الصفحة الأصلية';show.addEventListener('click',()=>void showSource(source,host));panel.append(show,host);
    }
    for(const c of p.candidates){line([c.rawName,c.rawUnit,c.value===null?'غير مقروء':String(c.value),'صف '+c.source.row,'عمود '+c.source.column,'حالة '+c.verificationState].filter(Boolean).join(' • '));if(Number.isFinite(c.source.y)){const b=d.createElement('button'),host=d.createElement('div');b.type='button';b.textContent='موضع القراءة في الأصل';b.className='rounded border px-2 py-1 text-teal-900';b.addEventListener('click',()=>void showSource(c.source,host));panel.append(b,host);}}
    for(const i of p.issues)line('مراجعة: '+i.code+(i.row?' / صف '+i.row:''));
   }
   for(const i of result.issues)line('مراجعة: '+i.code);
  }catch(_){if(valid()){panel.replaceChildren();line('تعذر إتمام القراءة المحلية؛ تحقق من الموارد أو الملف. لم يُرسل المستند ولم تُدمج بيانات.');}}
  finally{if(activeTask){const t=activeTask;activeTask=null;try{await t.destroy();}catch(_){}}const latest=scopeNow();if(modal.classList.contains('hidden')||latest.dir!==scope.dir||latest.date!==scope.date||latest.session!==scope.session)cache.clear();running=false;btn.disabled=false;}
 });
}
if(root.document)root.document.addEventListener('DOMContentLoaded',installLabPreview,{once:true});
})(typeof globalThis!=='undefined'?globalThis:window);
