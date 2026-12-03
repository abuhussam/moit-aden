'use strict';
// Apply after phase 1, offline, to a private candidate. Never commit the generated Code.gs.
function applySchedulerPhase2(source,helpers){
 if(typeof source!=='string'||!source.includes('MOIT_V5494_PHASE1')||source.includes('MOIT_V5494_PHASE2_SCHEDULER'))throw Error('PHASE1_REQUIRED_OR_ALREADY_PATCHED');
 if(typeof helpers!=='string'||!helpers.includes('MOIT_V5494_PHASE2_SCHEDULER'))throw Error('MISSING_SCHEDULER_HELPERS');
 const eol=source.includes('\r\n')?'\r\n':'\n',base=source.replace(/\r\n/g,'\n');let out=base,edits=0;
 function rep(a,b){if(out.split(a).length!==2)throw Error('ANCHOR_MISMATCH:'+a.slice(0,90));out=out.replace(a,()=>b);edits++;}
 rep("var AI547_QUEUE_PROP_=",helpers+"\nvar AI547_QUEUE_PROP_=");
 rep("function ai547Ticket_(q,req,hash,dir,now)","function ai547Ticket_(q,req,hash,dir,now,tokens)");
 rep("prev.until=now+AI547_QUEUE_TTL_;return null;","if(ai5494FairEnabled_()){if(prev.tokens!=null&&prev.tokens!==tokens)return {code:'AI_REQUEST_CONFLICT'};prev.tokens=tokens;}prev.until=now+(ai5494FairEnabled_()?45000:AI547_QUEUE_TTL_);return null;");
 rep("q[req]={hash:hash,dir:dir,since:since,until:now+AI547_QUEUE_TTL_};","q[req]={hash:hash,dir:dir,since:since,until:now+(ai5494FairEnabled_()?45000:AI547_QUEUE_TTL_)};if(ai5494FairEnabled_())q[req].tokens=tokens;");
 rep("if(Object.keys(q).length>=AI547_QUEUE_MAX_)return {code:'AI_QUEUE_CAPACITY',retryAfterMs:3000,retrySafe:false};","if(ai5494FairEnabled_()&&ai5494ScopeQueueFull_(q,dir))return {code:'AI_QUEUE_BUSY',retryAfterMs:1500,retrySafe:true};if(Object.keys(q).length>=AI547_QUEUE_MAX_)return {code:'AI_QUEUE_CAPACITY',retryAfterMs:3000,retrySafe:false};");
 rep("function ai547AdmitLocked_(req,hash,dir,ks,st,limits,now)","function ai547AdmitLocked_(req,hash,dir,ks,st,limits,now,tokens)");
 rep("var q=ai547QueueRead_(now),conflict=ai547Ticket_(q,req,hash,dir,now);","if(ai5494FairEnabled_()&&(!Number.isSafeInteger(tokens)||tokens<=0||tokens>limits.tpm))return {code:'RATE_LIMIT',retrySafe:false};var q=ai547QueueRead_(now),conflict=ai547Ticket_(q,req,hash,dir,now,tokens);");
 rep("if(active.length>=st.parallel||ai547Head_(q,active,now,st.minute,limits.dirRpm)!==req","var fair=ai5494FairEnabled_(),budget=fair?ai5494PendingBudget_(active,st.minute,limits,now,st.daily):null;if(active.length>=st.parallel||(fair&&(budget.blocked||ai5494FairHead_(q,active,now,budget.minute,limits,st)!==req))||(!fair&&ai547Head_(q,active,now,st.minute,limits.dirRpm)!==req)");
 rep("st.leases[req]={dir:dir,key:pick.id,until:now+AI542_LEASE_MS_,strict:true};","st.leases[req]={dir:dir,key:pick.id,until:now+AI542_LEASE_MS_,strict:true};if(ai5494FairEnabled_())st.leases[req].estimatedTokens=tokens;");
 rep("ai542Write_(st);delete q[req];ai547QueueWrite_(q);return {pick:pick,parallel:st.parallel};","if(ai5494FairEnabled_())ai5494ChargeService_(st,q,req);ai542Write_(st);delete q[req];ai547QueueWrite_(q);return {pick:pick,parallel:st.parallel};");
 rep("function ai542Admit_(req,hash,scope,dir,ks,metrics)","function ai542Admit_(req,hash,scope,dir,ks,metrics,tokens)");
 rep("return ai547AdmitLocked_(req,hash,dir,ks,st,limits,now);","return ai547AdmitLocked_(req,hash,dir,ks,st,limits,now,tokens);");
 rep("var ad=ai542Admit_(req,hash,scope,s.dir,ks,metrics);","var ad=ai542Admit_(req,hash,scope,s.dir,ks,metrics,estimated);");
 rep("if(ms<12000){st.streak++;if(st.streak>=8){st.parallel=Math.min(lim.max,st.parallel+1);st.streak=0;}}else st.streak=0;","if(!ai5494FairEnabled_()){if(ms<12000){st.streak++;if(st.streak>=8){st.parallel=Math.min(lim.max,st.parallel+1);st.streak=0;}}else st.streak=0;}");
 rep("st.parallel=Math.max(1,st.parallel-1);if(extra.persistent)","if(!ai5494FairEnabled_())st.parallel=Math.max(1,st.parallel-1);if(extra.persistent)");
 rep("if(Number.isFinite(extra.actualTokens)){","if(ai5494FairEnabled_()){var cap=1,pressure=false;try{var policy=ai5494Gate_().policy;cap=Math.min(lim.max,policy.authorizedWorkerLimit,keys_().filter(k=>{var id=ai542KeyId_(k),r=st.stats[id]||{};return policy.approvedKeyRefs.includes(id)&&!r.disabled&&!r.authBlocked;}).length,9);pressure=Object.values(ai547QueueRead_(now)).some(t=>!t.cancelled);}catch(_){}ai5494Adaptive_(st,code,ms,now,cap,pressure);}if(Number.isFinite(extra.actualTokens)){");
 const marker='// v54.2 P1:',dispatcher='function doPost(e){';
 if(base.split(marker)[0]!==out.split(marker)[0]||base.slice(base.indexOf(dispatcher))!==out.slice(out.indexOf(dispatcher)))throw Error('PROTECTED_NON_AI_CHANGED');
 new Function(out);
 return {code:eol==='\r\n'?out.replace(/\n/g,'\r\n'):out,edits,protectedNonAi:true};
}
module.exports={applySchedulerPhase2};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
 const {applyBackendPhase1}=require('./patch-backend-phase1.cjs');
 const input=process.argv[2],dest=process.argv[3];if(!input||!dest)throw Error('Usage: node patch-backend-phase2.cjs <private-original-Code.gs> <new-private-output-dir>');
 const raw=fs.readFileSync(input),phase1=applyBackendPhase1(raw.toString('utf8'),fs.readFileSync(path.join(__dirname,'phase1-helpers.gs.txt'),'utf8'));
 const phase2=applySchedulerPhase2(phase1.code,fs.readFileSync(path.join(__dirname,'phase2-scheduler.gs.txt'),'utf8'));
 const root=fs.realpathSync(path.resolve(__dirname,'../..')),parent=fs.realpathSync(path.dirname(path.resolve(dest))),target=path.join(parent,path.basename(dest)),relative=path.relative(root,target);
 if(relative===''||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw Error('OUTPUT_MUST_BE_PRIVATE_OUTSIDE_REPOSITORY');
 fs.mkdirSync(target,{mode:0o700});const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
 for(const [n,data] of [['Code.original.gs',raw],['Code.phase1.gs',phase1.code],['Code.gs',phase2.code],['manifest.json',JSON.stringify({release:'v54.9.4-phase2-candidate',originalSHA256:digest(raw),phase1SHA256:digest(phase1.code),candidateSHA256:digest(phase2.code),phase1Edits:phase1.edits,phase2Edits:phase2.edits,productionReady:false},null,2)]])fs.writeFileSync(path.join(target,n),data,{flag:'wx',mode:0o600});
 console.log('PRIVATE_PHASE2_CANDIDATE_CREATED; NO DEPLOYMENT');
}
