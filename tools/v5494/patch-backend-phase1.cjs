'use strict';
// This tool processes the owner's source locally. Never commit input or output Code.gs.
function applyBackendPhase1(source,helpers,options={}){
 if(typeof source!=='string'||!source.startsWith('/** MOIT ADEN v53'))throw Error('UNRECOGNIZED_BACKEND');
 if(source.includes('MOIT_V5494_PHASE1'))throw Error('ALREADY_PATCHED');
 if(!options.allowHistoricalTestOnly&&(!source.includes('function v5481RevealDirPin_')||!source.includes("if(a==='admin_reveal_dir_pin')")))throw Error('CURRENT_PIN_REVEAL_BASELINE_REQUIRED');
 if(typeof helpers!=='string'||!helpers.includes('MOIT_V5494_PHASE1'))throw Error('MISSING_HELPERS');
 const eol=source.includes('\r\n')?'\r\n':'\n',base=source.replace(/\r\n/g,'\n');let out=base,edits=0;
 function replace(old,next){if(out.split(old).length!==2)throw Error('ANCHOR_MISMATCH:'+old.slice(0,80));out=out.replace(old,()=>next);edits++;}
 function within(name,old,next){
  const m=new RegExp('^function '+name+'\\(','m').exec(out);if(!m)throw Error('MISSING_FUNCTION:'+name);
  const rest=out.slice(m.index+1),n=rest.search(/\nfunction [A-Za-z_$][\w$]*\(/),end=n<0?out.length:m.index+1+n+1,section=out.slice(m.index,end);
  if(section.split(old).length!==2)throw Error('ANCHOR_MISMATCH:'+name+':'+old.slice(0,60));
  out=out.slice(0,m.index)+section.replace(old,()=>next)+out.slice(end);edits++;
 }
 replace('var AI547_QUEUE_PROP_=',helpers+'\nvar AI547_QUEUE_PROP_=');
 replace('function modelList_(k){var res=UrlFetchApp.fetch','function modelList_(k){ai5494ListingAllowed_(k);var res=UrlFetchApp.fetch');
 within('modelList_','muteHttpExceptions:true','muteHttpExceptions:true,timeoutSeconds:12,followRedirects:false');
 replace('function ai542Reserve_(req,tokens,metrics,model)','function ai542Reserve_(req,tokens,metrics,model,dispatch)');
 within('ai542Reserve_','st.minute.push([now,tokens,l.dir,req.slice(0,16)]);','var fences=ai5494PrepareFenceLocked_(st,l,req,dispatch,model,now);st.minute.push([now,tokens,l.dir,req.slice(0,16)]);');
 within('ai542Reserve_','ai542Write_(st);return {ok:true};','ai542Write_(st);props_().setProperty(AI5494_FENCE_PROP_,fences);return {ok:true};');
 within('gemini_','v54ProductionConfig_();var start=Date.now(),metrics=','var start=Date.now();ai5494Gate_();v54ProductionConfig_();var metrics=');
 within('gemini_',',ad=ai542Admit_(req,hash,scope,s.dir,ks,metrics);',',publicHash=ai5494PublicHash_(d,s,parts,json);ai5494RequirePublic_(publicHash);ai5494Timeout_(start,requestId,d.aiDeadlineAt);var ad=ai542Admit_(req,hash,scope,s.dir,ks,metrics);');
 within('gemini_','Object.assign({},r,{aiRequestId:requestId','Object.assign({},r,ai5494ResultMeta_(r,metrics),{aiRequestId:requestId');
 within('gemini_','var reservation=ai542Reserve_(req,estimated,metrics,model);','ai5494Timeout_(start,requestId,d.aiDeadlineAt);var reservation=ai542Reserve_(req,estimated,metrics,model,{rid:requestId,dir:s.dir,keyId:pick.id,payloadHash:hash,publicHash:publicHash});');
 within('gemini_','var t=Date.now(),res,code,body;attempt++;','var timeoutSeconds=ai5494Timeout_(start,requestId,d.aiDeadlineAt);var t=Date.now(),res,code,body;attempt++;');
 within('gemini_','muteHttpExceptions:true,payload:','muteHttpExceptions:true,followRedirects:false,timeoutSeconds:timeoutSeconds,payload:');
 const retry="if(code>=500&&code<=599){var canRetry=!v547Strict&&!ai547Enabled_()&&attempt===1&&Date.now()-start<40000;ai542Outcome_(req,pick.id,'GEMINI_HTTP_ERROR',ms,{persistent:!canRetry},metrics);result=ai542Error_(v547Strict?'AI_RESULT_UNKNOWN':'GEMINI_HTTP_ERROR',v547Strict?{executionUnknown:true}:null);if(canRetry){var wait=500+Math.floor(Math.random()*250),bt=Date.now();Utilities.sleep(wait);metrics.backoffMs+=Date.now()-bt;continue;}break;}";
 within('gemini_',retry,"if(code>=500&&code<=599){ai542Outcome_(req,pick.id,'GEMINI_HTTP_ERROR',ms,{persistent:true},metrics);result=ai542Error_('AI_RESULT_UNKNOWN',{executionUnknown:true});break;}");
 within('gemini_',"else if(!candidate||candidate.finishReason!=='STOP')reason='INCOMPLETE_RESPONSE';","else if(candidate&&candidate.finishReason==='MAX_TOKENS')reason='MAX_TOKENS';else if(!candidate||candidate.finishReason!=='STOP')reason='INCOMPLETE_RESPONSE';");
 replace('function ai542AdminTestKeys_(ks){var results=',"function ai542AdminTestKeys_(ks){try{ai5494Gate_();check_(props_().getProperty('V5494_MODEL_LISTING_APPROVED')==='YES','AI_LIVE_TEST_DISABLED','الفحص الخارجي غير معتمد');}catch(e){return {status:'error',code:e.code||'AI_POLICY_UNVERIFIED',count:ks.length,healthyCount:null,keyResults:[],discoveryCalls:0,error:'لم يجر فحص خارجي؛ استخدم التشخيص للقراءة فقط'};}var results=");
 within('ai542AdminKeys_','try{policy=ai547Policy_();}','try{policy=ai5494Gate_().policy;}');
 within('ai542AdminStatus_','try{policy=ai547Policy_();}','try{policy=ai5494Gate_().policy;}');
 within('ai542AdminStatus_','enabled?0:st.parallel','0');
 within('ai542P3Record_','else t.failed++;','else{t.failed++;ai5494RecordFailure_(t,r);}');
 within('ai542P3View_','return {day:t.day,','return Object.assign(ai5494FailureView_(t),{day:t.day,');
 within('ai542P3View_', "Pacific day'};}", "Pacific day'});}");
 const manual="function authorizeAndTestGemini(){var a=keys_();check_(a.length,'NO_API_KEY','لا يوجد مفتاح');var r=gemini_({action:'gemini_brief',prompt:'أجب بكلمة متصل'},{dir:'ADMIN'});Logger.log(JSON.stringify({status:r.status,model:r.model,code:r.code}));return r;}";
 replace(manual,'function authorizeAndTestGemini(){return preflightV5494ReadOnly();}');
 within('preflightV547SchedulerReadOnly','var policy=ai547Policy_();','var policy=ai5494Gate_().policy;');
 const marker='// v54.2 P1:',dispatcher='function doPost(e){';
 if(!base.includes(marker)||base.split(marker)[0]!==out.split(marker)[0])throw Error('PROTECTED_NON_AI_CHANGED');
 if(!base.includes(dispatcher)||base.slice(base.indexOf(dispatcher))!==out.slice(out.indexOf(dispatcher)))throw Error('PROTECTED_DISPATCHER_CHANGED');
 new Function(out);
 return {code:eol==='\r\n'?out.replace(/\n/g,'\r\n'):out,edits,protectedNonAi:true};
}
module.exports={applyBackendPhase1};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
 const input=process.argv[2],dest=process.argv[3];
 if(!input||!dest)throw Error('Usage: node patch-backend-phase1.cjs <private-current-Code.gs> <new-private-output-dir>');
 const raw=fs.readFileSync(input),helpers=fs.readFileSync(path.join(__dirname,'phase1-helpers.gs.txt'),'utf8'),result=applyBackendPhase1(raw.toString('utf8'),helpers);
 const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
 const root=fs.realpathSync(path.resolve(__dirname,'../..')),parent=fs.realpathSync(path.dirname(path.resolve(dest))),target=path.join(parent,path.basename(dest)),relative=path.relative(root,target);
 if(relative===''||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw Error('OUTPUT_MUST_BE_PRIVATE_OUTSIDE_REPOSITORY');
 fs.mkdirSync(target,{recursive:false,mode:0o700});
 fs.writeFileSync(path.join(target,'Code.original.gs'),raw,{flag:'wx',mode:0o600});
 fs.writeFileSync(path.join(target,'Code.gs'),result.code,{flag:'wx',mode:0o600});
 fs.writeFileSync(path.join(target,'manifest.json'),JSON.stringify({release:'v54.9.4-phase1-candidate',sourceSha256:digest(raw),candidateSha256:digest(Buffer.from(result.code)),edits:result.edits,protectedNonAi:result.protectedNonAi,productionReady:false},null,2)+'\n',{flag:'wx',mode:0o600});
 process.stdout.write('PRIVATE_CANDIDATE_CREATED; NO DEPLOYMENT\n');
}
