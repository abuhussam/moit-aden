'use strict';
// Real browser IndexedDB persistence and actual AI adapter, intercepted transport only.
const {chromium,firefox}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const root=path.join(__dirname,'..');
const assets={'/':'<!doctype html><meta charset="utf-8"><script src="/ai-client-v54.7.js"></script><script src="/moit-task-journal-v56.js"></script>'};
for(const f of ['ai-client-v54.7.js','moit-task-journal-v56.js'])assets['/'+f]=fs.readFileSync(path.join(root,f),'utf8');
const server=http.createServer((req,res)=>{if(!Object.hasOwn(assets,req.url)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',req.url==='/'?'text/html':'application/javascript');res.end(assets[req.url]);});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 try{for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'moit-journal-'));let ctx;const checks=[];
  const open=async()=>{ctx=await engine.launchPersistentContext(profile,{headless:true});await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());const p=ctx.pages()[0]||await ctx.newPage();await p.goto(origin);return p;};
  const init=async p=>p.evaluate(async()=>{window.authed=true;window.cfg={endpoint:'https://example.invalid/exec',scope:'ADMIN',kind:'PUBLIC_GAS',current:()=>authed};window.j=await MoitTaskJournal56.create(cfg);window.id='GAS-test123456';});
  const check=async(p,label,fn)=>{assert.equal(await p.evaluate(fn),true,name+': '+label);checks.push(label);};
  try{
   let p=await open();await init(p);
   await check(p,'seed existing outbox',async()=>{await new Promise((resolve,reject)=>{const r=indexedDB.open('MOIT_Durable_Outbox_v548',1);r.onupgradeneeded=()=>r.result.createObjectStore('state',{keyPath:'id'});r.onsuccess=()=>{const db=r.result,t=db.transaction('state','readwrite');t.objectStore('state').put({id:'queue',raw:'[]',revision:7});t.oncomplete=()=>{db.close();resolve()};t.onerror=reject;};r.onerror=reject;});return true;});
   await check(p,'source and page persistence',async()=>{const source=new Blob(['source'],{type:'application/pdf'}),blob=new Blob(['page'],{type:'image/png'});window.x=await j.start({id,source,context:{visitDate:'2026-12-04'},pages:[{id:'gas-page-1',blob},{id:'gas-page-2',blob}]});return x.rev===1&&x.sourceHash.length===64;});
   await check(p,'actual client blocks network when durable pre-dispatch write fails',async()=>{
    let generated=0;const client=MoitAi547.create({post:async d=>{if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true};generated++;throw Error('UNEXPECTED_DISPATCH');}});
    try{await client.run({action:'gemini_vision',aiJobId:id,aiPageId:'gas-page-1'},{session:'fixture-session',scope:'ADMIN',current:()=>true,attest:()=>true,beforeDispatch:async()=>{throw Object.assign(Error('storage failure'),{code:'DRAFT_STORAGE_FAILED'});}});return false;}catch(e){return e.code==='DRAFT_STORAGE_FAILED'&&generated===0&&(await j.load(id)).pages[0].state==='pending';}
   });
   await check(p,'actual transport sees durable identity before generation',async()=>{
    let calls=0,receipt;const client=MoitAi547.create({post:async d=>{if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true};calls++;const saved=await j.load(id);if(saved.pages[0].requestId!==d.aiRequestId||saved.pages[0].state!=='running')throw Error('NOT_DURABLE');return {status:'success',aiRequestId:d.aiRequestId,aiJobId:d.aiJobId,aiPageId:d.aiPageId,text:JSON.stringify({qty:0,phone:null})};}});
    const v=await client.run({action:'gemini_vision',aiJobId:id,aiPageId:'gas-page-1'},{session:'fixture-session',scope:'ADMIN',current:()=>true,attest:()=>true,beforeDispatch:async r=>{receipt=r;x=await j.beforeDispatch(id,x.rev,r.pageId,r.requestId);}});
    x=await j.outcome(id,x.rev,'gas-page-1',receipt,{state:'complete',result:JSON.parse(v.text)});x=await j.saveReview(id,x.rev,{rows:[{agent:'تعديل يدوي',qty:0,phone:null}]});return calls===1&&!j.view(x).canCommit;
   });
   await check(p,'store second request before simulated browser interruption',async()=>{x=await j.beforeDispatch(id,x.rev,'gas-page-2','AI-1234567890123-test123456');return x.pages[1].state==='running';});
   await p.reload();await init(p);
   await check(p,'reload restores completed, edited and uncertain pages',async()=>{x=await j.load(id);return await x.source.text()==='source'&&await x.pages[0].blob.text()==='page'&&x.pages[0].result.qty===0&&x.pages[0].result.phone===null&&x.review.rows[0].agent==='تعديل يدوي'&&j.view(x).pages[1].state==='unknown'&&!j.view(x).canCommit;});
   await check(p,'unknown page never regenerated',async()=>{try{await j.beforeDispatch(id,x.rev,'gas-page-2','AI-1234567890123-other123456');return false;}catch(e){return e.code==='DRAFT_DISPATCH_BLOCKED';}});
   await check(p,'foreign receipt rejected',async()=>{try{await j.outcome(id,x.rev,'gas-page-2',{requestId:'wrong',jobId:id,pageId:'gas-page-2'},{state:'complete',result:{qty:1}});return false;}catch(e){return e.code==='DRAFT_RECEIPT_MISMATCH';}});
   await check(p,'cross scope and backend isolation',async()=>{const a=await MoitTaskJournal56.create({...cfg,scope:'المعلا'}),b=await MoitTaskJournal56.create({...cfg,endpoint:'https://other.invalid/exec'});return (await a.load(id))===null&&(await b.list()).length===0&&(await j.list()).join()===id;});
   const q=await ctx.newPage();await q.goto(origin);await init(q);
   await check(q,'second tab reads same revision',async()=>{x=await j.load(id);return x.rev===5;});
   await check(p,'edit committed locally',async()=>{x=await j.saveReview(id,x.rev,{rows:[{agent:'مراجعة ثانية',qty:0,phone:null}]});return x.rev===6;});
   await check(q,'stale tab cannot overwrite',async()=>{try{await j.saveReview(id,x.rev,{rows:[]});return false;}catch(e){return e.code==='DRAFT_CONFLICT';}});
   await check(p,'no session tokens in drafts',async()=>{try{await j.saveReview(id,x.rev,{sessionToken:'fixture'});return false;}catch(e){return e.code==='DRAFT_SECRET';}});
   await check(p,'auth loss blocks access',async()=>{authed=false;try{await j.load(id);return false;}catch(e){return e.code==='AUTH_REQUIRED';}finally{authed=true;}});
   await ctx.close();ctx=null;p=await open();await init(p);
   await check(p,'full browser process restart retains data',async()=>{x=await j.load(id);return x.rev===6&&x.review.rows[0].agent==='مراجعة ثانية'&&j.view(x).pages[1].state==='unknown';});
   await check(p,'matching simulated delayed result can complete',async()=>{const pg=x.pages[1];x=await j.outcome(id,x.rev,pg.id,{requestId:pg.requestId,jobId:id,pageId:pg.id},{state:'complete',result:{qty:100}});return j.view(x).canCommit;});
   await check(p,'commit lock and exact receipt',async()=>{const expected={operationId:'OP-test123456',reportId:'REP-test123456',payloadHash:'a'.repeat(64),directorate:'المعلا',visitDate:'2026-12-04',revision:2};x=await j.markCommit(id,x.rev,expected);if(j.view(x).canCommit)return false;try{await j.confirmCommit(id,x.rev,{...expected,payloadHash:'b'.repeat(64),status:'success',state:'COMMITTED',auditLogged:true,evidenceFailedCount:0});return false;}catch(e){if(e.code!=='DRAFT_RECEIPT_MISMATCH')return false;}await j.confirmCommit(id,x.rev,{...expected,status:'success',state:'COMMITTED',auditLogged:true,evidenceFailedCount:0});return (await j.load(id))===null;});
   await check(p,'original report outbox unchanged',async()=>new Promise((resolve,reject)=>{const r=indexedDB.open('MOIT_Durable_Outbox_v548',1);r.onsuccess=()=>{const db=r.result,t=db.transaction('state'),g=t.objectStore('state').get('queue');g.onsuccess=()=>{const ok=g.result.revision===7&&g.result.raw==='[]';db.close();resolve(ok);};g.onerror=reject;};r.onerror=reject;}));

   await check(p,'hybrid qualified local page uses exact journal source and identity',async()=>{
    const id2='HYB-local12345',blob=new Blob(['page bytes'],{type:'image/png'});await j.start({id:id2,source:blob,pages:[{id:'page-1',blob}]});
    let calls=0;const now=Date.now();const cap={contract:'moit-hybrid-gateway-v1',scope:'ADMIN',model:'PaddleOCR-VL-1.8',enabled:true,freeOnly:true,ready:true,qualificationState:'PASS',qualificationHash:'a'.repeat(64),qualifiedKinds:['PUBLIC_GAS'],observedAt:now,expiresAt:now+30000};
    const reply=i=>({contract:cap.contract,model:cap.model,state:'complete',...i,receipt:{contract:'moit-local-document-page-v1',model:cap.model,scope:i.scope,kind:i.kind,job:i.jobId,page:i.pageId,sourceSha256:i.sourceHash,reviewRequired:true,blocks:[{content:'٩٠'}]}});
    const local={capability:async()=>cap,status:async()=>{throw Error('unexpected status');},submit:async({blob,...i})=>{calls++;const saved=await j.load(id2);if(saved.pages[0].engine!=='local'||saved.pages[0].requestId!==i.requestId||await blob.text()!=='page bytes')throw Error('not durable');return reply(i);}};
    const h=MoitAi547.createHybrid56({journal:j,gemini:{run:async()=>{throw Error('unexpected Gemini');}},local,context:cfg,current:()=>authed,validateResult:async x=>({valid:x.raw.blocks[0].content==='٩٠',value:{qty:90}})});
    const out=await h.run(id2,'page-1',{attest:()=>true});return calls===1&&out.state==='complete'&&out.job.pages[0].result.qty===90&&!j.view(out.job).canCommit;
   });
   await check(p,'hybrid uncertain local result survives reload without Gemini fallback',async()=>{
    const id2='HYB-unknown123',blob=new Blob(['page'],{type:'image/png'});await j.start({id:id2,source:blob,pages:[{id:'page-1',blob}]});
    const now=Date.now(),cap={contract:'moit-hybrid-gateway-v1',scope:'ADMIN',model:'PaddleOCR-VL-1.8',enabled:true,freeOnly:true,ready:true,qualificationState:'PASS',qualificationHash:'a'.repeat(64),qualifiedKinds:['PUBLIC_GAS'],observedAt:now,expiresAt:now+30000};
    let submissions=0,gem=0;const local={capability:async()=>cap,submit:async()=>{submissions++;throw Error('network');},status:async i=>({...i,contract:cap.contract,model:cap.model,state:'complete',receipt:{contract:'moit-local-document-page-v1',model:cap.model,scope:i.scope,kind:i.kind,job:i.jobId,page:i.pageId,sourceSha256:i.sourceHash,reviewRequired:true,blocks:[{content:'100'}]}})};
    const opts={journal:j,gemini:{run:async()=>{gem++;}},local,context:cfg,current:()=>authed,validateResult:async()=>({valid:true,value:{qty:100}})};
    let h=MoitAi547.createHybrid56(opts);let a=await h.run(id2,'page-1',{attest:()=>true});if(a.state!=='unknown')return false;
    const j2=await MoitTaskJournal56.create(cfg);h=MoitAi547.createHybrid56({...opts,journal:j2});try{await h.run(id2,'page-1',{attest:()=>true});return false;}catch(e){if(e.code!=='HYBRID_DISPATCH_BLOCKED')return false;}
    a=await h.recoverLocal(id2,'page-1');return submissions===1&&gem===0&&a.state==='complete'&&a.job.pages[0].result.qty===100;
   });
   await check(p,'hybrid unqualified local uses real Gemini client and source hash',async()=>{
    const id2='HYB-gemini1234',blob=new Blob(['page bytes'],{type:'image/png'});await j.start({id:id2,source:blob,pages:[{id:'page-1',blob}]});
    let calls=0,localCalls=0;const client=MoitAi547.create({post:async d=>{if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true,documentContract:'v55.2.4',publicOcrEnabled:true,publicWorkflowPolicy:'DIRECT',gasDirect:'gas-public-v1',gasDirectAdmin:true};calls++;const saved=await j.load(id2);if(saved.pages[0].engine!=='gemini'||saved.pages[0].requestId!==d.aiRequestId||atob(d.files[0].base64)!=='page bytes')throw Error('wrong source');return {status:'success',aiRequestId:d.aiRequestId,aiJobId:d.aiJobId,aiPageId:d.aiPageId,text:'{"qty":90}'};}});
    const h=MoitAi547.createHybrid56({journal:j,gemini:client,local:{capability:async()=>({ready:true}),submit:async()=>{localCalls++;}},context:cfg,current:()=>authed,validateResult:async x=>({valid:true,value:JSON.parse(x.raw.text)})});
    const a=await h.run(id2,'page-1',{session:'fixture',attest:()=>true,payload:{action:'gemini_vision',ocrWorkflowVersion:'v55.2.4',ocrDocumentClass:'PUBLIC_GAS',ocrGasRoute:'gas-public-v1',ocrPublicSource:true,prompt:'read'}});
    return a.state==='complete'&&a.job.pages[0].result.qty===90&&calls===1&&localCalls===0;
   });
   await check(p,'hybrid pre-admission quota can switch, never after dispatch',async()=>{
    const id2='HYB-quota12345',blob=new Blob(['page'],{type:'image/png'});await j.start({id:id2,source:blob,pages:[{id:'page-1',blob}]});
    let capCalls=0,gen=0,localCalls=0;const now=Date.now(),cap={contract:'moit-hybrid-gateway-v1',scope:'ADMIN',model:'PaddleOCR-VL-1.8',enabled:true,freeOnly:true,ready:true,qualificationState:'PASS',qualificationHash:'a'.repeat(64),qualifiedKinds:['PUBLIC_GAS'],observedAt:now,expiresAt:now+30000};
    const client=MoitAi547.create({post:async d=>{if(d.action==='ai_capabilities_v547')return {status:'success',contract:'v54.7',enabled:true,documentContract:'v55.2.4',publicOcrEnabled:true,publicWorkflowPolicy:'DIRECT',gasDirect:'gas-public-v1',gasDirectAdmin:true,quotaAdmission:{contract:'moit-quota-admission-1',code:'QUOTA_DAILY',quotaSource:'LOCAL_PROJECT_DAILY'}};gen++;throw Error('unexpected');}});
    const local={capability:async()=>++capCalls===1?null:cap,submit:async({blob,...i})=>{localCalls++;return {...i,contract:cap.contract,model:cap.model,state:'pending'};},status:async()=>null};
    const opts={journal:j,gemini:client,local,context:cfg,current:()=>authed,validateResult:async()=>null};
    const req={session:'fixture',attest:()=>true,payload:{action:'gemini_vision',ocrWorkflowVersion:'v55.2.4',ocrDocumentClass:'PUBLIC_GAS',ocrGasRoute:'gas-public-v1',ocrPublicSource:true,prompt:'read'}};
    let a=await MoitAi547.createHybrid56(opts).run(id2,'page-1',req);if(a.state!=='unknown'||a.job.pages[0].engine!=='local'||gen!==0||localCalls!==1)return false;
    const id3='HYB-after12345';await j.start({id:id3,source:blob,pages:[{id:'page-1',blob}]});
    const fakeGem={run:async(d,o)=>{await o.beforeDispatch({requestId:'AI-test12345678',jobId:d.aiJobId,pageId:d.aiPageId});throw Object.assign(Error('quota'),{code:'QUOTA_DAILY',preAdmission:true,quotaSource:'LOCAL_PROJECT_DAILY'});}};
    a=await MoitAi547.createHybrid56({...opts,gemini:fakeGem,local:{...local,capability:async()=>null}}).run(id3,'page-1',req);return a.state==='unknown'&&a.job.pages[0].engine==='gemini'&&localCalls===1;
   });
   await check(p,'hybrid invalid receipt never becomes a completed page',async()=>{
    const id2='HYB-invalid123',blob=new Blob(['page'],{type:'image/png'});await j.start({id:id2,source:blob,pages:[{id:'page-1',blob}]});
    const now=Date.now(),cap={contract:'moit-hybrid-gateway-v1',scope:'ADMIN',model:'PaddleOCR-VL-1.8',enabled:true,freeOnly:true,ready:true,qualificationState:'PASS',qualificationHash:'a'.repeat(64),qualifiedKinds:['PUBLIC_GAS'],observedAt:now,expiresAt:now+30000};
    const local={capability:async()=>cap,submit:async({blob,...i})=>({...i,scope:'البريقة',contract:cap.contract,model:cap.model,state:'complete'}),status:async()=>null};
    const h=MoitAi547.createHybrid56({journal:j,gemini:{run:async()=>{throw Error('unexpected');}},local,context:cfg,current:()=>authed,validateResult:async()=>{throw Error('unexpected validator');}});
    const a=await h.run(id2,'page-1',{attest:()=>true});return a.state==='unknown'&&!j.view(a.job).canCommit;
   });


   await check(p,'Paddle table extraction preserves zero, printed numbers and Arabic text',async()=>{
     const api=MoitAi547.PaddleDocument56;
     const raw={res:{page_index:null,parsing_res_list:[{block_label:'text',block_content:'مديرية (صيرة) التاريخ ٢/١٢/٢٠٢٦ محطة (روان)'},{block_label:'table',block_content:'<table><tr><td>م</td><td>اسم المسوق</td><td>العنوان</td><td>رقم الجوال</td><td>الكمية</td><td>الملاحظات</td></tr><tr><td>٢٦</td><td>وكيل تجريبي</td><td>شارع أ</td><td>٧٠٠٠٠٠٠٠٠</td><td>١٠٠</td><td></td></tr><tr><td>١٩</td><td>وكيل ثانٍ</td><td>شارع ب</td><td></td><td>٠</td><td>موقف</td></tr><tr><td colspan="4">الإجمالي</td><td>١٠٠</td><td></td></tr></table>'}]}};
     const r=api.parse(raw,1,'PUBLIC_GAS')[0].result;
     return r.rows.length===2&&r.rows[0].row===26&&r.rows[1].row===19&&r.rows[1].qty===0&&r.rows[1].status==='موقف'&&r.rows[0].status==='غير محدد'&&r.rows[0].phone==='٧٠٠٠٠٠٠٠٠'&&r.declaredTotal===100&&r.directorate==='صيرة (كريتر)'&&r.visitDate==='2026-12-02'&&r.station==='روان';
   });
   await check(p,'Paddle missing quantities remain null and totals never synthesized',async()=>{
     const raw={res:{parsing_res_list:[{block_label:'table',block_content:'<table><tr><td>اسم الوكيل</td><td>الكمية</td></tr><tr><td>وكيل</td><td></td></tr></table>'}]}};
     const v=MoitAi547.PaddleDocument56.parse(raw,1,'PUBLIC_GAS')[0].result;
     return v.rows[0].qty===null&&v.declaredTotal===null&&v.directorate===null;
   });
   await check(p,'Paddle rejects unsafe tables, missing pages, and ambiguous row shape',async()=>{
     const api=MoitAi547.PaddleDocument56,raw=content=>({res:{parsing_res_list:[{block_label:'table',block_content:content}]}});
     let n=0;
     for(const [input,count] of [[raw('<table><tr><td><img src="https://example.invalid/x"></td></tr></table>'),1],[raw('<table><tr><td>اسم الوكيل</td><td>الكمية</td></tr><tr><td colspan="2">وكيل</td></tr></table>'),1],[raw('<table></table>'),2]])try{api.parse(input,count,'PUBLIC_GAS')}catch(e){if(e.code.startsWith('PADDLE_'))n++;}
     return n===3;
   });
   await check(p,'Paddle price mapping requires exact catalog identity and retains unmatched rows',async()=>{
     const raw={res:{parsing_res_list:[{block_label:'table',block_content:'<table><tr><td>الصنف</td><td>الوحدة</td><td>السعر</td></tr><tr><td>زيت</td><td>20 لتر</td><td>١٢٬٣٤٥</td></tr><tr><td>زيت</td><td></td><td>0</td></tr><tr><td>غير موجود</td><td></td><td>1</td></tr></table>'}]}};
     const r=MoitAi547.PaddleDocument56.parse(raw,1,'PUBLIC_PRICES',[{id:'a',name:'زيت',unit:'20 لتر'},{id:'b',name:'زيت',unit:'4 لتر'}])[0].result;
     return r.items.length===1&&r.items[0].id==='a'&&r.items[0].price===12345&&r.unmatched.length===2&&r.unmatched[0].price===null;
   });
   await check(p,'Paddle API wrapper and ordered multi-page source enforce coverage',async()=>{
     const api=MoitAi547.PaddleDocument56;
     const block={block_label:'table',block_content:'<table><tr><td>اسم المسوق</td><td>الكمية</td></tr><tr><td>وكيل</td><td>١٠٠</td></tr></table>'};
     const a={parsing_res_list:[block]},r=api.parse({result:{layoutParsingResults:[{prunedResult:a},{prunedResult:a}]}},2,'PUBLIC_GAS');
     let bad=false;try{api.parse([{res:{...a,page_index:1}},{res:{...a,page_index:0}}],2,'PUBLIC_GAS')}catch(e){bad=e.code==='PADDLE_PAGE_ORDER';}
     return r.length===2&&r[1].id===2&&bad;
   });


   await check(p,'Paddle currency-only and mixed pages preserve distinct buy/sell without guessing',async()=>{
     const block=content=>({block_label:'table',block_content:content});
     const fx=block('<table><tr><td>نوع العملة</td><td>شراء</td><td>بيع</td></tr><tr><td>الدولار الأمريكي</td><td>١٥٩٢</td><td>١٦٨٠</td></tr><tr><td>الريال السعودي</td><td>٤١٠</td><td>٤١٢</td></tr></table>');
     const prices=block('<table><tr><td>الصنف</td><td>الوحدة</td><td>السعر السابق</td><td>السعر الحالي</td></tr><tr><td>زيت</td><td>20 لتر</td><td>100</td><td>120</td></tr></table>');
     const api=MoitAi547.PaddleDocument56,catalog=[{id:'a',name:'زيت',unit:'20 لتر'}],raw=blocks=>({res:{parsing_res_list:blocks}});
     const r=api.parse(raw([fx]),1,'PUBLIC_PRICES',catalog)[0].result,m=api.parse(raw([fx,prices]),1,'PUBLIC_PRICES',catalog)[0].result;
     let n=0;
     for(const bad of [fx.block_content.replace('٤١٢',''),fx.block_content.replace('الريال السعودي','الدولار الأمريكي'),fx.block_content.replace('الريال السعودي','عملة مجهولة')]){
       try{api.parse(raw([block(bad)]),1,'PUBLIC_PRICES',catalog);}catch(e){if(e.code.startsWith('PADDLE_'))n++;}
     }
     return r.items.length===0&&r.fx.usdBuy===1592&&r.fx.usdSell===1680&&r.fx.sarBuy===410&&r.fx.sarSell===412&&m.items[0].price===120&&m.fx.sarSell===412&&n===3;
   });


   await check(p,'Paddle bound original import rejects changed source, scope, kind and page order',async()=>{
     const api=MoitAi547.PaddleDocument56,source=new Blob(['original file']),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await source.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');
     const receipt={contract:'moit-local-document-page-v1',model:'PaddleOCR-VL-1.8',scope:'ADMIN',job:'j1',kind:'PUBLIC_GAS',page:'page-1',sourceSha256:'a'.repeat(64),reviewRequired:true,blocks:[{ordinal:0,label:'table',content:'<table><tr><td>اسم الوكيل</td><td>الكمية</td></tr><tr><td>وكيل</td><td>0</td></tr></table>'}]};
     const envelope={contract:'moit-local-document-export-v1',scope:'ADMIN',job:'j1',kind:'PUBLIC_GAS',originalSha256:hash,pageCount:1,pages:[receipt]};
     const verified=await api.verifyImport(envelope,source,1,'PUBLIC_GAS','ADMIN');
     let n=0;
     for(const [raw,file,count,kind,scope] of [[envelope,new Blob(['changed']),1,'PUBLIC_GAS','ADMIN'],[envelope,source,1,'PUBLIC_GAS','المعلا'],[envelope,source,1,'PUBLIC_PRICES','ADMIN'],[envelope,source,2,'PUBLIC_GAS','ADMIN'],[{...envelope,pages:[{...receipt,page:'page-2'}]},source,1,'PUBLIC_GAS','ADMIN']])try{await api.verifyImport(raw,file,count,kind,scope)}catch(e){if(e.code.startsWith('PADDLE_'))n++;}
     return n===5&&api.parse(verified,1,'PUBLIC_GAS')[0].result.rows[0].qty===0;
   });


   await check(p,'Paddle explicit report counts, logs and seizures preserve source and reject unknown content',async()=>{
     const api=MoitAi547.PaddleDocument56,block=(content,label='table')=>({block_label:label,block_content:content});
     const a=block('<table><tr><td>البيان</td><td>العدد</td></tr><tr><td>عدد المنشآت المخالفة</td><td>٠</td></tr></table>');
     const l=block('<table><tr><td>اسم المنشأة</td><td>نوع المخالفة</td><td>الإجراء</td><td>الحالة</td></tr><tr><td>منشأة اختبار</td><td>سعر</td><td>محضر</td><td>قيد المتابعة</td></tr></table>');
     const z=block('<table><tr><td>الصنف</td><td>الكمية</td><td>الإجراء</td><td>التاريخ</td></tr><tr><td>زيت</td><td>٢</td><td>إتلاف</td><td>2026-12-04</td></tr></table>');
     const m=block('مديرية (صيرة)\nالتاريخ 2026-12-04','text');
     const fields=[{key:'violatingFirms',label:'المنشآت المخالفة',kind:'count'}],raw=blocks=>({res:{parsing_res_list:blocks}});
     const r=api.parse(raw([m,a,l,z]),1,'PUBLIC_REPORT',[],fields)[0].result;
     let bad=0;for(const blocks of [[a,block('بيانات أخرى غير معروفة','text')],[block(a.block_content.replace('عدد المنشآت المخالفة','حقل مجهول'))],[block(a.block_content.replace('٠',''))]])try{api.parse(raw(blocks),1,'PUBLIC_REPORT',[],fields)}catch(e){if(e.code.startsWith('PADDLE_'))bad++;}
     return r.meta.directorate==='صيرة (كريتر)'&&r.meta.date==='2026-12-04'&&r.fields[0].value===0&&r.logs[0].firm==='منشأة اختبار'&&r.seizures[0].qty===2&&r.seizures[0].date==='2026-12-04'&&bad===3;
   });

   await check(p,'local gateway rejects insecure origin before any transport',async()=>{
     try{MoitAi547.createLocalGateway56({getSession:()=> 'fixture',current:()=>true});return false;}catch(e){return e.code==='LOCAL_GATEWAY_HTTPS_REQUIRED';}
   });
   // Test the exact adapter in an isolated HTTPS-origin realm with intercepted transport.
   const secure=await ctx.newPage();
   try{
     await secure.route('https://gateway-fixture.invalid/**',route=>{
       const u=new URL(route.request().url());
       if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:assets['/']});
       if(u.pathname==='/ai-client-v54.7.js'||u.pathname==='/moit-task-journal-v56.js')return route.fulfill({contentType:'application/javascript',body:assets[u.pathname]});
       return route.abort();
     });
     await secure.goto('https://gateway-fixture.invalid/');
     await check(secure,'local gateway wire: scope derived on server, verified bytes, status-only recovery',async()=>{
       const contract='moit-hybrid-gateway-v1',model='PaddleOCR-VL-1.8',calls=[];
       const blob=new Blob(['fixture-page'],{type:'image/png'}),sourceHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),n=>n.toString(16).padStart(2,'0')).join('');
       const i={scope:'ADMIN',kind:'PUBLIC_GAS',jobId:'j',pageId:'p',requestId:'LOCAL-test',sourceHash};
       const original=window.fetch;let active=true,mode='ok';
       window.fetch=async(url,opt)=>{
         const data=JSON.parse(opt.body);calls.push({url,opt,data});if(mode==='lost')throw Error('network');
         const action=url.split('/').pop(),reply=action==='capability'?{contract,model,scope:'ADMIN',ready:true}:{contract,model,...i,state:'pending'};
         if(mode==='foreign')reply.scope='البريقة';
         const r=new Response(JSON.stringify(reply),{headers:{'Content-Type':'application/json'}});
         Object.defineProperty(r,'url',{value:url});return r;
       };
       try{
         const g=MoitAi547.createLocalGateway56({getSession:()=> 'fixture-session',current:()=>active});
         if(!(await g.capability(i)).ready)return false;
         if((await g.submit({...i,blob})).state!=='pending'||(await g.status(i)).state!=='pending')return false;
         if(calls.length!==3||Object.keys(calls[0].data).join()!=='kind'||calls[1].data.image!==btoa('fixture-page')||'image' in calls[2].data||calls.some(x=>x.opt.credentials!=='omit'||x.opt.redirect!=='error'||x.opt.headers.Authorization!=='Bearer fixture-session'))return false;
         let rejects=0;
         try{await g.submit({...i,blob:new Blob(['changed'],{type:'image/png'})});}catch(e){if(e.code==='LOCAL_GATEWAY_SOURCE')rejects++;}
         if(calls.length!==3)return false;
         mode='lost';try{await g.submit({...i,blob});}catch(e){if(e.executionUnknown===true)rejects++;}
         if(calls.length!==4)return false;
         mode='foreign';try{await g.status(i);}catch(e){if(e.code==='LOCAL_GATEWAY_BINDING')rejects++;}
         active=false;try{await g.status(i);}catch(e){if(e.code==='AUTH_REQUIRED')rejects++;}
         return rejects===4&&calls.length===5;
       }finally{window.fetch=original;}
     });
   }finally{await secure.close();}
   console.log(JSON.stringify({browser:name,passed:checks.length,checks,fixtureOnly:true,realBrowser:true,realProviderCalls:0,productionWrites:0}));
  }finally{if(ctx)await ctx.close();fs.rmSync(profile,{recursive:true,force:true});}
 }}finally{server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
