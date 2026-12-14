/* Pure registry planning core. No IO, no provider calls, no mutation of sources. */
var GasAgentRecoveryV2=(function(){
'use strict';
const DIRS=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'];
const FIELDS=['name','addr','phone','phone2','notes','coverage','type','status'];
const str=v=>v==null?'':String(v).trim();
const strict=v=>str(v).normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/\s+/g,' ').trim();
const loose=v=>strict(v).replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
const compact=v=>loose(v).replace(/\s/g,'');
const digits=v=>str(v).replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776));
const dir=v=>{const n=strict(v);return n==='صيرة'||n==='كريتر'||n==='صيرة(كريتر)'?DIRS[0]:DIRS.includes(n)?n:'';};
const key=(d,n)=>dir(d)+'|'+strict(n);
const absent=v=>!str(v)||/^(?:[-—–]+|لا يوجد|غير متوفر|غير مرصود|لايوجد|لا ينطبق)$/u.test(strict(v));
const safe=v=>!/[^\S\r\n]*[\u0000-\u001f\u007f]/.test(str(v))&&!/^[=+@-]/.test(str(v));
const personName=v=>typeof v==='string'&&!absent(v)&&safe(v)&&safe(strict(v))&&strict(v).length<=160&&/[\u0621-\u064A\p{L}]/u.test(strict(v))&&!/^(?:ال)?(?:اجمالي|إجمالي|مجموع|المجموع|الاجمالي|الإجمالي|اسم الوكيل|الوكيل|الملاحظات|الإسم|الاسم)(?:\s|$)/u.test(strict(v));
function phoneParts(v){
 if(v!=null&&typeof v!=='string'&&!(typeof v==='number'&&Number.isSafeInteger(v)))return {valid:false,values:[],raw:''};
 if(absent(v))return {valid:true,values:[]};
 const src=digits(v);
 const pieces=src.split(/\s*(?:[,،;؛\/\n]|\s+-\s+|-(?=7\d{8}(?:$|[\s,،;؛\/])))\s*/).map(x=>x.replace(/[ ()-]/g,'')).filter(Boolean);
 const values=[];
 for(let p of pieces){if(/^(?:\+967|00967)7\d{8}$/.test(p))p=p.replace(/^(?:\+967|00967)/,'');if(!/^7\d{8}$/.test(p))return {valid:false,values:[],raw:src};if(!values.includes(p))values.push(p);}
 return {valid:values.length>0&&values.length<=2,values:values.length<=2?values:[],raw:src};
}
const uniq=xs=>Array.from(new Set(xs.filter(x=>!absent(x))));
const counts=xs=>xs.reduce((m,x)=>(m[x]=(m[x]||0)+1,m),{});
function tokenClose(a,b){if(a===b)return true;if(Math.abs(a.length-b.length)>1||Math.min(a.length,b.length)<4)return false;
 let i=0,j=0,edits=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue;}if(++edits>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}}return edits+(i<a.length||j<b.length?1:0)<=1;}
function nearName(a,b){return nearTokens(loose(a).split(' '),loose(b).split(' '));}
function nearTokens(x,y){if(x.length<3||y.length<3||Math.abs(x.length-y.length)>1)return false;
 if(x.length===y.length){let exact=0,near=0;for(let i=0;i<x.length;i++){if(x[i]===y[i])exact++;else if(tokenClose(x[i],y[i]))near++;}return exact>=2&&exact+near===x.length&&near===1;}
 const shorter=x.length<y.length?x:y,longer=x.length<y.length?y:x;return shorter.length>=3&&shorter[0]===longer[0]&&shorter[shorter.length-1]===longer[longer.length-1]&&shorter.every(t=>longer.includes(t));}

