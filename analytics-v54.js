/* v54 phase 1/2: pure deterministic analytics. No network, DOM or writes. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MoitAnalytics=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const VERSION='v54.1-repair-phase1';
// v54.9: one active catalog. No parallel archive or database migration.
// A single provenance marker prevents old prices of reused IDs from appearing as new readings.
const PRICE_CATALOG_REVISION='v54.9';
const resetPriceIds=new Set(['f4','f5','f6','m11','m12','r11','r12','o11','o12','o13','o14','f13','f14','f15','s13']);
const retiredPriceIds=new Set(['s7','s8']);
function catalogPriceReset(id){return resetPriceIds.has(id);}
function catalogPriceMap(raw,metadata){
 let meta=metadata;try{if(typeof meta==='string')meta=JSON.parse(meta);}catch(_){meta=null;}
 const current=meta?.priceCatalogRevision===PRICE_CATALOG_REVISION;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
 return Object.fromEntries(Object.entries(raw).filter(([id])=>id!=='priceCatalogRevision'&&!retiredPriceIds.has(id)&&(current||!resetPriceIds.has(id))));
}
const BASKET=Object.freeze({version:'proposal-1',approved:false,items:Object.freeze(['f2','r1','s1','o1','m1','p1'].map(id=>Object.freeze({id,quantity:1})))});
function number(raw,{integer=false,positive=false}={}){
 if(raw==null||raw==='')return {state:'missing',value:null};
 if(typeof raw!=='number'&&typeof raw!=='string')return {state:'invalid',value:null};
 let s=String(raw).trim().replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g,'.').replace(/[،٬]/g,',').replace(/[\u00a0\u2009\u202f]/g,' ');
 if(!s)return {state:'missing',value:null};
 if(typeof raw==='string'){
  if(!/^(?:\d+(?:\.\d+)?|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{1,3}(?: \d{3})+(?:\.\d+)?)$/.test(s))return {state:'invalid',value:null};
  s=s.replace(/[, ]/g,'');
 }
 const v=Number(s);if(!Number.isFinite(v)||v<0||v>Number.MAX_SAFE_INTEGER||(integer&&!Number.isSafeInteger(v)))return {state:'invalid',value:null};
 if(positive&&v===0)return {state:'legacyUnknown',value:null};
 return {state:v===0?'observedZero':'observed',value:v};
}
const alias={violTotal:'violationsTotal',actTotal:'actionsTotal'};
function metric(r,field){
 const k=alias[field]||field;
 if(/^(usd|sar)/.test(field)&&r.fxValueStates?.[k]){const v=r.fxValueStates[k];if(v.state==='invalid'&&v.value===null)return {state:'invalid',value:null};if(v.state==='missing'&&v.value===null&&(r[k]==null||r[k]===0))return {state:'missing',value:null};if(v.state==='observed'&&typeof v.value==='number'&&v.value>0&&Number.isFinite(v.value)&&v.value<=Number.MAX_SAFE_INTEGER&&v.value===r[k])return {state:'observed',value:v.value};return {state:'invalid',value:null};}
 if(r.missingFields?.includes(k))return {state:'missing',value:null};
 if(r._numericStates?.[field]){const v=r._numericStates[field];if(v.state==='invalid'||v.state==='missing')return v;}
 const positive=/^(usd|sar)/.test(field);const z=number(r[field]??r[k],{integer:!positive,positive});
 let extra=r.extraDataJson;try{if(typeof extra==='string')extra=JSON.parse(extra)}catch{extra=null}const declared=extra?.observationStates?.[k];
 if(declared!==undefined&&declared!==z.state)return {state:'invalid',value:null};
 if(field==='gasTotal'&&z.value===0&&!r.gasRows?.length&&declared!=='observedZero')return {state:'legacyUnknown',value:null};
 return z;
}
function price(r,id,excluded=()=>false){if(excluded(r.directorate,r.visitDate,id))return {state:'excluded',value:null};return number(r.prices?.[id],{positive:true});}
function mean(a){return a.length?a.reduce((s,v)=>s+v,0)/a.length:null;}
function balanced(entries){const map=new Map();for(const e of entries){if(!map.has(e.dir))map.set(e.dir,[]);map.get(e.dir).push(e.val);}return mean([...map.values()].map(mean));}
function stats(reports,item,excluded){
 const entries=[],states={};for(const r of reports){const z=price(r,item.id,excluded);states[z.state]=(states[z.state]||0)+1;if(z.value!==null)entries.push({dir:r.directorate,date:r.visitDate,val:z.value,reportId:r.reportId||null,revision:r.revision||null});}
 const vals=entries.map(e=>e.val).sort((a,b)=>a-b),byDir=new Map();for(const e of entries){if(!byDir.has(e.dir))byDir.set(e.dir,[]);byDir.get(e.dir).push(e);}
 const groups=[...byDir].map(([dir,rows])=>({dir,avg:mean(rows.map(e=>e.val)),dates:[...new Set(rows.map(e=>e.date))].sort()}));const allDirs=groups.map(g=>g.dir);
 const min=groups.length?Math.min(...groups.map(g=>g.avg)):null,max=groups.length?Math.max(...groups.map(g=>g.avg)):null;
 const minDirs=groups.filter(g=>g.avg===min).map(g=>g.dir),maxDirs=groups.filter(g=>g.avg===max).map(g=>g.dir);
 const sameDates=groups.length>0&&groups.every(g=>canonical(g.dates)===canonical(groups[0].dates));const comparable=groups.length>=2&&sameDates;
 const avg=mean(groups.map(g=>g.avg));return {...item,entries,states,count:entries.length,min,max,minDir:minDirs.join('، ')||'-',maxDir:maxDirs.join('، ')||'-',minDirs,maxDirs,allDirs,uniqueDirCount:allDirs.length,avg,obsAvg:mean(vals),dirBalancedAvg:avg,observedMin:vals[0]??null,observedMax:vals.at(-1)??null,groupStats:groups,comparability:comparable?'aligned_directorates':groups.length<2?'insufficient_directorates':'unaligned_dates',median:vals.length?(vals[Math.floor((vals.length-1)/2)]+vals[Math.ceil((vals.length-1)/2)])/2:null,spread:comparable?max-min:null,spreadPct:comparable?(max-min)/min*100:null};
}
// FX observations are decimal quantities. Sum integer decimal ticks exactly,
// keep rational denominators through the equal-directorate mean, then round
// once to the nearest representable Number (ties to even). Other metrics unchanged.
function fxDecimal(v){
 if(typeof v!=='number'||!Number.isFinite(v)||v<=0||v>Number.MAX_SAFE_INTEGER)throw Error('FX_INVALID_VALUE');
 const [mant,exp='0']=String(v).split('e'),[i,f='']=mant.split('.'),scale=f.length-Number(exp);
 return [BigInt(i+f)*(scale<0?10n**BigInt(-scale):1n),Math.max(0,scale)];
}
function fxGcd(a,b){while(b){const r=a%b;a=b;b=r;}return a;}
function fxReduce(p,q){const g=fxGcd(p,q);return [p/g,q/g];}
function fxRatio(values){
 if(!values.length)return null;
 let scale=0,sum=0n;
 for(const v of values){const [n,s]=fxDecimal(v);if(s>scale){sum*=10n**BigInt(s-scale);scale=s;}sum+=n*10n**BigInt(scale-s);}
 return fxReduce(sum,10n**BigInt(scale)*BigInt(values.length));
}
function fxNumber([p,q]){
 if(p===0n)return 0;
 let e=p.toString(2).length-q.toString(2).length;
 if(e>=0?p<(q<<BigInt(e)):(p<<BigInt(-e))<q)e--;
 const shift=e>=-1022?52-e:1074;
 const n=shift>=0?p<<BigInt(shift):p,d=shift>=0?q:q<<BigInt(-shift);
 let m=n/d;const r=n%d;
 if(2n*r>d||(2n*r===d&&m%2n===1n))m++;
 return Number(m)*2**(-shift);
}
function fxMean(values){const ratio=fxRatio(values);return ratio?fxNumber(ratio):null;}
function fxBalanced(entries){
 const groups=new Map();for(const e of entries){if(!groups.has(e.dir))groups.set(e.dir,[]);groups.get(e.dir).push(e.val);}
 if(!groups.size)return null;
 let p=0n,q=1n;
 for(const values of groups.values()){const [n,d]=fxRatio(values);[p,q]=fxReduce(p*d+n*q,q*d);}
 return fxNumber(fxReduce(p,q*BigInt(groups.size)));
}
function aggregate(reports,field,average=false){const entries=[];const states={};for(const r of reports){const z=metric(r,field);states[z.state]=(states[z.state]||0)+1;if(z.value!==null)entries.push({dir:r.directorate,val:z.value});}return {value:entries.length?(average?(/^(usd|sar)/.test(field)?fxBalanced(entries):balanced(entries)):entries.reduce((s,e)=>s+e.val,0)):null,known:entries.length,total:reports.length,states,directorates:new Set(entries.map(e=>e.dir)).size};}
// Gas ledger identities: explicit agent ID, otherwise exact name and address (or phone when address absent).
// Names alone cannot establish a unique agent; anonymous rows still contribute to report totals.
function gasAgentKey(dir,g){const clean=v=>String(v??'').trim().replace(/\s+/g,' ');const name=clean(g.agent),addr=clean(g.loc),phone=clean(g.phone),id=clean(g.agentId);const kind=String(g.status||'').trim()==='معرض الشركة'?'showroom':'agent';if(id)return canonical([dir,kind,'id',id]);if(!name||(!addr&&!phone))return null;return canonical([dir,kind,'legacy',name,addr?'address':'phone',addr||phone]);}
function gasRowInfo(g){const qty=number(g.qty,{integer:true}).value;const status=String(g.status||(qty===0&&String(g.notes||'').includes('موقف')?'موقف':'صرف طبيعي')).trim();return {qty,status,used:!!(String(g.agent||'').trim()||String(g.loc||'').trim()||String(g.phone||'').trim()||String(g.notes||'').trim()||String(g.qty??'').trim()!==''||status!=='صرف طبيعي')};}
function gasDetails(reports,accept=()=>true){const active=new Set(),stopped=new Set();let dispatches=0,activeQty=0,rows=0,identified=0,unidentified=0,missingQty=0;for(const r of reports)for(const g of r.gasRows||[]){const z=gasRowInfo(g);if(!z.used||!accept(r,g,z))continue;rows++;if(z.qty===null)missingQty++;if(z.qty>0)dispatches++;if(z.status==='معرض الشركة')continue;const key=gasAgentKey(r.directorate,g);if(!key){unidentified++;continue;}identified++;if(z.status==='موقف')stopped.add(key);else if(z.qty>0){active.add(key);activeQty+=z.qty;}}return {rows,identified,unidentified,missingQty,active:identified&&(active.size||!missingQty)?active.size:null,stopped:identified?stopped.size:null,dispatches:rows?dispatches:null,average:active.size&&!unidentified&&!missingQty?activeQty/active.size:null};}

// V2.4: isolated read model for centrally confirmed identities. No IO or source mutation.
function gasRegistryV24Snapshot(input){
 const dirs=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'];
 const str=v=>String(v??'').trim(),strictCache=new Map(),looseCache=new Map(),validCache=new Map();
 const memo=(cache,k,fn)=>{if(cache.has(k))return cache.get(k);const v=fn(k);if(cache.size<20000)cache.set(k,v);return v;};
 const strict=v=>memo(strictCache,str(v),s=>s.normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/\s+/g,' ').trim());
 const loose=v=>memo(looseCache,strict(v),s=>s.replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه'));
 const dir=v=>{if(dirs.includes(v))return v;const n=strict(v);return ['صيرة','كريتر','صيرة(كريتر)'].includes(n)?dirs[0]:dirs.includes(n)?n:'';};
 const generic=v=>{const n=loose(v).replace(/[()（）]/g,'').trim();return !!dir(v)||dirs.some(d=>loose(d)===n)||/^(?:غير\s*مسم[ىي]|بدون\s*(?:اسم|وكيل)|مجهول|غير\s*معلوم|غير\s*محدد|لا\s*يوجد|معرض(?:\s+الشركه)?|محطه(?:\s+الغاز)?|شركه(?:\s+الغاز)?|وكيل|مسوق|صرف\s*طبيعي|موقوف|تغطيه\s*مربع(?:\s*وكيل)?)$/u.test(n)||/^(?:مخصص|مخصصات|حصة|حصه|اجمالي|مجموع|تم\s+توزيع|توزيع\s+الكميه|تغطيه\s+مربع|بدون\s+اسم|اسم الوكيل|الاسم|الوكيل)(?:\s|$)/u.test(n);};
 const validName=v=>typeof v==='string'&&memo(validCache,v,n=>{const k=strict(n);return k.length<=160&&/\p{L}/u.test(k)&&!/^[=+@-]|[\u0000-\u001f\u007f]/.test(str(n))&&!generic(n);});
 const phones=v=>str(v).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).split(/[,،;؛\/\n]/).map(x=>x.replace(/[ ()-]/g,'').replace(/^(?:\+967|00967)(?=7\d{8}$)/,'')).filter(x=>/^7\d{8}$/.test(x));
 const byId=new Map(),byName=new Map(),byLoose=new Map(),byPhone=new Map(),issues=[],rows=[],nameKeys=new Map(),identityCache=new Map();
 const nameKey=v=>{if(nameKeys.has(v))return nameKeys.get(v);const n=strict(v);if(nameKeys.size<20000)nameKeys.set(v,n);return n;};
 const push=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v);};
 const available=input?.enabled===true&&Array.isArray(input.rows);
 if(available)for(const a of input.rows){
  const id=str(a?.agentId),d=dir(a?.directorate),type=a?.type;
  if(!id||!d||!validName(a?.name)||!['agent','showroom'].includes(type)||!['ACTIVE','INACTIVE'].includes(a.status)||byId.has(id)){issues.push('INVALID_OR_DUPLICATE_REGISTRY_ID');continue;}
  const row={...a,agentId:id,dir:d,directorate:d,name:str(a.name),addr:str(a.addr),phone:str(a.phone),phone2:str(a.phone2),source:'central'};
  rows.push(row);byId.set(id,row);push(byName,JSON.stringify([d,nameKey(row.name)]),row);push(byLoose,JSON.stringify([d,loose(row.name).replace(/\s/g,'')]),row);for(const p of new Set([...phones(row.phone),...phones(row.phone2)]))push(byPhone,p,row);
 }
 const ready=available&&!issues.length;
 function resolveUncached(d,g){
  const scope=dir(d),id=str(g.agentId),name=str(g.agent),showroom=str(g.status)==='معرض الشركة',type=g.type|| (showroom?'showroom':null);
  const result=(kind,reason,agent=null)=>({kind,reason,agent});
  if(!scope)return result('IDENTITY_CONFLICT','UNKNOWN_SCOPE');if(type&&!['agent','showroom'].includes(type)||showroom&&type!=='showroom')return result('IDENTITY_CONFLICT','CONTRADICTORY_TYPE');
  if(!ready)return result('UNIDENTIFIED','REGISTRY_UNAVAILABLE');
  const named=validName(name),matches=named?(byName.get(JSON.stringify([scope,nameKey(name)]))||[]):[];
  const evidence=[...phones(g.phone),...phones(g.phone2)];
  const phoneConflict=a=>evidence.some(p=>{const owners=byPhone.get(p)||[];return owners.length&&!owners.some(x=>x.agentId===a.agentId);});
  if(id){const a=byId.get(id);if(!a||a.dir!==scope||(type&&a.type!==type)||matches.some(x=>x.agentId!==a.agentId)||phoneConflict(a))return result('IDENTITY_CONFLICT','ID_SCOPE_TYPE_OR_EVIDENCE');return result('MATCH_ID','EXPLICIT_ID',a);}
  if(!named)return result('UNIDENTIFIED','MISSING_OR_GENERIC_NAME');
  if(matches.length!==1){if(matches.length)return result('IDENTITY_CONFLICT','AMBIGUOUS_NAME');return (byLoose.get(JSON.stringify([scope,loose(name).replace(/\s/g,'')]))||[]).length?result('IDENTITY_CONFLICT','POSSIBLE_NAME_VARIANT'):result('UNAPPROVED_CANDIDATE','NAME_NOT_CENTRAL');}
  const a=matches[0];if((type&&a.type!==type)||phoneConflict(a))return result('IDENTITY_CONFLICT','TYPE_OR_PHONE_EVIDENCE');
  return result('MATCH_UNIQUE_NAME','EXACT_NAME_SCOPE',a);
 }
 function resolve(d,g){
  const k=JSON.stringify([d,g.agentId??null,g.agent??null,g.type??null,g.status??null,g.phone??null,g.phone2??null]);
  if(identityCache.has(k))return identityCache.get(k);
  const r=resolveUncached(d,g);if(identityCache.size<30000)identityCache.set(k,r);return r;
 }
 return {ready,issues,rows:ready?rows:[],count:ready?rows.length:null,dirs,dir,str,strict,validName,generic,resolve};
}
function gasRegistryV24Analytics(reports,snapshot,filters={}){
 const {str,strict,dir,resolve}=snapshot, q=str(filters.q).toLowerCase(),stF=str(filters.status),dirF=dir(filters.directorate);
 const reps=reports.filter(r=>(!filters.from||r.visitDate>=filters.from)&&(!filters.to||r.visitDate<=filters.to)&&(!filters.directorate||dir(r.directorate)===dirF));
 const ledger=new Map(), events=[], stoppedEvents=[], diagnostics=[], dirMap=new Map(), reportReconciliation=[];
 const empty=()=>({rows:0,identified:0,unidentified:0,missingQty:0,invalidQty:0,placeholders:0,ambiguousZero:0,candidates:0,conflicts:0,nonAgent:0,dispatches:0,stopEvents:0,coverCnt:0,showroomCyl:null,activeQty:0,active:new Set(),stopped:new Set(),amounts:{matched:null,unresolved:null,nonAgent:null}});
 const overall=empty(),add=(x,k,v)=>{if(v!==null)x[k]=(x[k]??0)+v;};
 const summarize=s=>({rows:s.rows,identified:s.identified,unidentified:s.unidentified,missingQty:s.missingQty,invalidQty:s.invalidQty,placeholders:s.placeholders,ambiguousZero:s.ambiguousZero,candidates:s.candidates,conflicts:s.conflicts,nonAgent:s.nonAgent,active:snapshot.ready&&s.identified?s.active.size:null,stopped:snapshot.ready&&s.identified?s.stopped.size:null,dispatches:s.rows?s.dispatches:null,stopEvents:s.rows?s.stopEvents:null,average:s.active.size&&!s.unidentified&&!s.missingQty?s.activeQty/s.active.size:null,coverCnt:s.coverCnt,showroomCyl:s.showroomCyl,amounts:{...s.amounts}});
 const matchesQuery=(...values)=>!q||values.map(v=>str(v).toLowerCase()).join(' ').includes(q);
 for(const d of snapshot.dirs)dirMap.set(d,{dir:d,reports:0,summary:empty(),reps:[]});
 for(const r of reps){
  const d=dir(r.directorate),dr=dirMap.get(d);if(dr){dr.reports++;dr.reps.push(r);}
  let rawTotal=null,missing=0,unprovenZeros=0,placeholderRows=0;const amounts={matched:null,unresolved:null,nonAgent:null};
  const rr=Array.isArray(r.gasRows)?r.gasRows:[];
  rr.forEach((raw,index)=>{
   const g=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{},z=number(g.qty,{integer:true}),qty=z.value,status=str(g.status)|| (str(g.notes).includes('موقف')?'موقف':'غير مرصود');
   const name=str(g.agent),loc=str(g.loc),phone=str(g.phone),notes=str(g.notes),hasEvidence=!!(str(g.agentId)||name||loc||phone||str(g.phone2)||notes||g.type==='showroom'||!['صرف طبيعي','غير مرصود'].includes(status));
   const explicitZero=g.qtyObserved===true||g.quantityState==='observedZero';
   const placeholder=!hasEvidence&&(qty===null&&z.state==='missing'||qty===0&&!explicitZero&&g.qtyDefault===true);
   const ambiguousZero=!hasEvidence&&qty===0&&!explicitZero&&!placeholder;
   let result=placeholder?{kind:'PLACEHOLDER',reason:'EMPTY_DEFAULT_ROW',agent:null}:ambiguousZero?{kind:'UNIDENTIFIED',reason:'UNPROVEN_ZERO',agent:null}:resolve(d,g);
   const a=result.agent;
   const nonAgent=!a&&!str(g.agentId)&&!snapshot.validName(name)&&(status==='تغطية مربع وكيل'||(snapshot.generic(name)&&/^(?:مخصص|مخصصات|حصة|حصه|تغطيه|تغطية)/u.test(strict(name))));
   if(nonAgent)result={kind:'NON_AGENT_ACTIVITY',reason:'COVERAGE_OR_ALLOCATION',agent:null};
   const bucket=a?'matched':nonAgent?'nonAgent':'unresolved';
   if(placeholder)placeholderRows++;else if(qty!==null){add(amounts,bucket,qty);if(ambiguousZero)unprovenZeros++;else rawTotal=(rawTotal??0)+qty;}else missing++;
   const accepted=(!stF||status===stF)&&matchesQuery(name,loc,phone,g.phone2,notes,d,a?.name,a?.addr,a?.phone,a?.phone2);
   if(!accepted)return;
   const stats=[overall,...(dr?[dr.summary]:[])];
   if(placeholder){for(const s of stats)s.placeholders++;return;}
   const event={kind:result.kind,reason:result.reason,agentId:a?.agentId??null,date:r.visitDate||'',dir:d||str(r.directorate),reportId:r.reportId??null,revision:r.revision??null,row:index+1,raw,qty,quantityState:z.state,status,name,addr:loc,phone,notes};
   events.push(event);
   if(!a)diagnostics.push(event);
   for(const s of stats){
    s.rows++;if(qty===null)s.missingQty++;if(z.state==='invalid')s.invalidQty++;if(ambiguousZero)s.ambiguousZero++;
    add(s.amounts,bucket,qty);
    if(qty>0&&status!=='موقف')s.dispatches++;
    if(status==='موقف')s.stopEvents++;
    if(status==='تغطية مربع وكيل')s.coverCnt++;
    if(status==='معرض الشركة')add(s,'showroomCyl',qty);
    if(result.kind==='UNAPPROVED_CANDIDATE')s.candidates++;
    if(result.kind==='IDENTITY_CONFLICT')s.conflicts++;
    if(nonAgent)s.nonAgent++;
    if(!a&&!nonAgent)s.unidentified++;
    if(a&&a.type==='agent'){s.identified++;if(status==='موقف')s.stopped.add(a.agentId);else if(qty>0){s.active.add(a.agentId);s.activeQty+=qty;}}
   }
   if(status==='موقف')stoppedEvents.push({...event,name:a?.name||name,addr:a?.addr||'',phone:a?.phone||''});
   if(!a)return;
   if(!ledger.has(a.agentId))ledger.set(a.agentId,{agentId:a.agentId,dir:a.dir,name:a.name,addr:a.addr,phone:[a.phone,a.phone2].filter(Boolean).join(' / '),type:a.type,dispatches:0,totalCyl:null,missingQty:0,stopCount:0,coverCount:0,lastDate:'',lastStatus:'غير مرصود',lastNotes:''});
   const rec=ledger.get(a.agentId);if(qty===null)rec.missingQty++;else{add(rec,'totalCyl',qty);if(qty>0&&status!=='موقف')rec.dispatches++;}
   if(status==='موقف')rec.stopCount++;if(status==='تغطية مربع وكيل')rec.coverCount++;
   if(event.date>=rec.lastDate){rec.lastDate=event.date;rec.lastStatus=status;rec.lastNotes=notes;}
  });
  const declared=metric(r,'gasTotal').value,classified=Object.values(amounts).reduce((s,v)=>s+(v??0),0);
  reportReconciliation.push({reportId:r.reportId??null,revision:r.revision??null,date:r.visitDate,dir:d,declared,rawTotal,amounts,missing,unprovenZeros,placeholderRows,balanced:rawTotal===null?(classified===0?null:false):classified===rawTotal,declaredDifference:declared===null||rawTotal===null?null:declared-rawTotal});
 }
 const allDb=snapshot.rows,filteredDb=allDb.filter(a=>(!filters.directorate||a.dir===dirF)&&matchesQuery(a.name,a.addr,a.phone,a.phone2,a.dir));
 const gasDetails=summarize(overall);
 const reconcile=rs=>{const out={declared:null,rawTotal:null,amounts:{matched:null,unresolved:null,nonAgent:null},missing:0,unprovenZeros:0,placeholderRows:0,balanced:null,declaredDifference:null};for(const x of rs){add(out,'declared',x.declared);add(out,'rawTotal',x.rawTotal);for(const k of Object.keys(out.amounts))add(out.amounts,k,x.amounts[k]);out.missing+=x.missing;out.unprovenZeros+=x.unprovenZeros;out.placeholderRows+=x.placeholderRows;}out.balanced=out.rawTotal===null?null:out.rawTotal===Object.values(out.amounts).reduce((n,v)=>n+(v??0),0);out.declaredDifference=out.declared===null||out.rawTotal===null?null:out.declared-out.rawTotal;return out;};
 const byDirReconciliation=new Map(snapshot.dirs.map(d=>[d,[]]));for(const x of reportReconciliation){if(!byDirReconciliation.has(x.dir))byDirReconciliation.set(x.dir,[]);byDirReconciliation.get(x.dir).push(x);}
 const reconciliation={period:reconcile(reportReconciliation),directorates:[...byDirReconciliation].map(([dir,rs])=>({dir,...reconcile(rs)}))};
 const dirSummary=[...dirMap.values()].map(x=>{const z=summarize(x.summary);return {dir:x.dir,reports:x.reports,totalCyl:aggregate(x.reps,'gasTotal').value,activeAgents:z.active,stoppedAgents:z.stopped,coverCnt:z.coverCnt,showroomCyl:z.showroomCyl,details:z};});
 return {reps,allDb,filteredDb,registryCount:snapshot.count,filteredRegistryCount:snapshot.ready?filteredDb.length:null,registryIssues:snapshot.issues,agentLedger:[...ledger.values()].sort((a,b)=>(b.totalCyl??-1)-(a.totalCyl??-1)||b.stopCount-a.stopCount),stoppedEvents,diagnostics,events,reportReconciliation,reconciliation,dirSummary,totCyl:aggregate(reps,'gasTotal').value,totDispatches:gasDetails.dispatches,gasDetails};
}
function basket(prices){const map=new Map(prices.map(x=>[x.id,x]));const components=BASKET.items.map(x=>({id:x.id,quantity:x.quantity,avg:map.get(x.id)?.avg??null}));const covered=components.filter(c=>c.avg!==null);const partial=covered.length?covered.reduce((s,c)=>s+c.avg*c.quantity,0):null;return {definition:BASKET,components,coveredCount:covered.length,complete:covered.length===components.length,cost:covered.length===components.length?partial:null,partial};}
function validDate(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s;}
function validatePeriods(f1,t1,f2,t2){if(![f1,t1,f2,t2].every(validDate))return 'حدد التواريخ الأربعة الصحيحة أولاً';if(f1>t1||f2>t2)return 'تاريخ بداية الفترة يجب ألا يتجاوز نهايتها';if(f1<=t2&&f2<=t1)return 'الفترتان متداخلتان؛ اختر فترتين منفصلتين';return null;}
function change(a,b){return a==null||b==null?{difference:null,pct:null}:{difference:b-a,pct:a===0?null:(b-a)/a*100};}
function coverage(reports,catalog,dirs,excluded,computedPrices){const pp=computedPrices||catalog.map(i=>stats(reports,i,excluded));const active=dirs.filter(d=>reports.some(r=>r.directorate===d));return {reports:reports.length,directorates:active,missingDirectorates:dirs.filter(d=>!active.includes(d)),directoratePct:dirs.length?active.length/dirs.length*100:null,items:pp.filter(p=>p.count).length,itemPct:catalog.length?pp.filter(p=>p.count).length/catalog.length*100:null,observations:pp.reduce((s,p)=>s+p.count,0)};}
function canonical(x){if(x===undefined)return 'null';if(x===null||typeof x!=='object')return JSON.stringify(x);if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';}
// Exact canonical source key, not a cryptographic hash; comparison avoids hash collisions.
function snapshotKey(reports,scope,exclusions=[],evidence=[]){const ordered=reports.map(r=>({r,key:canonical(r)})).sort((a,b)=>a.key.localeCompare(b.key)).map(x=>x.r);return canonical({version:VERSION,basket:BASKET.version,scope,reports:ordered,exclusions:[...exclusions].sort(),evidence});}
function simulate(base,target,elasticity,prices){if(!Number.isFinite(base)||base<=0||!Number.isFinite(target)||target<=0||!Number.isFinite(elasticity)||elasticity<0||elasticity>1)return {valid:false,rows:[],fxPct:null};const ratio=target/base-1;if(!Number.isFinite(ratio))return {valid:false,rows:[],fxPct:null};return {valid:true,fxPct:ratio*100,rows:prices.filter(p=>p.avg>0).map(p=>{const fair=p.avg*(1+elasticity*ratio);return {...p,fair,diff:fair-p.avg,pct:(fair-p.avg)/p.avg*100};})};}
// Registry: each measure has a fixed aggregation, unit and source.
const REGISTRY=Object.freeze(Object.fromEntries(Object.entries({reports:['عدد التقارير','تقرير',null,'count'],firms:['زيارات المنشآت المصرح بها','زيارة','firmsCovered','sum'],violations:['المخالفات المصرح بها','مخالفة','violTotal','sum'],actions:['الإجراءات المصرح بها','إجراء','actTotal','sum'],violatingFirms:['المنشآت المخالفة المصرح بها','منشأة','violatingFirms','sum'],gas:['الغاز المرصود','أسطوانة','gasTotal','sum'],gasActive:['الوكلاء المصروف لهم المرصودون','وكيل',null,'distinct'],gasStopped:['الوكلاء الموقفون المرصودون','وكيل',null,'distinct'],gasAverage:['متوسط الصرف لكل وكيل مصروف له','أسطوانة/وكيل',null,'mean'],gasDispatches:['مرات صرف الغاز المرصودة','عملية',null,'count'],usdSell:['بيع الدولار','ريال/دولار','usdSell','balanced'],usdBuy:['شراء الدولار','ريال/دولار','usdBuy','balanced'],sarSell:['بيع السعودي','ريال/سعودي','sarSell','balanced'],sarBuy:['شراء السعودي','ريال/سعودي','sarBuy','balanced'],price:['سعر الصنف','ريال/عبوة',null,'balanced'],evidence:['سجلات الأدلة','سجل',null,'count'],recalls:['ضبطيات الحملات','سجل',null,'count'],recallKg:['وزن الضبطيات','كجم',null,'sum']}).map(([k,[label,unit,field,method]])=>[k,Object.freeze({label,unit,field,method})])));
function freeze(x){if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x);}return x;}
function clone(x){return JSON.parse(JSON.stringify(x));}
function inScope(r,scope,dateKey='visitDate'){return (!scope.dirs||scope.dirs.includes(r.directorate))&&validDate(r[dateKey])&&(!scope.from||r[dateKey]>=scope.from)&&(!scope.to||r[dateKey]<=scope.to);}
function checksum(s){let h=2166136261;for(let i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),16777619);}return (h>>>0).toString(16).padStart(8,'0');}
// Administrative FX rows are independent observations, not field reports.
const FX_FIELDS=['usdBuy','usdSell','sarBuy','sarSell'];
function fxObservationPayload(rows,reports,dirs){
 if(rows===undefined)return [];
 if(!Array.isArray(rows))throw Error('FX_SCHEMA_ERROR');
 const seen=new Set(reports.map(r=>r.directorate+'|'+r.visitDate)),out=[];
 for(const r of rows){
  const k=r?.directorate+'|'+r?.visitDate;
  if(!r||r.source!=='admin-fx'||!dirs.includes(r.directorate)||!validDate(r.visitDate)||typeof r.fxRecordId!=='string'||!/^FX-[a-f0-9]{32}$/.test(r.fxRecordId)||!Number.isSafeInteger(r.revision)||r.revision<1||seen.has(k)||!Array.isArray(r.adminFields)||new Set(r.adminFields).size!==r.adminFields.length||!r.adminFields.every(f=>FX_FIELDS.includes(f))||!FX_FIELDS.every(f=>Object.prototype.hasOwnProperty.call(r,f)&&(r[f]===null||typeof r[f]==='number'&&Number.isFinite(r[f])&&r[f]>0&&r[f]<=Number.MAX_SAFE_INTEGER))||!FX_FIELDS.some(f=>r[f]!==null))throw Error('FX_SCHEMA_ERROR');
  seen.add(k);out.push({directorate:r.directorate,visitDate:r.visitDate,fxRecordId:r.fxRecordId,revision:r.revision,source:'admin-fx',adminFields:r.adminFields.slice(),...Object.fromEntries(FX_FIELDS.map(f=>[f,r[f]]))});
 }
 return out;
}
function fxPopulation(reports,standalone=[],scope={}){
 const seen=new Set(reports.map(r=>r.directorate+'|'+r.visitDate));
 return reports.concat(standalone.filter(r=>!seen.has(r.directorate+'|'+r.visitDate))).filter(r=>inScope(r,scope));
}
function snapshot({reports=[],catalog=[],dirs=[],scope={},evidence=[],recalls=[],exclusions=[],meta={},excluded=()=>false,fxRows=null}){
 const sc={from:scope.from||'',to:scope.to||'',dirs:(scope.dirs||dirs).slice()};
 if((sc.from&&!validDate(sc.from))||(sc.to&&!validDate(sc.to))||(sc.from&&sc.to&&sc.from>sc.to)||sc.dirs.some(d=>!dirs.includes(d)))throw Error('نطاق غير صالح');
 const rr=clone(reports.filter(r=>inScope(r,sc))),ee=clone(evidence.filter(r=>inScope(r,sc)&&(!r.recordState||r.recordState==='ACTIVE'))),cc=clone(recalls.filter(r=>inScope(r,sc,'date'))),cat=clone(catalog);
 const xx=[];for(const r of rr)for(const i of cat)if(excluded(r.directorate,r.visitDate,i.id))xx.push([r.directorate,r.visitDate,i.id]);
 const keys=new Set(xx.map(x=>canonical(x)));const exc=(d,t,i)=>keys.has(canonical([d,t,i]));
 const fx=fxRows===null?rr:clone(fxRows.filter(r=>inScope(r,sc)));const prices=cat.map(i=>stats(rr,i,exc));const cov=coverage(rr,cat,sc.dirs,exc,prices);const metrics=Object.fromEntries(Object.entries(REGISTRY).filter(([,m])=>m.field).map(([k,m])=>[k,aggregate(FX_FIELDS.includes(m.field)?fx:rr,m.field,m.method==='balanced')]));
 const key=snapshotKey(rr,{scope:sc,catalog:cat,meta,recalls:cc,exclusions:xx,...(fxRows===null?{}:{fx})},exclusions,ee);
 return freeze({snapshotId:VERSION+'-'+checksum(key),key,scope:sc,meta:clone(meta),reports:rr,fxRows:fx,evidence:ee,recalls:cc,catalog:cat,exclusions:xx,prices,coverage:cov,metrics,basket:basket(prices),reportRefs:rr.map(r=>({reportId:r.reportId||null,revision:r.revision||null,date:r.visitDate,directorate:r.directorate})),weightingPolicy:'equal-directorate-mean',basketVersion:BASKET.version});
}
// Rates refer exclusively to distinct reviewed and eligible evidence, not all declared violations.
function verifiedFollowup(reports,evidence){const byReport=new Map(reports.filter(r=>r.reportId).map(r=>[r.reportId,r]));const groups=new Map();for(const e of evidence){const rep=byReport.get(e.reportId);if(!rep||e.recordState!=='ACTIVE'||!e.violationId||e.directorate!==rep.directorate||e.visitDate!==rep.visitDate)continue;if(!groups.has(e.violationId))groups.set(e.violationId,[]);groups.get(e.violationId).push(e);}let eligible=0,resolved=0,unreviewed=0,excluded=0;for(const rows of groups.values()){if(rows.length!==1){unreviewed++;continue;}const e=rows[0],rep=byReport.get(e.reportId);if(!e.reviewEnabled||!e.reviewReference||Number(e.reviewReportRevision)!==Number(rep.revision)){unreviewed++;continue;}if(e.reviewState==='NON_VIOLATION'){excluded++;continue;}if(!['CONFIRMED_OPEN','CONFIRMED_RESOLVED'].includes(e.reviewState)){unreviewed++;continue;}eligible++;if(e.reviewState==='CONFIRMED_RESOLVED')resolved++;}return {eligible,resolved,unreviewed,excluded,rate:eligible?resolved/eligible*100:null};}
const AUDIT_LABELS=Object.freeze({missing_dirs:'نقص تقارير المديريات',missing_prices:'نقص رصد الأسعار',usd_missing:'غياب سعر الدولار',gas_unknown:'نقص بيانات الغاز',basket_missing:'نقص مكونات السلة',general_action:'إجراء دون مخالفة مصرح بها',firms_viols:'تعارض المنشآت والمخالفات',evidence_classification:'مراجعة تصنيف الدليل',invalid_numeric:'قيمة رقمية غير صالحة',invalid_price:'سعر غير صالح',duplicate_evidence:'تكرار معرف الدليل',unlinked_evidence:'مراجعة ربط الدليل',outlier_candidate:'انحراف سعري مرشح للمراجعة',missing_counts:'نقص حقول الأعداد'});
function auditLabel(code){return AUDIT_LABELS[code]||'ملاحظة تحتاج مراجعة';}
function auditCategory(code){return ['missing_dirs','missing_prices','usd_missing','gas_unknown','basket_missing','missing_counts'].includes(code)?'نقص التغطية والرصد':['invalid_numeric','invalid_price','duplicate_evidence'].includes(code)?'أخطاء رقمية وبنيوية':code==='outlier_candidate'?'مراجعة سعرية':'تعارض أو تصنيف رقابي';}
function recallWeight(row){const w=number(row.weightKg,{positive:true}),q=number(row.qty);if(w.state==='invalid')return null;if(w.value!==null)return w.value;if(q.value===null)return null;const kg=row.unit==='طن'?q.value*1000:['كيلو','كجم'].includes(row.unit)?q.value:null;return kg===null||!Number.isFinite(kg)||kg>Number.MAX_SAFE_INTEGER?null:kg;}
function temporalBasketFx(series){
 const counts=new Map();for(const x of series)counts.set(x.date,(counts.get(x.date)||0)+1);const days=series.filter(x=>validDate(x.date)&&counts.get(x.date)===1).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const eligible=(test)=>days.filter(test);
 const baskets=eligible(x=>x.complete&&Number.isFinite(x.basket)&&x.basket>0),fx=eligible(x=>Number.isFinite(x.usd)&&x.usd>0),aligned=eligible(x=>x.complete&&Number.isFinite(x.basket)&&x.basket>0&&Number.isFinite(x.usd)&&x.usd>0);
 const pct=(a,k)=>{const basis=k==='basket'?'basketBasis':'fxBasis';return a.length<2||!a[0][basis]||a[0][basis]!==a.at(-1)[basis]?null:change(a[0][k],a.at(-1)[k]).pct;};
 const b=pct(aligned,'basket'),f=pct(aligned,'usd');
 return {basketCount:baskets.length,fxCount:fx.length,alignedCount:aligned.length,basketPct:pct(baskets,'basket'),fxPct:pct(fx,'usd'),gapPct:b===null||f===null?null:b-f,alignedFrom:aligned[0]?.date||null,alignedTo:aligned.at(-1)?.date||null};
}
function auditSnapshot(s){const flags=[];const add=(code,text,refs=[])=>flags.push({code,text,refs});const c=s.coverage;
 if(c.missingDirectorates.length)add('missing_dirs','مديريات بلا تقارير في النطاق: '+c.missingDirectorates.join('، '));
 if(c.items<s.catalog.length)add('missing_prices','أصناف غير مرصودة: '+(s.catalog.length-c.items)+' من '+s.catalog.length);
 if(s.metrics.usdSell.value===null)add('usd_missing','سعر بيع الدولار غير مرصود');
 if(s.metrics.gas.value===null||s.metrics.gas.known<s.reports.length)add('gas_unknown','رصد الغاز غير مثبت أو ناقص؛ لا يُفسر الغياب بأنه صفر توزيع');
 if(!s.basket.complete)add('basket_missing','السلة المقترحة غير مكتملة: '+s.basket.components.filter(x=>x.avg===null).map(x=>s.catalog.find(i=>i.id===x.id)?.name+' '+s.catalog.find(i=>i.id===x.id)?.unit).join('، '));
 for(const r of s.reports){const ref=[r.reportId||r.directorate+' '+r.visitDate],f=metric(r,'firmsCovered').value,v=metric(r,'violTotal').value,a=metric(r,'actTotal').value;
 if(f===0&&v>0)add('firms_viols',r.directorate+' '+r.visitDate+': مخالفات مصرح بها مع صفر زيارات منشآت؛ يحتاج مراجعة.',ref);
 if(v===0&&a>0)add('general_action',r.directorate+' '+r.visitDate+': إجراءات دون مخالفات؛ قد تكون رقابة عامة، يلزم التصنيف.',ref);
 if(a===null||f===null||v===null)add('missing_counts',r.directorate+' '+r.visitDate+': حقول عد ناقصة أو غير صالحة.',ref);
 for(const [k,m] of Object.entries(REGISTRY))if(m.field&&metric(r,m.field).state==='invalid')add('invalid_numeric',r.directorate+' '+r.visitDate+': قيمة غير صالحة في '+m.label,ref);
 for(const i of s.catalog)if(price(r,i.id).state==='invalid')add('invalid_price',r.directorate+' '+r.visitDate+': سعر غير صالح: '+i.name+' '+i.unit,ref);
 }
 const seenEvidence=new Set(),reportIds=new Set(s.reports.map(r=>r.reportId).filter(Boolean));for(const e of s.evidence){const ref=[e.violationId||e.reportId||'سجل دليل'];if(e.violationId&&seenEvidence.has(e.violationId))add('duplicate_evidence','معرف دليل مكرر؛ يلزم التدقيق.',ref);if(e.violationId)seenEvidence.add(e.violationId);if(!e.reportId||!reportIds.has(e.reportId))add('unlinked_evidence','دليل دون رابط تقرير متاح في النطاق؛ يحتاج مراجعة الرابط.',ref);if(/إحضار|احضار/.test(String(e.type||e.violationType||'')))add('evidence_classification','سجل أمر إحضار يحتاج تصنيفًا؛ لا يعد مخالفة تلقائيًا.',ref);}
 for(const p of s.prices){const byDay=new Map();for(const e of p.entries){if(!byDay.has(e.date))byDay.set(e.date,[]);byDay.get(e.date).push(e);}for(const entries of byDay.values()){if(entries.length<5||new Set(entries.map(e=>e.dir)).size<5)continue;const vals=entries.map(e=>e.val).sort((a,b)=>a-b),median=a=>(a[Math.floor((a.length-1)/2)]+a[Math.ceil((a.length-1)/2)])/2;const med=median(vals),mad=median(vals.map(v=>Math.abs(v-med)).sort((a,b)=>a-b));if(mad>0)for(const e of entries)if(Math.abs(e.val-med)*0.67449/mad>3.5)add('outlier_candidate',p.name+' '+p.unit+' — '+e.dir+' '+e.date+': قيمة مرشحة للمراجعة وليست خطأ مثبتًا.',[e.reportId].filter(Boolean));}}
 return flags;
}

// V343: read-only projection of accepted district report details; no persistence or network.
function makeSeizureProjection(number,validDate){
 const dirs=Object.freeze(['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة']);
 const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
 const present=x=>x!==null&&x!==undefined&&(typeof x!=='string'||x.trim()!=='');
 const txt=x=>typeof x==='string'?x.trim():typeof x==='number'&&Number.isFinite(x)?String(x):'';
 const meaningful=r=>isObject(r)&&([r.item,r.size,r.firm,r.qty].some(present)||(present(r.action)&&txt(r.action)!=='تحريز'));
 function parseReport(report){
  let extra=report.extraDataJson??report.extraData??report.reportExtra;
  let state='missing';const rows=[];let invalidRows=0;
  try{if(typeof extra==='string'&&extra.trim())extra=JSON.parse(extra);else if(typeof extra==='string')extra=null;}catch{extra=null;state='invalid';}
  if(extra!=null&&!isObject(extra))state='invalid';
  const input=isObject(extra)?extra.seizRows:null;
  const actions=isObject(extra?.actions)?extra.actions:{};
  const a5=number(actions.a5,{integer:true}),a6=number(actions.a6,{integer:true});
  if(input!=null&&!Array.isArray(input))state='invalid';
  if(Array.isArray(input)){
   state='empty';
   for(let i=0;i<input.length;i++){
    const r=input[i];
    if(!isObject(r)){invalidRows++;continue;}
    if(!meaningful(r))continue;
    const item=txt(r.item),size=txt(r.size),firm=txt(r.firm),action=txt(r.action),qty=number(r.qty);
    const kind=action==='تحريز'?'seizure':action==='إتلاف'?'destruction':'review';
    const dateRaw=txt(r.date),date=dateRaw&&validDate(dateRaw)?dateRaw:null;
    const malformed=[r.item,r.size,r.firm,r.action,r.date].some(x=>present(x)&&typeof x!=='string');
    const quality=kind==='review'||qty.state==='invalid'||(dateRaw&&!date)||malformed?'review':(!item||!size||!firm||qty.value===null||!date)?'partial':'complete';
    rows.push(Object.freeze({directorate:report.directorate,visitDate:report.visitDate,reportId:report.reportId||null,revision:report.revision??null,rowIndex:i,item,size,firm,action,kind,qty:qty.value,qtyState:qty.state,date,dateRaw,quality}));
   }
   state=rows.length?'details':invalidRows?'invalid':'empty';
  }
  return Object.freeze({directorate:report.directorate,visitDate:report.visitDate,reportId:report.reportId||null,revision:report.revision??null,state,rows:Object.freeze(rows),invalidRows,a5:Object.freeze(a5),a6:Object.freeze(a6),gap:!rows.length&&((a5.value??0)>0||(a6.value??0)>0)});
 }
 function summarize(reports){
  const s={reports:reports.length,reportsWithDetails:0,directoratesWithDetails:0,seizure:0,destruction:0,review:0,reviewRows:0,partial:0,invalidRows:0,missing:0,empty:0,invalid:0,gaps:0,a5:null,a6:null,a5Known:0,a6Known:0};
  const active=new Set();
  for(const r of reports){
   if(r.rows.length){s.reportsWithDetails++;active.add(r.directorate);}
   if(r.state==='missing'||r.state==='empty'||r.state==='invalid')s[r.state]++;
   if(r.gap)s.gaps++;
   s.invalidRows+=r.invalidRows;
   for(const k of ['a5','a6'])if(r[k].value!==null){s[k]=(s[k]??0)+r[k].value;s[k+'Known']++;}
   for(const row of r.rows){s[row.kind]++;if(row.quality==='partial')s.partial++;if(row.quality==='review')s.reviewRows++;}
  }
  s.directoratesWithDetails=active.size;
  for(const k of ['a5','a6'])if(s[k]!==null&&!Number.isSafeInteger(s[k]))s[k]=null;
  return Object.freeze(s);
 }
 function buildSnapshot(reports,scope={},sourceState={},parse=parseReport){
  const selected=Array.isArray(scope.dirs)?dirs.filter(d=>scope.dirs.includes(d)):dirs;
  const grouped=new Map(),conflicts=[...new Set(sourceState.conflicts||[])];let excluded=0;
  for(const r of reports||[]){
   if(!r||r._source!=='cloud'||!selected.includes(r.directorate)||!validDate(r.visitDate)){excluded++;continue;}
   if(scope.from&&r.visitDate<scope.from||scope.to&&r.visitDate>scope.to)continue;
   const key=JSON.stringify([r.directorate,r.visitDate]);if(conflicts.includes(key))continue;if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(r);
  }
  const accepted=[];
  for(const [key,group] of grouped){
   if(group.length===1){accepted.push(group[0]);continue;}
   const id=group[0].reportId;
   if(!id||group.some(r=>r.reportId!==id||!Number.isSafeInteger(Number(r.revision))||Number(r.revision)<1)){conflicts.push(key);continue;}
   const revision=Math.max(...group.map(r=>Number(r.revision)));
   const top=group.filter(r=>Number(r.revision)===revision),first=top[0];
   if(top.length>1&&(!first.payloadHash||top.some(r=>r.payloadHash!==first.payloadHash||JSON.stringify(r.extraDataJson??r.extraData??r.reportExtra)!==JSON.stringify(first.extraDataJson??first.extraData??first.reportExtra)))){conflicts.push(key);continue;}
   accepted.push(first);
  }
  const ids=new Map();for(const r of accepted)if(r.reportId)ids.set(r.reportId,(ids.get(r.reportId)||0)+1);
  const clean=accepted.filter(r=>{if(r.reportId&&ids.get(r.reportId)>1){conflicts.push(JSON.stringify([r.directorate,r.visitDate]));return false;}return true;});
  clean.sort((a,b)=>a.visitDate.localeCompare(b.visitDate)||dirs.indexOf(a.directorate)-dirs.indexOf(b.directorate));
  const parsed=Object.freeze(clean.map(parse));
  const summary=summarize(parsed);
  return Object.freeze({reports:parsed,rows:Object.freeze(parsed.flatMap(r=>r.rows)),summary,byDir:Object.freeze(selected.map(d=>Object.freeze({directorate:d,...summarize(parsed.filter(r=>r.directorate===d))}))),conflicts:Object.freeze(conflicts),excluded,sourceState:Object.freeze({stale:sourceState.stale===true,complete:sourceState.complete===true&&!conflicts.length}),scope:Object.freeze({from:scope.from||'',to:scope.to||'',dirs:Object.freeze([...selected])})});
 }
 function createSession(){
  const cache=new WeakMap();
  const parse=r=>{
   // Normalized cloud reports use immutable JSON strings; do not cache mutable objects.
   if(typeof r.extraDataJson!=='string')return parseReport(r);
   const hit=cache.get(r),key=[r.directorate,r.visitDate,r.reportId,r.revision,r.extraDataJson];
   if(hit&&key.every((x,i)=>x===hit.key[i]))return hit.value;
   const value=parseReport(r);cache.set(r,{key,value});return value;
  };
  return Object.freeze({buildSnapshot:(reports,scope,state)=>buildSnapshot(reports,scope,state,parse)});
 }
 return Object.freeze({meaningful,parseReport,buildSnapshot,createSession,summarize:s=>s.summary,detailRows:s=>s.rows});
}
const seizureProjection=makeSeizureProjection(number,validDate);
return Object.freeze({VERSION,PRICE_CATALOG_REVISION,seizureProjection,catalogPriceReset,catalogPriceMap,BASKET,number,metric,price,stats,aggregate,basket,validDate,validatePeriods,change,coverage,snapshotKey,simulate,REGISTRY,snapshot,inScope,auditSnapshot,auditLabel,auditCategory,temporalBasketFx,recallWeight,verifiedFollowup,gasAgentKey,gasRowInfo,gasDetails,gasRegistryV24Snapshot,gasRegistryV24Analytics,canonical,fxObservationPayload,fxPopulation,fxMean});
});
