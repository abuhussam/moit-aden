// Reproducible auto-update acceptance suite; deterministic worker and browser mocks, no API requests.
const fs=require('node:fs'),path=require('node:path');
async function acceptance(files){
const worker=files["sw.js"], updater=files["auto-update-v54.js"], build=files["prepare-hosting.sh"];
const checks=[];const ok=(x,k)=>{if(!x)throw Error("FAIL "+k);checks.push(k)};
const ID="0123456789abcdef",OLD="abcdef0123456789",ROOT="https://example.test/";
class U{
 constructor(input,base=ROOT){let s=String(input);if(!s.startsWith("http")){s=s.startsWith("/")?ROOT.slice(0,-1)+s:String(base).replace(/[^/]*$/,"")+s.replace(/^\.\//,"")}let m=s.match(/^(https?:\/\/[^/]+)([^?#]*)(\?[^#]*)?/);if(!m)throw Error("URL");this.origin=m[1];this.pathname=m[2]||"/";this.search=m[3]||"";this.href=this.origin+this.pathname+this.search;this.params=this.search.slice(1).split("&").filter(Boolean).map(x=>x.split("="));this.searchParams={get:k=>this.params.find(x=>x[0]===k)?.[1]||null,[Symbol.iterator]:()=>this.params[Symbol.iterator]()}}
 toString(){return this.href}
}
class Req{constructor(url,opts={}){this.url=String(url);Object.assign(this,opts);this.method=opts.method||"GET";this.mode=opts.mode||"cors"}}
class Res{constructor(value,ok=true){this.value=value;this.ok=ok;this.type="basic"}clone(){return new Res(this.value,this.ok)}async json(){return this.value}async arrayBuffer(){return new Uint8Array([typeof this.value==="number"?this.value:1]).buffer}static error(){return {error:true}}}
const core=["index.html","ops.html","analytics-v54.js","hybrid-v54.js","closure-v54.js","auto-update-v54.js","ai-client-v54.7.js","manifest.json","manifest-ops.json","icon-192.png","icon-512.png"];
const hash=n=>n.toString(16).padStart(2,"0").repeat(32);
function workerHarness({badHash=false,badManifest=false,changedManifest=false,httpFail=false,clients=[],lists=null}={}){
 const events={},stores=new Map(),network=[],removed=[],messages=[];let clock=100000,skips=0,manifestReads=0,listCount=0;
 const self={registration:{scope:ROOT},location:{origin:ROOT.slice(0,-1)},clients:{matchAll:async()=>lists?lists[Math.min(listCount++,lists.length-1)]:clients},skipWaiting:async()=>{skips++},addEventListener:(k,fn)=>events[k]=fn};
 const caches={open:async k=>{if(!stores.has(k))stores.set(k,new Map());return {put:async(url,r)=>stores.get(k).set(url,r)}},keys:async()=>Array.from(stores.keys()),delete:async k=>{removed.push(k);return stores.delete(k)},match:async(k,{cacheName})=>stores.get(cacheName)?.get(k)};
 const fetch=async req=>{network.push(req);const path=new U(req.url).pathname.slice(1);if(path==="moit-build.json"){manifestReads++;return new Res({id:badManifest||changedManifest&&manifestReads>1?OLD:ID,files:Object.fromEntries(core.map((p,i)=>[p,hash(i+1)]))})}return new Res(core.indexOf(path)+1+(badHash&&path==="ops.html"?1:0),!(httpFail&&path==="ops.html"))};
 const crypto={subtle:{digest:async(_,b)=>new Uint8Array(32).fill(new Uint8Array(b)[0]).buffer}};
 class Channel{constructor(){this.port1={onmessage:null,close(){}};this.port2={postMessage:d=>this.port1.onmessage?.({data:d})}}}
 const DateMock={now:()=>clock};
 const timer=(fn)=>{Promise.resolve().then(fn);return 1};
 new Function("self","caches","fetch","crypto","URL","Request","Response","MessageChannel","Date","setTimeout","clearTimeout",worker.replaceAll("__MOIT_BUILD_ID__",ID))(self,caches,fetch,crypto,U,Req,Res,Channel,DateMock,timer,()=>{});
 async function fire(k,e={}){let p;events[k]({...e,waitUntil:v=>p=v,respondWith:v=>p=v});return p}
 return {fire,stores,network,removed,messages,skips:()=>skips,advance:n=>clock+=n};
}
let w=workerHarness();w.stores.set("moit-aden-gh-"+OLD,new Map());await w.fire("install");
ok(w.stores.get("moit-aden-gh-"+ID).size===core.length,"all eleven core assets staged");
ok(w.network.length===core.length+2&&w.network.every(r=>r.cache==="no-store"),"manifest checks before/after and bypass HTTP cache");
ok(w.stores.has("moit-aden-gh-"+OLD),"install leaves active generation untouched");
for(const [opt,label] of [[{badHash:true},"corrupt asset"],[{badManifest:true},"wrong manifest"],[{changedManifest:true},"deploy changed mid-install"],[{httpFail:true},"HTTP failure"]]){
 w=workerHarness(opt);w.stores.set("moit-aden-gh-"+OLD,new Map());let failed=false;try{await w.fire("install")}catch(_){failed=true}ok(failed&&!w.stores.has("moit-aden-gh-"+ID)&&w.stores.has("moit-aden-gh-"+OLD),label+" aborts only new cache");
}
w=workerHarness();for(const k of ["unrelated-data","moit-aden-gh-very-old","moit-aden-gh-"+OLD,"moit-aden-gh-"+ID])w.stores.set(k,new Map());await w.fire("activate");ok(!w.stores.has("moit-aden-gh-very-old")&&w.stores.has("unrelated-data")&&w.stores.has("moit-aden-gh-"+OLD),"cleanup preserves unrelated and previous cache");
w.stores.get("moit-aden-gh-"+ID).set(ROOT+"index.html","new index");w.stores.get("moit-aden-gh-"+ID).set(ROOT+"ops.html","new ops");w.stores.get("moit-aden-gh-"+OLD).set(ROOT+"analytics-v54.js","old JS");w.stores.get("moit-aden-gh-"+ID).set(ROOT+"analytics-v54.js","new JS");
ok(await w.fire("fetch",{request:new Req(ROOT,{mode:"navigate"})})==="new index","root alias cached");
ok(await w.fire("fetch",{request:new Req(ROOT+"ops.html?v=54.4",{mode:"navigate"})})==="new ops","navigation consistent with active generation");
ok(await w.fire("fetch",{request:new Req(ROOT+"analytics-v54.js?moit_build="+OLD)})==="old JS","old document stays on its generation");
ok(await w.fire("fetch",{request:new Req(ROOT+"analytics-v54.js?moit_build="+ID)})==="new JS","new document uses new generation");
ok((await w.fire("fetch",{request:new Req(ROOT+"analytics-v54.js?moit_build=1111111111111111")})).error,"unknown generation never substitutes current code");
for(const [url,method,label] of [[ROOT+"api","GET","arbitrary data"],["https://script.google.com/macros/s/x/exec","GET","external API GET"],[ROOT+"index.html","POST","POST"],[ROOT+"analytics-v54.js?token=secret","GET","unrecognized query"]])ok(await w.fire("fetch",{request:new Req(url,{method})})===undefined,label+" not intercepted");
const messages=[];
function client(id,prepare=true,commit=true){return {id,url:ROOT+"index.html",postMessage:(m,ports)=>{messages.push([id,m.type]);if(m.type==="MOIT_UPDATE_PREPARE"&&prepare!==null)ports[0].postMessage({round:m.round,ok:prepare});if(m.type==="MOIT_UPDATE_COMMIT"&&commit!==null)ports[0].postMessage({round:m.round,ok:commit})}}}
let a=client("a"),b=client("b");const request={data:{type:"MOIT_UPDATE_REQUEST",protocol:1},source:a};
w=workerHarness({clients:[a,b]});await w.fire("message",request);ok(w.skips()===1&&messages.filter(x=>x[1]==="MOIT_UPDATE_COMMIT").length===2,"all tabs approve two-phase activation");
await w.fire("message",request);ok(w.skips()===1,"activation rounds throttled");
messages.length=0;w=workerHarness({clients:[a,client("busy",false)]});await w.fire("message",request);ok(w.skips()===0&&!messages.some(x=>x[1]==="MOIT_UPDATE_COMMIT")&&messages.some(x=>x[1]==="MOIT_UPDATE_ABORT"),"busy tab veto; no UI commit");
messages.length=0;w=workerHarness({clients:[a,client("legacy",null)]});await w.fire("message",request);ok(w.skips()===0&&!messages.some(x=>x[1]==="MOIT_UPDATE_COMMIT"),"legacy/nonresponsive tab veto");
w=workerHarness({clients:[a,client("late",true,false)]});await w.fire("message",request);ok(w.skips()===0,"late change vetoes commit");
w=workerHarness({lists:[[a],[a,b]]});await w.fire("message",request);ok(w.skips()===0,"new tab between phases veto");
w=workerHarness({lists:[[a],[a],[a,b]]});await w.fire("message",request);ok(w.skips()===0,"new tab before activation veto");
w=workerHarness({clients:[a]});await w.fire("message",{...request,source:{id:"outsider"}});ok(w.skips()===0,"foreign source rejected");
w=workerHarness({clients:[a]});await w.fire("message",{...request,data:{type:"SKIP_WAITING"}});ok(w.skips()===0,"unguarded skip message ignored");
// Client integration: real updater with deterministic mocked browser clock, events and DOM.
function clientHarness(){
 let clock=100000,reloads=0,updates=0,requests=0,registerOpts=null,decision=true;
 const timers=new Map(),intervals=[],swEvents={},windowEvents={},docEvents={},elements=new Map(),modals=[];let seq=0;
 class Node{constructor(tag){this.tagName=tag;this.style={};this.children=[];this.listeners={};this.hidden=false;this.classList={contains:()=>false};this.isConnected=true}append(...nodes){for(const n of nodes){this.children.push(n);n.parent=this;if(n.id)elements.set(n.id,n)}}setAttribute(){}addEventListener(k,f){this.listeners[k]=f}querySelector(k){return this.children.find(n=>"#"+n.id===k)||null}remove(){this.isConnected=false;elements.delete(this.id);if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)}focus(){}getClientRects(){return [1]}closest(){return this.id==="moitSwUpdateBar"||this.parent?.id==="moitSwUpdateBar"?this:null}}
 const body=new Node("body"),header=new Node("header"),document={body,readyState:"complete",visibilityState:"visible",createElement:t=>new Node(t),querySelector:k=>k==="header"?header:k.startsWith("meta")?{content:ID}:null,querySelectorAll:()=>modals,addEventListener:(k,f)=>docEvents[k]=f};
 const waiting={postMessage:d=>{if(d.type==="MOIT_UPDATE_REQUEST")requests++}},reg={waiting,installing:null,addEventListener(){},update:async()=>{updates++}},sw={controller:{},register:async(_,opt)=>{registerOpts=opt;return reg},addEventListener:(k,f)=>swEvents[k]=f};
 let resolveFetch=null,fetchCalls=0;
 const window={fetch:()=>{fetchCalls++;return new Promise(r=>resolveFetch=r)},addEventListener:(k,f)=>windowEvents[k]=f};
 const navigator={serviceWorker:sw,onLine:true},location={protocol:"https:",hostname:"example.test",reload:()=>reloads++};
 const setTimer=(fn,ms)=>{timers.set(++seq,{fn,ms});return seq};
 new Function("window","document","navigator","location","Date","getComputedStyle","confirm","setInterval","setTimeout","clearTimeout",updater)(window,document,navigator,location,{now:()=>clock},()=>({visibility:"visible"}),()=>decision,(fn,ms)=>intervals.push({fn,ms}),setTimer,id=>timers.delete(id));
 const flush=async()=>{for(let i=0;i<10;i++)await Promise.resolve()};
 const send=(type,round="r",source=waiting)=>{let reply=null;swEvents.message({data:{type,protocol:1,round},ports:[{postMessage:d=>reply=d.ok}],source});return reply};
 return {flush,send,window,document,navigator,reg,sw,modals,intervals,timers,advance:n=>clock+=n,reloads:()=>reloads,updates:()=>updates,requests:()=>requests,opts:()=>registerOpts,changed:()=>swEvents.controllerchange(),interact:()=>docEvents.input({isTrusted:true,target:{closest:()=>null}}),synthetic:()=>docEvents.input({isTrusted:false}),manual:()=>elements.get("moitSwUpdateBar").children[1].listeners.click(),decision:v=>decision=v,lock:()=>elements.has("moitSwUpdateLock"),endFetch:()=>resolveFetch({ok:true}),focus:()=>windowEvents.focus(),online:()=>windowEvents.online(),visibility:()=>docEvents.visibilitychange(),badge:()=>elements.get("moitBuildBadge")};
}
let h=clientHarness();await h.flush();ok(h.opts().updateViaCache==="none"&&h.updates()===1,"initial explicit revalidation");
ok(h.badge().textContent.includes(ID),"actual build badge");
ok(h.send("MOIT_UPDATE_PREPARE")===false,"startup quiet window");
h.advance(6000);h.synthetic();ok(h.send("MOIT_UPDATE_PREPARE")===true&&!h.lock(),"prepare read-only, synthetic events do not dirty");
ok(h.send("MOIT_UPDATE_COMMIT")===true&&h.lock(),"commit lock after readiness");
h.changed();ok(h.reloads()===1&&!h.lock(),"approved activation reloads once");
h.changed();ok(h.reloads()===1,"no reload loop");
h=clientHarness();await h.flush();h.advance(6000);h.interact();ok(h.send("MOIT_UPDATE_PREPARE")===false&&!h.lock(),"trusted editing veto");
h.changed();ok(h.reloads()===0,"controller change never reloads dirty tab");
h.decision(false);h.manual();ok(h.reloads()===0,"manual cancellation preserves work");
h.decision(true);h.manual();ok(h.reloads()===1,"explicit saved-work confirmation updates");
h=clientHarness();await h.flush();h.advance(6000);h.modals.push({id:"dirFullReportModal",hidden:false,classList:{contains:()=>false},getClientRects:()=>[1]});ok(h.send("MOIT_UPDATE_PREPARE")===false,"open report OCR modal veto");h.manual();ok(h.reloads()===0,"manual update also respects modal");
h=clientHarness();await h.flush();h.advance(6000);const f=h.window.fetch("api");ok(h.send("MOIT_UPDATE_PREPARE")===false,"inflight network veto");h.endFetch();await f;ok(h.send("MOIT_UPDATE_PREPARE")===false,"response quiet window");h.advance(6000);ok(h.send("MOIT_UPDATE_PREPARE")===true,"network settled allows prepare");h.interact();ok(h.send("MOIT_UPDATE_COMMIT")===false&&!h.lock(),"new input between phases veto");
h=clientHarness();await h.flush();h.advance(6000);h.navigator.onLine=false;let count=h.updates();h.focus();await h.flush();ok(h.updates()===count&&h.send("MOIT_UPDATE_PREPARE")===false,"offline no checks or activation");h.navigator.onLine=true;h.online();await h.flush();ok(h.updates()===count+1,"online immediate check");
h.advance(6000);count=h.updates();h.focus();await h.flush();ok(h.updates()===count+1,"focus revalidation");h.focus();await h.flush();ok(h.updates()===count+1,"focus throttle");
h.advance(60000);count=h.updates();h.intervals.find(x=>x.ms===60000).fn();await h.flush();ok(h.updates()===count+1,"periodic revalidation");
h.advance(6000);ok(h.send("MOIT_UPDATE_PREPARE","wrong",{})===null,"untrusted worker message ignored");ok(h.send("MOIT_UPDATE_COMMIT","missing")===false,"commit without prepare rejected");
h.send("MOIT_UPDATE_PREPARE");h.send("MOIT_UPDATE_COMMIT");h.send("MOIT_UPDATE_ABORT");ok(!h.lock()&&h.reloads()===0,"aborted handshake unlocks");
h=clientHarness();await h.flush();h.advance(6000);h.send("MOIT_UPDATE_PREPARE");h.send("MOIT_UPDATE_COMMIT");for(const t of h.timers.values())if(t.ms===18000)t.fn();ok(!h.lock()&&h.reloads()===0,"lock expires safely if activation fails");
for(const p of ["index.html","ops.html"]){ok(files[p].includes('name="moit-build-id" content="__MOIT_BUILD_ID__"')&&files[p].includes('src="./auto-update-v54.js"'),p+" wiring");ok(!files[p].includes("initV40SwAutoUpdateWatcher")&&!files[p].includes("serviceWorker.register('./sw.js')"),p+" old watcher removed");for(const m of files[p].matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())new Function(m[1]);}
new Function(updater);new Function(worker);new Function(build.split("node <<'MOIT_BUILD'\n")[1].split("\nMOIT_BUILD")[0]);ok(true,"all scripts compile");
ok(build.includes("prepare-hosting.sh','firebase.json'")&&build.includes("moit-build.json")&&build.includes("?moit_build="),"content-addressed build and versioned assets");
const headers=JSON.parse(files["firebase.json"]).hosting.headers;ok(["/sw.js","/moit-build.json","/index.html","/ops.html"].every(path=>headers.some(h=>h.source===path&&h.headers[0].value.includes("no-cache"))),"revalidate host entry points");
ok(!/localStorage|sessionStorage|indexedDB/.test(worker+updater),"updater never deletes or modifies user storage");
return {passed:checks.length,checks};
}
const names=['sw.js','auto-update-v54.js','prepare-hosting.sh','index.html','ops.html','firebase.json'];
acceptance(Object.fromEntries(names.map(n=>[n,fs.readFileSync(path.join(__dirname,'..',n),'utf8')]))).then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1});
