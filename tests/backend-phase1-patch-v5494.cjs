'use strict';
// Synthetic exact-anchor fixture only. Real private input is optional and never logged.
function patcherAcceptance(patch,helpers,privateSource){
 const fixture=String.raw`/** MOIT ADEN v53 — SYNTHETIC FIXTURE ONLY. */
var SCHEMA_VERSION='v53-integrity';
function v5481RevealDirPin_(){return 'fixture';}
function protectedReport(){return 42;}
// v54.2 P1:
var AI547_QUEUE_PROP_='fixture';
function modelList_(k){var res=UrlFetchApp.fetch('https://example.invalid',{muteHttpExceptions:true});return res;}
function ai542Reserve_(req,tokens,metrics,model){return ai542Lock_(function(){var now=Date.now(),st={},l={};st.minute.push([now,tokens,l.dir,req.slice(0,16)]);ai542Write_(st);return {ok:true};},metrics);}
function gemini_(d,s,serverMeta){
 v54ProductionConfig_();var start=Date.now(),metrics={};var req='',hash='',scope='',ks=[],jobId=null,pageId=null,parts=[],json=false,requestId='fixture',ad=ai542Admit_(req,hash,scope,s.dir,ks,metrics);
 function decorate(r){return Object.assign({},r,{aiRequestId:requestId});}
 var model='',pick={id:'fixture'},estimated=1,result,attempt=0,v547Strict=true,ms=0;
 while(attempt<1){
  var reservation=ai542Reserve_(req,estimated,metrics,model);
  var t=Date.now(),res,code,body;attempt++;
  res=UrlFetchApp.fetch('https://example.invalid',{muteHttpExceptions:true,payload:'{}'});
  if(code>=500&&code<=599){var canRetry=!v547Strict&&!ai547Enabled_()&&attempt===1&&Date.now()-start<40000;ai542Outcome_(req,pick.id,'GEMINI_HTTP_ERROR',ms,{persistent:!canRetry},metrics);result=ai542Error_(v547Strict?'AI_RESULT_UNKNOWN':'GEMINI_HTTP_ERROR',v547Strict?{executionUnknown:true}:null);if(canRetry){var wait=500+Math.floor(Math.random()*250),bt=Date.now();Utilities.sleep(wait);metrics.backoffMs+=Date.now()-bt;continue;}break;}
  var candidate=null,reason='';if(reason){}else if(!candidate||candidate.finishReason!=='STOP')reason='INCOMPLETE_RESPONSE';
 }
 return decorate(result);
}
function ai542AdminTestKeys_(ks){var results=[];return results;}
function ai542AdminKeys_(){var policy;try{policy=ai547Policy_();}catch(_){}return policy;}
function ai542AdminStatus_(){var enabled=false,policy,st={parallel:1};try{policy=ai547Policy_();}catch(_){}var worker=enabled&&policy?1:enabled?0:st.parallel;return worker;}
function ai542P3Record_(r,m){var t={success:0,failed:0};if(r.status==='success')t.success++;else t.failed++;return t;}
function ai542P3View_(){var t={};return {day:t.day,scope:'Pacific day'};}
function authorizeAndTestGemini(){var a=keys_();check_(a.length,'NO_API_KEY','لا يوجد مفتاح');var r=gemini_({action:'gemini_brief',prompt:'أجب بكلمة متصل'},{dir:'ADMIN'});Logger.log(JSON.stringify({status:r.status,model:r.model,code:r.code}));return r;}
function preflightV547SchedulerReadOnly(){var policy=ai547Policy_();return policy;}
function doPost(e){var a=e.action;if(a==='admin_reveal_dir_pin')return v5481RevealDirPin_();return protectedReport();}
`;
 let checks=0;
 const ok=(b,m)=>{if(!b)throw Error('FAIL '+m);checks++};
 const rejected=(fn,code)=>{try{fn();return false}catch(e){return e.message.startsWith(code)}};
 const candidate=patch(fixture,helpers);ok(candidate.edits===23,'23 exact edits');ok(candidate.protectedNonAi,'protected boundary');
 ok(candidate.code.includes('timeoutSeconds:timeoutSeconds')&&candidate.code.includes('followRedirects:false'),'timeout and redirect policy');
 ok(!candidate.code.includes('var canRetry=!v547Strict'),'no legacy 5xx retry');
 ok(candidate.code.includes('ai5494PrepareFenceLocked_')&&candidate.code.includes('setProperty(AI5494_FENCE_PROP_,fences)'),'persist fence');
 ok(candidate.code.includes("ai5494RequirePublic_(publicHash)"),'payload gate');
 ok(candidate.code.slice(candidate.code.indexOf('function doPost(e){'))===fixture.slice(fixture.indexOf('function doPost(e){')),'dispatcher unchanged');
 ok(candidate.code.split('// v54.2 P1:')[0]===fixture.split('// v54.2 P1:')[0],'report and PIN unchanged');
 ok(rejected(()=>patch(candidate.code,helpers),'ALREADY_PATCHED'),'no double application');
 ok(rejected(()=>patch(fixture.replace('function v5481RevealDirPin_','function priorPin_'),helpers),'CURRENT_PIN_REVEAL_BASELINE_REQUIRED'),'older version refused');
 ok(rejected(()=>patch(fixture.replace('var AI547_QUEUE_PROP_=','var OLD_QUEUE='),helpers),'ANCHOR_MISMATCH'),'missing anchor refused');
 ok(rejected(()=>patch(fixture.replace('var AI547_QUEUE_PROP_=','var AI547_QUEUE_PROP_=1;var AI547_QUEUE_PROP_='),helpers),'ANCHOR_MISMATCH'),'duplicate anchor refused');
 const crlf=patch(fixture.replace(/\n/g,'\r\n'),helpers);ok(!/(^|[^\r])\n/.test(crlf.code),'CRLF preserved');
 let actualPrivateSource='NOT_RUN';
 if(privateSource!==undefined){const p=patch(privateSource,helpers);ok(p.protectedNonAi&&p.edits===23,'actual private anchor/syntax and protected source');actualPrivateSource='ANCHOR_SYNTAX_ONLY_PASS';}
 return {checks,actualPrivateSource,realProviderCalls:0};
}
module.exports={patcherAcceptance};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),p=require('../tools/v5494/patch-backend-phase1.cjs'),helpers=fs.readFileSync(path.join(__dirname,'../tools/v5494/phase1-helpers.gs.txt'),'utf8');
 console.log(JSON.stringify(patcherAcceptance(p.applyBackendPhase1,helpers,process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):undefined)));
}