// Accept real spreadsheet date serials or valid date text, not arbitrary Date.parse guesses.
function reportDate(v){
 let s;if(typeof v==='number'&&Number.isSafeInteger(v)&&v>=43831&&v<=73050){s=new Date(Date.UTC(1899,11,30)+v*86400000).toISOString().slice(0,10);}else if(typeof v==='string')s=digits(v);else return '';
 const a=s.match(/^(\d{4})([-/])(\d{1,2})\2(\d{1,2})$/),b=s.match(/^(\d{1,2})([-/])(\d{1,2})\2(\d{4})$/);if(!a&&!b)return '';
 const y=+(a?a[1]:b[4]),m=+(a?a[3]:b[3]),d=+(a?a[4]:b[1]),dt=new Date(Date.UTC(y,m-1,d));if(y<2020||y>2099||dt.getUTCFullYear()!==y||dt.getUTCMonth()+1!==m||dt.getUTCDate()!==d)return '';
 return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
}
function extract(grid){
 if(!Array.isArray(grid)||!grid.length)throw Error('REPORT_HEADERS_MISSING');
 const h=grid[0],col=n=>{const i=h.indexOf(n);if(i<0||h.lastIndexOf(n)!==i)throw Error('REPORT_HEADER:'+n);return i;};
 const di=col('المديرية'),dt=col('تاريخ النزول'),gi=col('تفاصيل كشف الغاز (JSON)'),id=col('reportId'),rv=col('revision');
 const groups=new Map(), rejected=[],reportKeys=new Map(),reportIds=new Map(),stats={reports:0,gasReports:0,gasRows:0,invalidReports:0,duplicateReportScopes:0,duplicateReportIds:0,invalidReportSources:0};
 // A duplicate report scope is not guessed or resolved here. Quarantine all copies.
 for(let i=1;i<grid.length;i++){const r=grid[i]||[];if(!r[di]&&!r[dt]&&!r[id]&&!r[gi])continue;const scope=dir(r[di])+'|'+reportDate(r[dt]),rid=str(r[id]);reportKeys.set(scope,(reportKeys.get(scope)||0)+1);if(rid)reportIds.set(rid,(reportIds.get(rid)||0)+1);}
 for(let i=1;i<grid.length;i++){
  const r=grid[i]||[];if(!r[di]&&!r[dt]&&!r[id]&&!r[gi])continue;stats.reports++;
  const d=dir(r[di]),date=reportDate(r[dt]),reportId=str(r[id]),revision=Number(r[rv]),scope=d+'|'+date;
  if(reportId&&reportIds.get(reportId)>1){if(reportKeys.get(scope)>1)stats.duplicateReportScopes++;stats.duplicateReportIds++;rejected.push({reason:'DUPLICATE_REPORT_ID',reportId,date,directorate:d,sheetRow:i+1});continue;}
  if(!d||!date||!reportId||!Number.isSafeInteger(revision)||revision<1){stats.invalidReportSources++;rejected.push({reason:'INVALID_REPORT_SOURCE',reportId,date,directorate:d,sheetRow:i+1});continue;}
  if(reportKeys.get(scope)>1){stats.duplicateReportScopes++;rejected.push({reason:'DUPLICATE_REPORT_SCOPE',reportId,date,directorate:d});continue;}
  if(absent(r[gi]))continue;
  let rows;try{rows=typeof r[gi]==='string'?JSON.parse(r[gi]):r[gi];if(!Array.isArray(rows))throw Error();}catch(_){stats.invalidReports++;rejected.push({reason:'INVALID_JSON',reportId,date,directorate:d});continue;}
  if(!rows.length)continue;stats.gasReports++;stats.gasRows+=rows.length;
  rows.forEach((x,j)=>{
   const evidence={reportId,revision,date,directorate:d,sheetRow:i+1,row:j+1,sourcePage:x?.sourcePage??null,sourceRow:x?.sourceRow??null,raw:x};
   if(!d||!reportId||!Number.isSafeInteger(revision)||revision<1||!x||typeof x!=='object'||!personName(x.agent)){rejected.push({reason:'INVALID_AGENT_OR_SOURCE',...evidence});return;}
   const name=str(x.agent),k=key(d,name),g=groups.get(k)||{directorate:d,name,source:'historical',evidence:[]};
   g.evidence.push(evidence);groups.set(k,g);
  });
 }
 const candidates=Array.from(groups.values()).map(g=>{
  const issues=[],raw=g.evidence.map(e=>e.raw);
  const addresses=uniq(raw.filter(x=>typeof x.loc==='string').map(x=>str(x.loc))),parsed=raw.map(x=>phoneParts(x.phone)),phones=uniq(parsed.flatMap(x=>x.values));
  if(raw.some(x=>x.loc!=null&&typeof x.loc!=='string'))issues.push('INVALID_ADDRESS_TYPE');
  const states=uniq(raw.map(x=>str(x.status)));
  if(addresses.length>1)issues.push('MULTIPLE_ADDRESSES');
  if(addresses.some(x=>!safe(x)||x.length>300))issues.push('INVALID_ADDRESS');
  if(parsed.some(x=>!x.valid))issues.push('INVALID_PHONE');
  if(phones.length>2||new Set(parsed.filter(x=>x.values.length).map(x=>x.values.slice().sort().join('|'))).size>1)issues.push('MULTIPLE_PHONES');
  const isShowroom=states.includes('معرض الشركة'),other=states.some(x=>x!=='معرض الشركة');
  if(isShowroom&&other)issues.push('MIXED_TYPE');
  if(/معرض|محطة|شركة/u.test(g.name)&&!isShowroom)issues.push('AMBIGUOUS_ENTITY');
  if(states.includes('تغطية مربع وكيل'))issues.push('COVERAGE_REVIEW');
  return {...g,addr:addresses.length===1&&safe(addresses[0])?addresses[0]:'',phone:phones.length===1?phones[0]:phones.length===2&&!issues.includes('MULTIPLE_PHONES')?phones[0]:'',phone2:phones.length===2&&!issues.includes('MULTIPLE_PHONES')?phones[1]:'',type:isShowroom&&!other?'showroom':'agent',status:'',issues,observedStates:states,observedPhones:phones,observedAddresses:addresses};
 });
 return {stats:{...stats,candidates:candidates.length,rejected:rejected.length},candidates,rejected};
}
function plan(candidates,registry,source){
 if(!Array.isArray(candidates)||!Array.isArray(registry))throw Error('INVALID_PLAN_INPUT');
 const byKey=new Map(),byId=new Map(),looseMap=new Map(),phoneMap=new Map(),registryScopes=new Map();
 const push=(m,k,v)=>m.set(k,[...(m.get(k)||[]),v]);
 registry.forEach(a=>{if(!a.agentId||!dir(a.directorate)||!personName(a.name)||byId.has(a.agentId)||!Number.isSafeInteger(a.revision)||a.revision<1)throw Error('INVALID_REGISTRY');byId.set(a.agentId,a);push(registryScopes,dir(a.directorate),{agentId:a.agentId,tokens:loose(a.name).split(' ')});push(byKey,key(a.directorate,a.name),a);push(looseMap,dir(a.directorate)+'|'+compact(a.name),a);[...phoneParts(a.phone).values,...phoneParts(a.phone2).values].forEach(p=>push(phoneMap,p,a));});
 if([...byKey.values()].some(x=>x.length!==1))throw Error('DUPLICATE_REGISTRY');
 const groups=new Map(), candidateVariants=new Map(), candidatePhones=new Map(), candidateScopes=new Map(), candidateTokens=new Map();
 candidates=candidates.map(c=>c&&typeof c==='object'&&!Array.isArray(c)?c:{name:null,issues:['INVALID_ROW_TYPE']});
 candidates.forEach((c,i)=>{push(groups,c.agentId?'id|'+c.agentId:key(c.directorate,c.name),i);if(!dir(c.directorate)||!personName(c.name))return;push(candidateScopes,dir(c.directorate),i);candidateTokens.set(i,{key:key(c.directorate,c.name),tokens:loose(c.name).split(' ')});push(candidateVariants,dir(c.directorate)+'|'+compact(c.name),i);for(const p of uniq([...phoneParts(c.phone).values,...phoneParts(c.phone2).values]))push(candidatePhones,p,i);});
 const rows=candidates.map((c,i)=>{
  const d=dir(c.directorate),k=key(d,c.name),issues=Array.isArray(c.issues)?c.issues.slice():c.issues?['INVALID_ISSUES_TYPE']:[],mode=source||c.source||'excel';
  const result=(kind,extra={})=>({index:i,kind,directorate:d,name:str(c.name),source:mode,issues:[...new Set(issues)],candidate:c,...extra});
  if(!d||!personName(c.name))return result('INVALID');
  if(c.excluded)return result('EXCLUDED');
  const matches=byKey.get(k)||[];let old=c.agentId?byId.get(c.agentId):matches[0];
  if(c.agentId&&(!old||old.directorate!==d)){issues.push('UNKNOWN_OR_CROSS_SCOPE_ID');return result('REVIEW_CONFLICT');}
  if(old&&matches.some(a=>a.agentId!==old.agentId))issues.push('NAME_COLLISION');
  const variants=(looseMap.get(d+'|'+compact(c.name))||[]).filter(a=>a.agentId!==old?.agentId);
  const identityChanged=!old||key(d,old.name)!==k;
  if(identityChanged&&(variants.length||(candidateVariants.get(d+'|'+compact(c.name))||[]).some(j=>candidateTokens.get(j).key!==k)))issues.push('POSSIBLE_NAME_VARIANT');
  const tokens=candidateTokens.get(i).tokens;
  if(identityChanged&&((registryScopes.get(d)||[]).some(a=>a.agentId!==old?.agentId&&nearTokens(a.tokens,tokens))||(candidateScopes.get(d)||[]).some(j=>j!==i&&candidateTokens.get(j).key!==k&&nearTokens(candidateTokens.get(j).tokens,tokens))))issues.push('POSSIBLE_NAME_TYPO');
  const p1=phoneParts(c.phone),p2=phoneParts(c.phone2),ps=uniq([...p1.values,...p2.values]);
  if(!p1.valid||!p2.valid||ps.length>2)issues.push('INVALID_PHONE');
  const oldPhones=old?uniq([...phoneParts(old.phone).values,...phoneParts(old.phone2).values]):[];
  if(ps.some(p=>!oldPhones.includes(p)&&((phoneMap.get(p)||[]).some(a=>a.agentId!==old?.agentId)||(candidatePhones.get(p)||[]).some(j=>j!==i&&key(candidates[j].directorate,candidates[j].name)!==k&&(!c.agentId||candidates[j].agentId!==c.agentId)))))issues.push('SHARED_PHONE_REVIEW');
  for(const f of ['addr','notes','coverage'])if(!absent(c[f])&&(typeof c[f]!=='string'||!safe(c[f])||!safe(strict(c[f]))||str(c[f]).length>({addr:300,notes:1000,coverage:500}[f])))issues.push('INVALID_'+f.toUpperCase());
  if(c.type&&!['agent','showroom'].includes(c.type))issues.push('INVALID_TYPE');
  if(c.status&&!['ACTIVE','INACTIVE'].includes(c.status))issues.push('INVALID_STATUS');
  const signature=v=>JSON.stringify([v.directorate,v.agentId||'',...FIELDS.map(f=>v[f]??''),Array.isArray(v.issues)?v.issues.slice().sort():v.issues||[]]);
  const dup=groups.get(c.agentId?'id|'+c.agentId:k)||[];
  if(dup.length>1){if(dup.some(j=>signature(candidates[j])!==signature(c)||(candidates[j].issues||[]).length))issues.push('DUPLICATE_INPUT_CONFLICT');else if(i!==dup[0])return result('EXCLUDED',{reason:'DUPLICATE_INPUT_IDENTICAL'});}
  const desired=old?Object.fromEntries(FIELDS.map(f=>[f,str(old[f])])):{name:str(c.name),addr:'',phone:'',phone2:'',notes:'',coverage:'',type:'agent',status:''};
  const before=old?{...desired}:null;
  const incoming={...c,phone:p1.values[0]||'',phone2:p2.values[0]||p1.values[1]||''};if(p2.values.length>1||p1.values.length===2&&p2.values.length&&p1.values[1]!==p2.values[0])issues.push('AMBIGUOUS_PHONE_COLUMNS');
  for(const f of FIELDS){if(absent(incoming[f]))continue;if(old&&mode!=='excel'&&(f==='status'||f==='name'))continue;
    if(old&&mode!=='excel'&&!absent(old[f])&&(f==='phone'||f==='phone2'?phoneParts(old[f]).values.join('|')!==phoneParts(incoming[f]).values.join('|'):strict(old[f])!==strict(incoming[f]))){issues.push('HISTORICAL_CONFLICT_'+f.toUpperCase());continue;}
    if(old&&mode!=='excel'&&!absent(old[f]))continue;desired[f]=str(incoming[f]);
  }
  if(old&&old.status!==desired.status)issues.push('STATUS_CHANGE_REVIEW');
  const changes=FIELDS.filter(f=>!old?!!desired[f]:str(old[f])!==desired[f]);
  if(issues.length)return result('REVIEW_CONFLICT',{before,desired,agentId:old?.agentId||null,baseRevision:old?.revision||0,changes});
  if(!old)return result('ADD',{before,desired,agentId:null,baseRevision:0,changes,requiresStatus:!desired.status});
  return result(!changes.length?'UNCHANGED':changes.every(f=>absent(old[f]))?'ENRICH_MISSING':'UPDATE',{before,desired,agentId:old.agentId,baseRevision:old.revision,changes});
 });
 // Two input rows addressing the same current identity via name and ID must never be written twice.
 const targets=new Map();rows.forEach(r=>{if(r.agentId&&r.kind!=='EXCLUDED'&&r.kind!=='INVALID')push(targets,r.agentId,r);});
 for(const rs of targets.values())if(rs.length>1)for(const r of rs){r.kind='REVIEW_CONFLICT';r.issues.push('DUPLICATE_TARGET');}
 const finalNames=new Map();for(const r of rows)if(r.desired&&!['INVALID','EXCLUDED'].includes(r.kind))push(finalNames,key(r.directorate,r.desired.name),r);
 for(const rs of finalNames.values())if(rs.length>1)for(const r of rs){r.kind='REVIEW_CONFLICT';r.issues.push('FINAL_NAME_COLLISION');}
 return {rows,counts:counts(rows.map(r=>r.kind))};
}

