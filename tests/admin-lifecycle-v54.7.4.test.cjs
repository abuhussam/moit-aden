'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
async function main(){
const html=fs.readFileSync('ops.html','utf8');
const start=html.indexOf('    let opsCloudDirPins = {}');
const end=html.indexOf('    function cleanPinDigitsOps(',start);
assert.ok(start>=0&&end>start);
// The production reset now stops the v55.1 countdown; include the actual
// production helper and its state, rather than stubbing away that call.
const countdown=html.match(/    let opsCountdownTimer551=null;\n    function opsStopCountdown551\(\)\{[^\n]+\}/);
assert.ok(countdown,'production countdown dependency');
const src=countdown[0]+'\n'+html.slice(start,end);
const nodes=new Map();
const doc={getElementById(id){if(!nodes.has(id)){const set=new Set();nodes.set(id,{value:'',textContent:'',disabled:false,classList:{contains:x=>set.has(x),add:x=>set.add(x),remove:x=>set.delete(x)},querySelectorAll:()=>[],replaceChildren(){this.textContent='';}});}return nodes.get(id);}};
const win={__moitOpsToken:'synthetic-session'};
const reqs=[],timers=new Map();let timerId=0,locks=0;
const fetchStub=(url,opts)=>new Promise((resolve,reject)=>reqs.push({url,opts,resolve,reject}));
class AbortStub{constructor(){this.signal={aborted:false};}abort(){this.signal.aborted=true;}}
let api;
const lock=()=>{locks++;win.__moitOpsToken='';doc.getElementById('opsPinsModal').classList.add('hidden');api.opsAdminReset();};
api=Function('window','document','fetch','AbortController','setTimeout','clearTimeout','getBakedUrl','showOpsLockOverlay',src+'\nlet opsGeminiKeys542=[];return {opsAdminRun,opsAdminReset,opsAdminRequest,opsAdminCurrent,opsAdminContext};')(win,doc,fetchStub,AbortStub,fn=>{const id=++timerId;timers.set(id,fn);return id;},id=>timers.delete(id),()=>'/synthetic',lock);
const complete=(i,j)=>reqs[i].resolve({ok:true,json:async()=>j});
const calls=[],errors=[];
const startJob=(group='keys',read=true,action='admin_get_gemini_keys')=>api.opsAdminRun(group,action,{},j=>calls.push(j.id),e=>errors.push(e.code),{read,timeout:10});
const drain=async()=>{for(let i=0;i<20;i++)await Promise.resolve();};
const a=startJob(),b=startJob();
assert.equal(reqs.length,1);assert.equal(a,b);assert.equal(doc.getElementById('opsGeminiRefresh542').disabled,true);
complete(0,{status:'success',id:'first'});await a;
assert.deepEqual(calls,['first']);assert.equal(doc.getElementById('opsGeminiRefresh542').disabled,false);
const old=startJob();doc.getElementById('opsPinsModal').classList.add('hidden');api.opsAdminReset();assert.equal(reqs[1].opts.signal.aborted,true,'closing panel cancels safe list reads');
doc.getElementById('opsPinsModal').classList.remove('hidden');const fresh=startJob();
assert.equal(reqs.length,2);complete(1,{status:'success',id:'stale'});await old;await drain();
assert.equal(reqs.length,3);assert.deepEqual(calls,['first']);
complete(2,{status:'success',id:'fresh'});await fresh;assert.deepEqual(calls,['first','fresh']);
const t=startJob();assert.equal(timers.size,1);for(const fn of [...timers.values()])fn();await t;
assert.deepEqual(errors,['TIMEOUT']);assert.equal(reqs[3].opts.signal.aborted,true);assert.equal(doc.getElementById('opsGeminiRefresh542').disabled,false);
complete(3,{status:'success',id:'late'});await drain();assert.deepEqual(calls,['first','fresh']);
const malformed=startJob();complete(4,{status:'error',code:'UNEXPECTED',error:'synthetic-secret'});await malformed;assert.deepEqual(errors,['TIMEOUT','REQUEST_FAILED']);
const unknown=startJob();complete(5,{status:'error',code:'UNKNOWN_ACTION'});await unknown;assert.equal(errors.at(-1),'UNKNOWN_ACTION');
const write=startJob('keys',false,'admin_remove_gemini_key');const dup=startJob('keys',false,'admin_remove_gemini_key');assert.equal(write,dup);assert.equal(reqs.length,7);reqs[6].reject(new Error('synthetic offline'));await write;assert.equal(reqs.length,7);
const expired=startJob();complete(7,{status:'error',code:'AUTH_REQUIRED'});await expired;assert.equal(locks,1);assert.equal(win.__moitOpsToken,'');assert.equal(doc.getElementById('opsPinsModal').classList.contains('hidden'),true);
await startJob();assert.equal(reqs.length,8);
assert.equal(timers.size,0);console.log('v54.7.4 lifecycle PASS: deduplication, stale response, timeout, failure, auth and write no-retry');
}
module.exports=main();
if(require.main===module)module.exports.catch(e=>{console.error(e);process.exitCode=1;});
