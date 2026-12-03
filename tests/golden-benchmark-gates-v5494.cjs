'use strict';
function acceptance(scorer,client){
 let checks=0;const ok=(v,m)=>{if(!v)throw Error('FAIL: '+m);checks++};
 const {score}=scorer,f={id:'f1',key:'price:o11',value:35000,unit:'20 لتر',identity:'o11',page:1,row:4,column:'current',directorate:'المعلا',date:'2026-12-03',readable:true};
 const doc={id:'fixture',sha256:'a'.repeat(64),type:'pricePdf',template:'T1',pageCount:1,pagesProcessed:[1],truth:[f],candidates:[{...f,state:'B'}]};
 let s=score({documents:[doc]});ok(s.status!=='PASS_DATASET_SCORE_ONLY'&&s.issues.includes('NO_VERIFIED_FIELDS')&&s.metrics[0].accuracy===1&&s.metrics[0].verifiedCoverage===0,'cannot pass by abstaining');
 s=score({documents:[{...doc,candidates:[{...f,value:350000,state:'A'}]}]});ok(s.status==='FAIL'&&s.wrongVerifiedFields===1,'wrong A blocks');
 s=score({documents:[{...doc,candidates:[{...f,state:'A',id:'invented'}]}]});ok(s.hallucinatedVerifiedFields===1&&s.status==='FAIL','hallucination blocks');
 s=score({documents:[{...doc,candidates:[{...f,state:'A'},{...f,state:'A'}]}]});ok(s.duplicates===1&&s.status==='FAIL','duplicate blocks');
 s=score({documents:[{...doc,pagesProcessed:[],candidates:[]}]});ok(s.missingPages===1&&s.status==='FAIL','missing page blocks');
 s=score({documents:[doc,{...doc,id:'second'}]});ok(s.status==='BLOCKED'&&s.reason==='INVALID_OR_DUPLICATE_DOCUMENT','duplicate file hash blocks');
 s=score({documents:[{...doc,candidates:[{...f,state:'A',unit:'8 لتر'}]}]});ok(s.wrongVerifiedFields===1,'identity and unit required');
 s=score({documents:[]});ok(s.status==='BLOCKED'&&s.numericTruthFields===0,'empty benchmark blocked');
 const box={};new Function('globalThis',client)(box);const E=box.MoitVerified5494;
 const rows=[['مديرية: المعلا'],['التاريخ: 2026-12-03'],['الصنف','العبوة','السعر السابق','السعر الحالي'],['زيت ماليزي','20 لتر','33000','35000']];
 const items=rows.flatMap((r,i)=>r.map((str,j)=>({str,height:12,transform:[12,0,0,12,400-j*100,450-i*24+(j===2?1:0)]})));
 const native=E.nativeRows(items,{transform:[1,0,0,-1,0,500]});
 ok(native.length===4&&native[3].length===4,'font-scaled native geometry');
 const p={fromPdf:true,fileHash:'a'.repeat(64),pageNum:1,textRows:native},catalog=[{id:'o11',name:'زيت ماليزي',unit:'20 لتر'}],scope={dir:'المعلا',date:'2026-12-03'};
 let out=E.analyzeDocument([p,p,{fromPdf:false,pageNum:1}],catalog,scope);
 ok(out.pageCount===3&&out.pages[0].candidates[0].value===35000&&out.pages[1].state==='DUPLICATE'&&out.pages[2].state==='UNREADABLE'&&!out.bulkAllowed,'document manifest duplicate/unreadable');
 const p2={...p,pageNum:2,textRows:native.map((r,i)=>i===0?[{...r[0],s:'مديرية: دار سعد'}]:r)};
 out=E.analyzeDocument([p,p2],catalog,scope);ok(out.state==='CONFLICT'&&out.pages.every(p=>p.candidates.every(c=>c.verificationState==='C')),'whole document scope conflict');
 let threw=false;try{E.nativeRows([{str:'x',transform:[0,12,0,12,1,1]}],{transform:[1,0,0,-1,0,500]})}catch(e){threw=e.message==='PDF_TEXT_ORIENTATION_UNVERIFIED'}ok(threw,'orientation unverified');
 ok(E.analyzeDocument(Array(31).fill(p),catalog,scope).issues[0].code==='DOCUMENT_PAGE_LIMIT','page count no truncation');
 return {checks,realProviderCalls:0,scope:'synthetic benchmark guards and PDF geometry'};
}
module.exports={acceptance};
if(require.main===module){const fs=require('node:fs');console.log(JSON.stringify(acceptance(require('../tools/v5494/score-golden-benchmark.cjs'),fs.readFileSync('ai-client-v54.7.js','utf8'))));}