// V2.3: historical identity-first policy. Strict Excel/manual planner remains unchanged.
// Only explicitly enumerated secondary-field issues may be deferred; unknown/identity issues fail closed.
const SECONDARY_ISSUES_V23=Object.freeze({
 MULTIPLE_ADDRESSES:['addr'],INVALID_ADDRESS:['addr'],INVALID_ADDRESS_TYPE:['addr'],INVALID_ADDR:['addr'],HISTORICAL_CONFLICT_ADDR:['addr'],
 MULTIPLE_PHONES:['phone','phone2'],INVALID_PHONE:['phone','phone2'],SHARED_PHONE_REVIEW:['phone','phone2'],AMBIGUOUS_PHONE_COLUMNS:['phone','phone2'],HISTORICAL_CONFLICT_PHONE:['phone','phone2'],HISTORICAL_CONFLICT_PHONE2:['phone','phone2'],
 INVALID_NOTES:['notes'],HISTORICAL_CONFLICT_NOTES:['notes'],INVALID_COVERAGE:['coverage'],HISTORICAL_CONFLICT_COVERAGE:['coverage'],COVERAGE_REVIEW:['coverage']
});
function historicalGenericName(v){
 const n=loose(v).replace(/[()（）]/g,'').trim();
 if(dir(v)||DIRS.some(d=>loose(d)===n))return true;
 return /^(?:غير\s*مسم[ىي]|بدون\s*(?:اسم|وكيل)|مجهول|غير\s*معلوم|غير\s*محدد|لا\s*يوجد|معرض(?:\s+الشركه)?|محطه(?:\s+الغاز)?|شركه(?:\s+الغاز)?|وكيل|مسوق|صرف\s*طبيعي|موقوف|تغطيه\s*مربع(?:\s*وكيل)?)$/u.test(n)
 ||/^(?:مخصص|مخصصات|حصة|حصه|اجمالي|مجموع|تم\s+توزيع|توزيع\s+الكميه|تغطيه\s+مربع|بدون\s+اسم)(?:\s|$)/u.test(n);
}
function planHistoricalIdentity(candidates,registry){
 const p=plan(candidates,registry,'historical');
 const owner=new Map(),byId=new Map(registry.map(a=>[a.agentId,a]));
 const put=(phone,k)=>{if(!owner.has(phone))owner.set(phone,new Set());owner.get(phone).add(k);};
 for(const a of registry)for(const f of ['phone','phone2'])for(const v of phoneParts(a[f]).values)put(v,key(a.directorate,a.name));
 for(const r of p.rows){
  if(!r.directorate||!personName(r.candidate?.name)||r.kind==='INVALID'||r.kind==='EXCLUDED')continue;
  const c=r.candidate,k=key(r.directorate,c.name);
  for(const v of [c.phone,c.phone2,...(Array.isArray(c.observedPhones)?c.observedPhones:[])])for(const ph of phoneParts(v).values)put(ph,k);
 }
 for(const r of p.rows){
  if(!r.desired||['INVALID','EXCLUDED'].includes(r.kind))continue;
  const old=r.agentId?byId.get(r.agentId):null,k=key(r.directorate,r.name),issues=new Set(r.issues);
  if(historicalGenericName(r.name))issues.add('GENERIC_HISTORICAL_NAME');
  // A phone appearing in another identity's evidence must not be allocated merely because its main field was blanked.
  const priorPhones=old?new Set(['phone','phone2'].flatMap(f=>phoneParts(old[f]).values)):new Set();
  const c=r.candidate;
  for(const v of [c.phone,c.phone2,...(Array.isArray(c.observedPhones)?c.observedPhones:[])]){
   for(const ph of phoneParts(v).values)if(!priorPhones.has(ph)&&[...(owner.get(ph)||[])].some(x=>x!==k))issues.add('SHARED_PHONE_REVIEW');
  }
  const hard=[],deferred=[],fields=new Set();
  for(const code of issues){
   if(Object.prototype.hasOwnProperty.call(SECONDARY_ISSUES_V23,code)){deferred.push(code);for(const f of SECONDARY_ISSUES_V23[code])fields.add(f);}
   else hard.push(code);
  }
  // A known historical source does not authorize changing an existing identity, type or current status.
  if(old&&r.desired.name!==old.name)hard.push('IDENTITY_CHANGE_REVIEW');
  if(old&&r.desired.type!==str(old.type))hard.push('TYPE_CHANGE_REVIEW');
  if(old&&r.desired.status!==str(old.status))hard.push('STATUS_CHANGE_REVIEW');
  r.issues=[...new Set(hard)];
  r.deferredIssues=deferred;r.deferredFields=[...fields];
  for(const f of fields)r.desired[f]=old?str(old[f]):'';
  r.missingFields=['phone','addr'].filter(f=>absent(r.desired[f]));
  r.changes=FIELDS.filter(f=>old?str(old[f])!==r.desired[f]:!!r.desired[f]);
  if(r.issues.length){r.kind='REVIEW_CONFLICT';continue;}
  if(!old){r.desired.status='';r.changes=r.changes.filter(f=>f!=='status');r.kind='ADD';r.requiresStatus=true;continue;}
  r.kind=!r.changes.length?'UNCHANGED':r.changes.every(f=>absent(old[f]))?'ENRICH_MISSING':'UPDATE';
 }
 p.counts=counts(p.rows.map(r=>r.kind));
 p.policy='identity-first-v23';
 p.deferredRows=p.rows.filter(r=>['ADD','ENRICH_MISSING','UNCHANGED'].includes(r.kind)&&r.deferredIssues?.length).length;
 p.incompleteAdds=p.rows.filter(r=>r.kind==='ADD'&&r.missingFields?.length).length;
 return p;
}

return {DIRS,FIELDS,str,strict,loose,compact,dir,key,phoneParts,personName,nearName,reportDate,extract,plan,planHistoricalIdentity};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GasAgentRecoveryV2;
