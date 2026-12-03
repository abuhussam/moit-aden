'use strict';
// Offline scoring for a private, frozen, human-annotated acceptance set.
// This tool never reads or sends original documents; output is aggregate only.
const MIN={gasPrint:25,gasHand:15,pricePdf:20,priceImage:20,fullReport:10,difficult:10};
function score(input){
 const fail=reason=>({status:'BLOCKED',reason,metrics:null});
 if(!input||!Array.isArray(input.documents)||input.documents.length>1000)return fail('INVALID_MANIFEST');
 const counts={},hashes=new Set(),ids=new Set(),templates=new Map();let fields=0,a=0,aWrong=0,missingPages=0,hallucinatedA=0,duplicates=0;
 const exact=(x,y)=>x&&y&&x.key===y.key&&x.page===y.page&&x.row===y.row&&x.column===y.column&&x.directorate===y.directorate&&x.date===y.date&&x.value===y.value&&x.unit===y.unit&&x.identity===y.identity;
 for(const doc of input.documents){
  if(!doc||typeof doc.id!=='string'||ids.has(doc.id)||!(/^[a-f0-9]{64}$/.test(doc.sha256||''))||hashes.has(doc.sha256)||!Object.hasOwn(MIN,doc.type)||!Number.isSafeInteger(doc.pageCount)||doc.pageCount<1||!Array.isArray(doc.pagesProcessed)||!Array.isArray(doc.truth)||!Array.isArray(doc.candidates)||typeof doc.template!=='string'||!doc.template)return fail('INVALID_OR_DUPLICATE_DOCUMENT');
  ids.add(doc.id);hashes.add(doc.sha256);counts[doc.type]=(counts[doc.type]||0)+1;
  const seen=new Set(doc.pagesProcessed);if(seen.size!==doc.pagesProcessed.length||[...seen].some(p=>!Number.isSafeInteger(p)||p<1||p>doc.pageCount))return fail('INVALID_PAGE_MANIFEST');
  missingPages+=doc.pageCount-seen.size;
  const truth=new Map(),results=new Map();const name=doc.type+':'+doc.template;
  const t=templates.get(name)||{type:doc.type,truth:0,extracted:0,correct:0,covered:0,verified:0,verifiedCorrect:0,hallucinated:0};
  for(const f of doc.truth){
   if(!f||typeof f.id!=='string'||truth.has(f.id)||typeof f.readable!=='boolean'||!Number.isSafeInteger(f.page)||f.page<1||f.page>doc.pageCount||!Number.isSafeInteger(f.row)||f.row<1||typeof f.key!=='string'||typeof f.column!=='string'||typeof f.identity!=='string'||typeof f.unit!=='string'||typeof f.directorate!=='string'||typeof f.date!=='string'||!(typeof f.value==='string'||typeof f.value==='number'&&Number.isFinite(f.value)||f.value===null))return fail('INVALID_TRUTH');
   truth.set(f.id,f);if(f.readable){t.truth++;if(typeof f.value==='number')fields++;}
  }
  for(const c of doc.candidates){
   if(!c||typeof c.id!=='string'||!['A','B','C','D'].includes(c.state))return fail('INVALID_CANDIDATE');
   if(results.has(c.id))duplicates++;else results.set(c.id,c);
   const f=truth.get(c.id),correct=!!f&&f.readable&&exact(c,f);
   if(c.value!==null&&c.value!==undefined){t.extracted++;if(correct)t.correct++;if(!f||!f.readable)t.hallucinated++;}
   if(c.state==='A'){a++;t.verified++;if(correct)t.verifiedCorrect++;else aWrong++;if(!f||!f.readable)hallucinatedA++;}
  }
  for(const f of truth.values())if(f.readable){const c=results.get(f.id);if(c&&c.value!==null&&c.value!==undefined)t.covered++;}
  templates.set(name,t);
 }
 const ratio=(n,d)=>d?n/d:null;
 const metrics=[...templates.entries()].map(([template,t])=>({template,type:t.type,truth:t.truth,extracted:t.extracted,correct:t.correct,covered:t.covered,verified:t.verified,verifiedCorrect:t.verifiedCorrect,hallucinated:t.hallucinated,accuracy:ratio(t.correct,t.extracted),coverage:ratio(t.covered,t.truth),verifiedPrecision:ratio(t.verifiedCorrect,t.verified),verifiedCoverage:ratio(t.verifiedCorrect,t.truth)}));
 const issues=[];
 if(input.provenance!=='HUMAN_REVIEWED_FROZEN_ACCEPTANCE'||typeof input.freezeRef!=='string'||input.freezeRef.length<8)issues.push('PROVENANCE_UNVERIFIED');
 if(input.documents.length<100||Object.entries(MIN).some(([k,n])=>(counts[k]||0)<n))issues.push('DOCUMENT_SAMPLE_INCOMPLETE');
 if(fields<3000)issues.push('NUMERIC_SAMPLE_INCOMPLETE');
 if(!a)issues.push('NO_VERIFIED_FIELDS');
 if(aWrong||hallucinatedA||duplicates||missingPages)issues.push('INTEGRITY_FAILURE');
 for(const t of metrics){
  const pdf=t.type==='pricePdf',printed=['gasPrint','priceImage'].includes(t.type);
  if(pdf||printed){if(t.accuracy===null||t.accuracy<(pdf?.995:.98)||t.coverage===null||t.coverage<(pdf?.95:.90)||t.verifiedCoverage===null||t.verifiedCoverage<(pdf?.90:.80))issues.push('TEMPLATE_THRESHOLD_FAILED');}
 }
 // A PASS is a dataset score, not independent proof of authenticity or production readiness.
 return {status:issues.includes('INTEGRITY_FAILURE')||issues.includes('TEMPLATE_THRESHOLD_FAILED')?'FAIL':issues.length?'BLOCKED':'PASS_DATASET_SCORE_ONLY',issues:[...new Set(issues)],documents:input.documents.length,numericTruthFields:fields,counts,verifiedFields:a,wrongVerifiedFields:aWrong,hallucinatedVerifiedFields:hallucinatedA,duplicates,missingPages,metrics};
}
module.exports={score};
if(require.main===module){const fs=require('node:fs');if(!process.argv[2]){console.log(JSON.stringify({status:'BLOCKED',reason:'PRIVATE_FROZEN_ACCEPTANCE_MANIFEST_REQUIRED'}));process.exitCode=2;}else{const result=score(JSON.parse(fs.readFileSync(process.argv[2],'utf8')));console.log(JSON.stringify(result,null,2));if(result.status!=='PASS_DATASET_SCORE_ONLY')process.exitCode=2;}}
