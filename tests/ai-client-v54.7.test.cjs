const fs=require('node:fs'),path=require('node:path');
function acceptance(ai){
 const checks=[],ok=(v,k)=>{if(!v)throw Error('FAIL '+k);checks.push(k)};
 const row=(...xs)=>xs.map((s,i)=>({s,x:500-i*100}));
 const fixture={route:'text',textRows:[row('مديرية: المعلا'),row('التاريخ: ٢٠٢٦-١٢-٠١'),row('محطة: جعولة'),row('اسم الوكيل','الكمية','الحالة','رقم الجوال'),row('وكيل أ','٠','موقف','٧٧١٢٣٤٥٦٧'),row('وكيل ب','۱۰۰','صرف طبيعي',''),row('الإجمالي','100')]};
 const changed=(index,replacement)=>({...fixture,textRows:fixture.textRows.map((r,i)=>i===index?replacement:r)});
 const rects=ai.gasRects554(ai.gasTemplate554(),941,1280);ok(rects.length===6&&rects.every(r=>r[2]>0&&r[3]>0),'template bounds');
 ok(rects.every(([x,y,w,h])=>y+h<=180||x+w<=185||x>=837),'template excludes name address phone columns');
 for(const bad of [[],[[0,0,2,1]],[[.1,.1,.1,.2]],[[0,0,NaN,1]]]){let refused=false;try{ai.gasRects554(bad,941,1280)}catch(e){refused=e.code==='OCR_REDACTION_REQUIRED'}ok(refused,'invalid selection refused')}
 const rg=[{name:'وكيل تجريبي',addr:'موقع',phone:'123'}],ident={agent:'ROW-19',row:19},pdf={textRows:[row('١٩','وكيل تجريبي','100')]};
 ok(ai.gasIdentity554(ident,pdf,rg)?.phone==='123','exact local registry match');
 ok(ai.gasIdentity554(ident,{},rg)===null,'raster serial never guessed as roster index');
 ok(ai.gasIdentity554(ident,pdf,[...rg,...rg])===null,'ambiguous identity not guessed');
 ok(ai.gasIdentity554({...ident,row:20},pdf,rg)===null,'wrong row token refused');
 const w=941,h=1280,px=new Uint8ClampedArray(w*h*4).fill(255);const line=(x,y)=>{let p=(y*w+x)*4;px[p]=px[p+1]=px[p+2]=0;};for(const x of [15,118,186,302,568,835,903])for(let y=182;y<=1167;y++)line(x,y);for(const y of [182,264,1085,1167])for(let x=15;x<=903;x++)line(x,y);const auto=ai.gasSimpleTemplate555(px,w,h);ok(auto?.length===3,'known layout simple automatic proposal');ok(auto.every(r=>r[3]<=182/h||r[0]>=118/w&&r[2]<=186/w||r[0]>=835/w),'auto proposal excludes private notes and identities');ok(ai.gasSimpleTemplate555(new Uint8ClampedArray(w*h*4).fill(255),w,h)===null,'unknown template no automatic proposal');
 ok(ai.gasBlankNotes555(px,w,h,null).length===0,'no template no blank inference');
 for(const y of [600,900])for(let x=15;x<=903;x++)line(x,y);const blank=ai.gasBlankNotes555(px,w,h,auto);ok(blank.length===2,'known form scans actual blank notes without ReferenceError');ok(blank.every(r=>r[0]>=0&&r[1]>=0&&r[0]+r[2]<118&&r[1]+r[3]<=1085),'blank notes restricted to allowed interior');for(const r of blank){const x=r[0]+Math.floor(r[2]/2),y=r[1]+Math.floor(r[3]/2);line(x,y);}ok(ai.gasBlankNotes555(px,w,h,auto).length===0,'nonblank note cells never inferred blank');const good=ai.localGasPage(fixture);
 ok(good?.rows.length===2&&good.rows[0].qty===0&&good.rows[1].qty===100,'local complete coordinate table, Arabic/Persian digits and zero');
 ok(good.directorate==='المعلا'&&good.visitDate==='2026-12-01'&&good.station==='جعولة','explicit metadata');
 ok(good.rows[0].phone==='٧٧١٢٣٤٥٦٧'&&ai.privateText(good.rows[0].phone),'private local data stays local');
 ok(ai.localGasPage(changed(6,row('الإجمالي','101')))===null,'declared total mismatch rejected');
 ok(ai.localGasPage(changed(4,row('وكيل أ','','موقف','٧٧١٢٣٤٥٦٧')))===null,'missing quantity not zero');
 ok(ai.localGasPage(changed(3,row('اسم الوكيل','الكمية','الكمية','رقم الجوال')))===null,'ambiguous columns rejected');
 ok(ai.localGasPage({...fixture,textRows:fixture.textRows.slice(0,-1)})===null,'no explicit total no local acceptance');
 ok(ai.localGasPage({...fixture,route:'vision'})===null,'raster never qualifies as digital table');
 ok(ai.localGasPage(changed(1,row('التاريخ: 2026-02-30')))===null,'invalid source date rejected');
 ok(ai.localGasPage(changed(5,row('وكيل ب','100','غير مفهوم','')))===null,'unknown status rejected');
 ok(ai.localGasPage({...fixture,textRows:[...fixture.textRows,row('unparsed footer')]})===null,'unparsed content rejected');
 const merged=ai.mergeGasPages([{id:1,result:good},{id:2,result:{rows:[{agent:'ج',qty:null}]}}]);
 ok(merged.rows.length===3&&merged.rows[2].sourcePage===2&&merged.rows[2].qty===null,'page order and missing quantity preserved');
 const rejects=(fn,code)=>{try{fn();return false}catch(e){return e.code===code}};
 ok(rejects(()=>ai.mergeGasPages([{id:1,result:good},{id:2,result:null}]),'GAS_INCOMPLETE'),'partial merge forbidden');
 ok(rejects(()=>ai.mergeGasPages([{id:1,result:good},{id:2,result:{rows:[]}}]),'GAS_INCOMPLETE'),'empty page requires explicit noData');
 ok(rejects(()=>ai.mergeGasPages([{id:1,result:good},{id:2,result:{station:'العريش',rows:[{agent:'ج',qty:1}]}}]),'GAS_SCOPE_CONFLICT'),'scope conflict forbidden');
 let starts=0;const button={disabled:false,click(){starts++;}};
 ok(!ai.startPreparedDocument56(button,()=>false,1)&&starts===0,'stale preparation never starts analysis');
 ok(!ai.startPreparedDocument56(button,()=>true,0)&&!ai.startPreparedDocument56(null,()=>true,1)&&starts===0,'empty or missing source never starts analysis');
 button.disabled=true;ok(!ai.startPreparedDocument56(button,()=>true,1)&&starts===0,'busy analysis never duplicates dispatch');button.disabled=false;
 ok(ai.startPreparedDocument56(button,()=>true,1)&&starts===1,'prepared public document uses existing handler once');
 const dailySources=['LOCAL_GLOBAL_DAILY','LOCAL_PROJECT_DAILY','HISTORY_HOLD','PROVIDER_OR_LEGACY_GLOBAL_DAILY','PROVIDER_PROJECT_DAILY'];
 ok(new Set(dailySources.map(ai.quotaDailyMessage56)).size===5&&dailySources.every(s=>ai.quotaDailyMessage56(s).includes('لم تُرسل الصورة')),'each confirmed daily source has a unique actionable message');
 const partialReview=ai.gasReviewSnapshot56([{id:1,result:good},{id:2,result:null,errorCode:'QUOTA_DAILY'},{id:3,result:null,blocked:true}]);
 ok(!partialReview.complete&&partialReview.completed===1&&partialReview.total===3&&partialReview.data.rows.length===2,'partial review shows successful rows without approval');
 ok(partialReview.pending[0].code==='QUOTA_DAILY'&&partialReview.pending[1].unknown===true,'pending reason and unknown state retained');
 ok(ai.gasReviewSnapshot56([{id:1,result:good},{id:2,result:{rows:[],noData:true}}]).complete,'explicit empty page counts as completed');
 ok(ai.gasReviewSnapshot56([{id:1,result:null}]).data===null,'no fabricated data on total failure');
 for(const count of [1,5,10,20,50]){
   const pages=Array.from({length:count},(_,i)=>({id:i+1,result:i===count-1?null:{rows:[{agent:'وكيل',qty:i}]},errorCode:'QUOTA_DAILY'}));
   const snapshot=ai.gasReviewSnapshot56(pages);
   ok(snapshot.total===count&&snapshot.completed===count-1&&!snapshot.complete&&(snapshot.data?.rows.length||0)===count-1&&snapshot.pending.length===1,'coverage '+count+' pages, last failure retained');
   pages[count-1].result={rows:[{agent:'وكيل',qty:0}]};const done=ai.gasReviewSnapshot56(pages);
   ok(done.complete&&done.data.rows.length===count&&done.data.rows.every((row,i)=>row.sourcePage===i+1),'resume '+count+' pages in original order');
 }
 const partialTotals=ai.mergeGasPages([{id:1,directGas5533:true,result:{declaredTotal:10,rows:[{agent:null,qty:9,phone:'770'}]}},{id:2,directGas5533:true,result:{rows:[{agent:'ب',qty:0}]}}]);
 ok(partialTotals.rows.length===2&&partialTotals.rows[0].phone==='770'&&partialTotals.declaredTotal===null&&partialTotals.declaredTotals.length===1,'direct partial totals and unreadable names survive');
 ok(!ai.gasPrintedTotalsMatch56(partialTotals.rows,partialTotals.declaredTotals),'mismatch is a review gate not a dropped page');
 partialTotals.rows[0].qty=10;ok(ai.gasPrintedTotalsMatch56(partialTotals.rows,partialTotals.declaredTotals),'corrected cell resolves per-page total');
 ok(!ai.gasPrintedTotalsMatch56([{sourcePage:1,qty:9},{sourcePage:2,qty:11}],[{page:1,value:10},{page:2,value:10}]),'opposite page errors cannot cancel each other');
 ok(rejects(()=>ai.mergeGasPages([{id:1,result:{declaredTotal:10,rows:[{agent:'ROW-1',qty:9}]}}]),'INVALID_DOCUMENT_SCHEMA'),'legacy redacted mismatch still rejected');
 return (async()=>{
   let t=1796120000000,calls=[],legacy=0,mode='legacy',session='fixture',seq=0,refusal='OCR_PRIVACY_REQUIRED';
   const client=ai.create({clock:()=>t,uuid:()=>('fixture-'+(++seq)),sleep:async n=>{t+=n},post:async d=>{calls.push(d);if(d.action==='ai_capabilities_v547'){if(mode==='legacy')return {status:'error',code:'FORBIDDEN',error:'يتطلب تصريح غرفة العمليات'};return {status:'success',contract:'v54.7',enabled:true};}
     if(d.action==='ai_cancel_v547')return {status:'success',aiRequestId:d.aiRequestId,state:'CANCELLED'};
     const g=calls.filter(x=>x.action==='gemini_brief'),id=d.aiRequestId;
     if(mode==='queue'&&g.length===1)return {status:'error',aiRequestId:id,code:'AI_QUEUE_BUSY',retrySafe:true,retryAfterMs:2000};
     if(mode==='lost'&&d.action==='gemini_brief')throw Error('transport lost');
     if(mode==='refused'&&d.action==='gemini_brief')return {status:'error',code:refusal,error:'refused before admission'};
     if(mode==='foreign'&&d.action==='gemini_brief')return {status:'error',aiRequestId:'foreign-request',code:refusal,error:'untrusted mismatched reply'};
     if(d.action==='ai_status_v547')return {status:'success',aiRequestId:id,state:'COMPLETED',result:{status:'success',aiRequestId:id,aiJobId:'job-fixture',aiPageId:'p1',text:'{}'}};
     return {status:'success',aiRequestId:id,aiJobId:'job-fixture',aiPageId:'p1',text:'{}'};
   }});
   const payload={action:'gemini_brief',aiJobId:'job-fixture',aiPageId:'p1',prompt:'fixture'};
   const options={session,current:()=>true,scope:'المعلا',attest:()=>true,legacy:()=>{legacy++;return null},timeoutMs:10000};
   await client.run(payload,options);ok(legacy===1&&calls.length===1,'exact legacy district response falls back');
   mode='queue';t+=11000;calls=[];await client.run(payload,options);let g=calls.filter(x=>x.action==='gemini_brief');ok(g.length===2&&g[0].aiRequestId===g[1].aiRequestId,'same queue identity');
   mode='lost';t+=11000;calls=[];await client.run(payload,options);ok(calls.filter(x=>x.action==='gemini_brief').length===1&&calls.some(x=>x.action==='ai_status_v547'&&!x.prompt),'lost response status recovery no regeneration');
   mode='strict';t+=11000;calls=[];let denied=false;try{await client.run(payload,{...options,attest:()=>false})}catch(e){denied=e.code==='PRIVACY_REQUIRED'}ok(denied&&calls.length===1,'privacy refusal sends no payload');
   for(const code of ['OCR_PRIVACY_REQUIRED','AI_POLICY_UNVERIFIED','AI_FEATURE_OFF','AUTH_REQUIRED','FORBIDDEN','AI_REQUEST_EXPIRED_OR_LEGACY']){
     mode='refused';refusal=code;t+=11000;calls=[];let e;try{await client.run(payload,options)}catch(err){e=err}
     ok(e?.code===code&&e.preAdmission===true&&e.executionUnknown===false&&calls.filter(x=>x.action==='gemini_brief').length===1&&!calls.some(x=>x.action==='ai_cancel_v547'||x.action==='ai_status_v547'),'explicit refusal before admission, no redundant cancel/status: '+code);
   }
   mode='foreign';t+=11000;calls=[];let foreign;try{await client.run(payload,options)}catch(e){foreign=e;}
   ok(foreign?.code==='AI_RESULT_UNKNOWN'&&foreign.executionUnknown===true&&calls.filter(x=>x.action==='gemini_brief').length===1&&!calls.some(x=>x.action==='ai_cancel_v547'),'foreign request ID must stay unknown, not treated as safe refusal');
   const vision={action:'gemini_vision',prompt:'fixture exact public image',mimeType:'image/png',imageBase64:'iVBORw0KGgo=',sessionToken:'secret-session',apiKey:'secret-key',aiPrivacyConfirmed:true,ocrDocumentVersion:'v54.2-p2'};
   const safe=ai.reviewRequest(vision,'المعلا');
   ok(safe?.scope==='المعلا'&&safe.prompt===vision.prompt&&safe.files[0].base64===vision.imageBase64,'exact local review handoff');
   ok(!JSON.stringify(safe).includes('secret-')&&!JSON.stringify(safe).includes('aiPrivacyConfirmed')&&!Object.hasOwn(safe,'approvedUse'),'review handoff excludes credentials and approval claims');
   ok(ai.reviewRequest(vision,'unknown')===null&&ai.reviewRequest({...vision,mimeType:'bad'},'ADMIN')===null,'review handoff validates scope and MIME');
   let reviewCalls=[];const approvalClient=ai.create({clock:()=>t,uuid:()=>('fixture-review'),post:async d=>{reviewCalls.push(d);if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true};return {status:'error',code:'OCR_APPROVAL_REQUIRED',error:'review needed'};}});
   let required;try{await approvalClient.run(vision,options)}catch(e){required=e;}
   ok(required?.code==='OCR_APPROVAL_REQUIRED'&&required.preAdmission===true&&required.reviewRequest?.prompt===vision.prompt,'server review code preserves exact local handoff');
   ok(reviewCalls.length===2&&!reviewCalls.some(d=>d.action==='ai_cancel_v547'||d.action==='ai_status_v547'),'review refusal no duplicate request');
   ok(!JSON.stringify(required).includes(vision.imageBase64),'review content not enumerable in error telemetry');
   const textDoc={action:'gemini_brief',fastJson:true,ocrDocumentVersion:'v54.2-p2',prompt:'exact public PDF text',sessionToken:'secret-session',apiKey:'secret-key'};
   const tr=ai.reviewRequest(textDoc,'المعلا');
   ok(tr?.action==='gemini_brief'&&tr.files.length===0&&tr.prompt===textDoc.prompt,'exact PDF text review handoff');
   ok(!JSON.stringify(tr).includes('secret-')&&!Object.hasOwn(tr,'approvedUse'),'text handoff excludes secrets and approval');
   ok(ai.reviewRequest({...textDoc,ocrDocumentVersion:undefined},'ADMIN')===null&&ai.reviewRequest({...textDoc,files:[]},'ADMIN')===null&&ai.reviewRequest({...textDoc,fastJson:false},'ADMIN')===null,'text handoff rejects untagged or mixed inputs');
   reviewCalls=[];let textRequired;try{await approvalClient.run(textDoc,options)}catch(e){textRequired=e;}
   ok(textRequired?.code==='OCR_APPROVAL_REQUIRED'&&textRequired.preAdmission===true&&textRequired.reviewRequest?.action==='gemini_brief'&&textRequired.reviewRequest.prompt===textDoc.prompt,'text refusal preserves exact review request');
   ok(reviewCalls.filter(d=>d.action==='gemini_brief').length===1&&!reviewCalls.some(d=>d.action==='ai_cancel_v547'||d.action==='ai_status_v547'),'text review refusal no retry or cancel');
   const newDoc={...vision,ocrWorkflowVersion:'v55.2.4',ocrDocumentClass:'PUBLIC_GAS',ocrRedactionVersion:'gas-allowlist-v1'};
   for(const [meta,code] of [[{},'OCR_BACKEND_UPDATE_REQUIRED'],[{documentContract:'v55.2.4',publicWorkflowPolicy:'DISABLED',publicOcrEnabled:true},'OCR_PUBLIC_POLICY_DISABLED'],[{documentContract:'v55.2.4',publicWorkflowPolicy:'DIRECT',publicOcrEnabled:true},'OCR_BACKEND_UPDATE_REQUIRED']]){
     let dispatched=0;const cl=ai.create({clock:()=>t,uuid:()=>('fixture-guard'),post:async d=>{if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true,...meta};dispatched++;throw Error('unexpected dispatch')}});
     let e;try{await cl.run(newDoc,options)}catch(x){e=x}ok(e?.code===code&&dispatched===0,'version/policy gate before dispatch '+code);
   }
   let dispatched=0;const direct=ai.create({clock:()=>t,uuid:()=>('fixture-direct'),post:async d=>{if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true,documentContract:'v55.2.4',publicWorkflowPolicy:'DIRECT',publicOcrEnabled:true,gasRedaction:'gas-allowlist-v1'};dispatched++;return {status:'error',code:'OCR_APPROVAL_REQUIRED',error:'unexpected old approval'};}});
   let de;try{await direct.run(newDoc,options)}catch(e){de=e}ok(dispatched===1&&de?.code==='OCR_APPROVAL_REQUIRED'&&!de.reviewRequest,'no routine review handoff on explicit route');
   {
   let recoveryCalls=[],rt=1796120000000,phase='lost',originalId='';
   const rc=ai.create({clock:()=>rt,uuid:()=> 'recover-fixture',sleep:async n=>{rt+=n},post:async d=>{
     recoveryCalls.push(d);
     if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true};
     if(d.action==='gemini_brief'){originalId=d.aiRequestId;throw Error('lost transport');}
     if(phase==='lost')throw Error('status offline');
     if(phase==='pending')return {status:'success',aiRequestId:originalId,state:'RUNNING'};
     return {status:'success',aiRequestId:originalId,state:'COMPLETED',result:{status:'success',aiRequestId:originalId,aiJobId:'job-fixture',aiPageId:phase==='foreign'?'other':'p1',text:'{}'}};
   }});
   const ro={session:'fixture',scope:'المعلا',current:()=>true};let lost;
   try{await rc.run({action:'gemini_brief',aiJobId:'job-fixture',aiPageId:'p1'},{...ro,attest:()=>true,legacy:()=>null})}catch(e){lost=e;}
   ok(lost?.executionUnknown===true&&lost.recoveryReceipt?.requestId===originalId,'unknown result retains original request handle');
   phase='pending';let recovered=await rc.recover(lost.recoveryReceipt,ro);ok(recovered.state==='RUNNING'&&!recovered.result,'later status keeps running request pending');
   for(const opt of [{...ro,session:'other'},{...ro,scope:'ADMIN'},{...ro,current:()=>false}]){
     const before=recoveryCalls.length;let e;try{await rc.recover(lost.recoveryReceipt,opt)}catch(x){e=x}ok(e?.code==='AUTH_REQUIRED'&&recoveryCalls.length===before,'recovery refuses other session/scope/cancelled context');
   }
   phase='foreign';let foreignRecovery;try{await rc.recover(lost.recoveryReceipt,ro)}catch(e){foreignRecovery=e;}ok(foreignRecovery?.code==='AI_RESULT_UNKNOWN','recovery rejects foreign page');
   phase='done';recovered=await rc.recover(lost.recoveryReceipt,ro);ok(recovered.state==='COMPLETED'&&recovered.result.text==='{}'&&recoveryCalls.filter(d=>d.action==='gemini_brief').length===1,'late receipt recovered without another generation');
   let forged;try{await rc.recover({...lost.recoveryReceipt},ro)}catch(e){forged=e;}ok(forged?.code==='AUTH_REQUIRED','forged recovery handle refused');
   }
   let active=0,peak=0,done=[];await ai.pages(Array.from({length:30},(_,i)=>i),async i=>{active++;peak=Math.max(peak,active);await Promise.resolve();done[i]=i;active--},()=>true,()=>3);
   ok(peak===3&&done.length===30&&done.every((x,i)=>x===i),'bounded page dispatch and stable output indexing');
   // Real asynchronous dispatch with deferred completions, not a sequential loop.
   for(const n of [8,16,32]){
     let inFlight=0,maxActive=0;const finished=new Set();
     await ai.pages(Array.from({length:n},(_,i)=>i),async i=>{inFlight++;maxActive=Math.max(maxActive,inFlight);await new Promise(resolve=>setImmediate(resolve));finished.add(i);inFlight--;},()=>true,()=>3);
     ok(maxActive===3&&inFlight===0&&finished.size===n,'async page stress '+n+' bounded by 3');
   }
   let pending=0,started=0,stillCurrent=true;
   await ai.pages(Array.from({length:32},(_,i)=>i),async i=>{started++;pending++;await new Promise(resolve=>setImmediate(resolve));stillCurrent=false;pending--;},()=>stillCurrent,()=>3);
   ok(started===3&&pending===0,'cancelled dispatch drains only active work');
   return {passed:checks.length,checks};
 })();
}
const box={};new Function('globalThis',fs.readFileSync(path.join(__dirname,'..','ai-client-v54.7.js'),'utf8'))(box);acceptance(box.MoitAi547).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
