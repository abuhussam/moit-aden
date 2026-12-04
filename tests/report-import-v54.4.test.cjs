// v54.4 release gate: pure rules and deterministic DOM simulation, no cloud/API calls.
// Run from repository root: node tests/report-import-v54.4.test.cjs
const fs = require('node:fs');
const path = require('node:path');
async function acceptance(html){
 const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).filter(s=>s.trim());
 for(const s of scripts)new Function(s);
 const source=scripts.at(-1), checks=[];
 const ok=(v,k)=>{if(!v)throw Error("FAIL: "+k);checks.push(k)};
 const reject=(f,k)=>{let threw=false;try{f()}catch(_){threw=true}ok(threw,k)};
 const catalog=[{id:"f1",name:"قمح",unit:"50 كجم"},{id:"f2",name:"أرز",unit:"25 كجم"}],violations=[{id:"v1",name:"مخالفة 1"},{id:"v2",name:"مخالفة 2"}],actions=[{id:"a1",name:"إجراء 1"}];
 const core=new Function(source.split("(function installReportImporter")[0]+";return makeReportCore")()(catalog,violations,actions);
 const a=html.indexOf('    const OcrP2 = (() => {'),b=html.indexOf('    function promptPage542',a);const ocrIdentity=Function(html.slice(a,b)+'\nreturn OcrP2.assertIdentity')();
 const raw=(fields=[],logs=[],seizures=[],meta={})=>({kind:fields.length+logs.length+seizures.length?"data":"noData",meta,fields,logs,seizures}),n=(key,value)=>({key,value,source:"نص مرئي",...(key.startsWith("price:")?{sourceName:catalog.find(c=>c.id===key.slice(6))?.name,sourceUnit:catalog.find(c=>c.id===key.slice(6))?.unit}:{})}),p=(id,result,state="done")=>({id,state,result}),scope={dir:"صيرة",date:"2026-11-29"};
 const log={firm:"مؤسسة",type:"تجاوز السعر",proc:"321",status:"قيد المتابعة",source:"نص مرئي"},seiz={item:"زيت",size:"لتر",qty:2,action:"إتلاف",date:"2026-11-29",firm:"مؤسسة",source:"نص مرئي"};
 ok(core.fields.size===14,"mapped known fields");ok(core.validate(raw([n("viol:v1",0)])).fields[0].value===0,"explicit zero");ok(core.validate(raw([n("price:f1",null)])).fields[0].value===null,"null preserved");
 for(const [k,v] of [["price:f1",0],["viol:v1",-1],["viol:v1",1.5],["viol:v1","2"],["price:f1",Infinity],["unknown",1]])reject(()=>core.validate(raw([n(k,v)])),"reject "+k+" "+v);
 reject(()=>core.validate({...raw(),kind:"data"}),"empty result");reject(()=>core.validate({...raw([n("viol:v1",1)]),kind:"noData"}),"false noData");reject(()=>core.validate(raw([],[],[],{date:"2026-02-30"})),"invalid date");reject(()=>core.validate(raw([{key:"viol:v1",value:1,source:""}])),"missing source");
 let m=core.merge([p("1",core.validate(raw([n("viol:v1",2)]))),p("2",core.validate(raw([n("viol:v1",2)])))],scope);ok(m.numerical[0].value===2&&m.numerical[0].reads.length===2,"equal repeats not summed");
 m=core.merge([p("1",core.validate(raw([n("viol:v1",2)]))),p("2",core.validate(raw([n("viol:v1",3)])))],scope);ok(m.numerical[0].conflict&&m.numerical[0].value===null&&!core.bulk(m.numerical[0]),"conflict rejected");
 m=core.merge([p("1",core.validate(raw([n("viol:v1",2),n("reportedViolations",3),n("violatingFirms",1),n("visits",8)])))],scope);ok(m.warnings.length===1,"total reconciliation");ok(m.numerical.find(x=>x.key==="visits").target===null,"visits independent");ok(m.numerical.find(x=>x.key==="violatingFirms").target==="#violatingFirmsInput","firms independent");
 m=core.merge([p("1",core.validate(raw([n("viol:v1",2)],[],[],{date:"2026-11-28"})))],scope);ok(m.mismatch.length===1&&!core.ready([p("1",core.validate(raw()))],m),"date mismatch");
 m=core.merge([p("1",core.validate(raw([n("viol:v1",2)],[],[],{directorate:"أخرى"})))],scope);ok(m.mismatch.length===1,"directorate mismatch");
 ok(!core.ready([p("1",null,"waiting")],{mismatch:[]}),"partial blocked");ok(!core.ready([p("1",null)],{mismatch:[]}),"done without data blocked");ok(core.ready([p("1",null,"excluded"),p("2",core.validate(raw()))],{mismatch:[]}),"explicit exclusion");
 m=core.merge([p("1",core.validate(raw([],[log]))),p("2",core.validate(raw([],[log])))],scope);ok(m.logs.length===1&&!m.logs[0].conflict,"dedup log");
 m=core.merge([p("1",core.validate(raw([],[log]))),p("2",core.validate(raw([],[{...log,status:"أُنجز"}])))],scope);ok(m.logs[0].conflict,"status conflict");
 m=core.merge([p("1",core.validate(raw([],[{...log,status:null}])))],scope);ok(m.logs[0].incomplete,"missing status");reject(()=>core.validate(raw([],[{...log,status:"unknown"}])),"invalid status");
 m=core.merge([p("1",core.validate(raw([],[],[seiz]))),p("2",core.validate(raw([],[],[{...seiz,qty:3}])))],scope);ok(m.seizures[0].conflict,"seizure conflict");
 m=core.merge([p("1",core.validate(raw([],[],[{...seiz,date:null}])))],scope);ok(m.seizures[0].incomplete,"no invented date");
 ok(!core.bulk({kind:"number",value:2,target:"#x",existingConflict:true})&&core.selectable({kind:"number",value:2,target:"#x",existingConflict:true}),"explicit numeric override only");ok(!core.selectable({kind:"log",value:"x",target:"log",existingConflict:true}),"existing log preserved");
 const bulkSource=html.slice(html.indexOf("    function priceOcrBulkEligible"),html.indexOf("    function renderDirPriceOcrTable()"));
 const bulk=new Function(bulkSource+";return priceOcrBulkEligible")();
 ok(bulk({price:100,level:"review"}),"bulk review row");ok(!bulk({price:100,level:"unclear"}),"bulk unclear excluded");ok(!bulk({price:100,level:"review",conflict:true}),"bulk conflict excluded");ok(!bulk({price:0,level:"review"}),"bulk zero excluded");
 // Lightweight deterministic DOM simulator. Does not exercise browser layout or live Gemini.
 class Node{
   constructor(tag="div"){this.tagName=tag;this.children=[];this.listeners={};this.value="";this.checked=false;this.disabled=false;this.files=[];this.textContent="";this.isConnected=true;this.validity={customError:false};this.validationMessage="";const set=new Set();this.classList={add:(...x)=>x.forEach(v=>set.add(v)),remove:(...x)=>x.forEach(v=>set.delete(v)),contains:x=>set.has(x)}}
   append(...a){for(const n of a){n.parent=this;this.children.push(n)}}replaceChildren(...a){for(const n of this.children)n.isConnected=false;this.children=[];this.append(...a)}get lastElementChild(){return this.children.at(-1)}addEventListener(k,fn){(this.listeners[k]??=[]).push(fn)}async fire(k){if(k==="click"&&this.disabled)return;for(const fn of this.listeners[k]||[])await fn({target:this})}dispatchEvent(){this.events=(this.events||0)+1;return true}querySelector(k){return this.map?.[k]||null}setCustomValidity(v){this.validity.customError=!!v;this.validationMessage=v}remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.isConnected=false}
 }
 // Run the actual bulk handler, including individual checkbox synchronization and partial blocking.
 const prices=[{id:"a",price:10,level:"review"},{id:"b",price:20,level:"ok"},{id:"c",price:30,level:"review",conflict:true},{id:"d",price:null,level:"unclear"}];
 const ids=new Map(),checksDOM=prices.map(x=>({checked:false,closest:()=>({dataset:{ocrItemId:x.id}})}));
 for(const id of ["dirPriceOcrSelectAll","dirPriceOcrClearAll","dirPriceOcrSelectedCount","dirPriceOcrApplyBtn"])ids.set(id,new Node());
 ids.set("dirPriceOcrTbody",{querySelectorAll:()=>checksDOM});
 const controls=new Function("document","_priceOcrRows","OcrP2","priceP2CanApply",bulkSource+";return {bulkPriceOcrSelection, setReady:v=>{priceP2CanApply=v}}")({getElementById:id=>ids.get(id)},{...prices,length:prices.length,filter:prices.filter.bind(prices),find:prices.find.bind(prices),some:prices.some.bind(prices),[Symbol.iterator]:prices[Symbol.iterator].bind(prices)}, {num:()=>null},false);
 controls.bulkPriceOcrSelection(true);ok(!prices.some(x=>x.checked),"price partial bulk blocked");controls.setReady(true);controls.bulkPriceOcrSelection(true);ok(prices.filter(x=>x.checked).length===2&&checksDOM.filter(x=>x.checked).length===2&&!ids.get("dirPriceOcrApplyBtn").disabled,"price bulk sync");controls.bulkPriceOcrSelection(false);ok(!prices.some(x=>x.checked)&&!checksDOM.some(x=>x.checked)&&ids.get("dirPriceOcrApplyBtn").disabled,"clear price bulk");
 const row=(prefix,data)=>{const tr=new Node("tr");tr.map={};for(const [k,v] of Object.entries(data)){const input=new Node("input");input.value=String(v);tr.map["."+prefix+"-"+k]=input}tr._photos=[];tr._refreshEvidenceUI=()=>tr.refreshed=true;return tr};
 function harness({fixture,cloudResponses=[],session="token",initial={}}){
   const nodes=new Map(),selectors=new Map(),calls=[],main=new Node(),doc={getElementById:id=>nodes.get(id)||null,createElement:tag=>new Node(tag),querySelector:k=>k==="main"?main:selectors.get(k)||null,querySelectorAll:k=>k==="#logTbody tr"?nodes.get("logTbody").children:k==="#seizTbody tr"?nodes.get("seizTbody").children:[]};
   for(const id of ["dirFullReportModal","dirFullReportFile","dirFullReportCloud","dirFullReportPreferGemini","dirFullReportPartial","dirFullReportGateReason","dirFullReportProgress","dirFullReportProgressLabel","dirFullReportRun","dirFullReportApply","dirFullReportPages","dirFullReportRows","dirFullReportStatus","dirFullReportSelectAll","dirFullReportClearAll","dirFullReportScopeConfirm","dirFullReportSummary","dirFullReportScopeText","openDirFullReportBtn","dirFullReportClose","dirFullReportCancel","directorateSelect","visitDateInput","logTbody","seizTbody"])nodes.set(id,new Node());
   nodes.get("dirFullReportModal").classList.add("hidden");nodes.get("directorateSelect").value="صيرة";nodes.get("visitDateInput").value="2026-11-29";
   for(const k of ['[data-price-id="f1"]','[data-price-id="f2"]','[data-viol-id="v1"]','[data-viol-id="v2"]','[data-act-id="a1"]','#summaryFirmsCovered','#violatingFirmsInput','#usdSell','#usdBuy','#sarSell','#sarBuy']){const a=new Node("input");a.value=initial[k]??(k.includes("viol")||k.includes("act")||k.includes("Firms")?"0":"");selectors.set(k,a)}
   let callback,auth=0,recalc=0,sessionValue=session;
   const params={window:{addEventListener:(k,f)=>{if(k==="DOMContentLoaded")callback=f},promptCloudPinBeforeSubmit:async()=>{auth++;sessionValue="token"}},document:doc,navigator:{onLine:true},getFull81PriceCatalog:()=>catalog,VIOLATIONS_LIST:violations,ACTIONS_LIST:actions,parseNumStrict:v=>({ok:v===""||Number.isFinite(Number(v)),value:v===""||v==null?null:Number(v)}),isUntouchedViolationSuggestion:r=>!!r.suggestion,moitUUID:()=>"uuid",preparePriceOcrFile:async()=>fixture,getDirPinGsUrl:()=>"mock",moitDirSession:()=>sessionValue,OcrP2:{local:p=>p.local||null,privateText:p=>!!p.private,assertIdentity:ocrIdentity},moitOcrPost542:async(url,payload,context)=>{calls.push({payload,context});let r=cloudResponses.shift();if(typeof r==="function")r=await r();if(r instanceof Error)throw r;return r},ensureOcrReviewImage542:async p=>p.dataUrl||"data:image/jpeg;base64,AA==",appendLogRow:()=>nodes.get("logTbody").append(row("log",{firm:"",type:"",proc:"",status:"قيد المتابعة"})),appendSeizRow:()=>nodes.get("seizTbody").append(row("seiz",{item:"",size:"",qty:"",action:"تحريز",date:"",firm:""})),recalculateKPIs:()=>{recalc++},showToast:()=>{},confirm:()=>true,Event:class{constructor(type){this.type=type}},File:class{},atob:()=>"a",setTimeout:()=>1,clearTimeout:()=>{},compressImageFileToDataUrl:(f,d,q,cb)=>cb({dataUrl:"data:image/jpeg;base64,AA=="})};
   new Function(...Object.keys(params),source)(...Object.values(params));callback();
   const $=id=>nodes.get(id),field=k=>selectors.get(k);
   const open=async()=>{await $("openDirFullReportBtn").fire("click");$("dirFullReportFile").files=[{name:"report.pdf",size:1000}];await $("dirFullReportFile").fire("change")};
   const start=async(consent=true,prefer=false)=>{$("dirFullReportCloud").checked=consent;$("dirFullReportPreferGemini").checked=prefer;await $("dirFullReportRun").fire("click")};
   const select=async()=>{await $("dirFullReportSelectAll").fire("click");$("dirFullReportScopeConfirm").checked=true;await $("dirFullReportScopeConfirm").fire("change")};
   const partial=async()=>{$("dirFullReportPartial").checked=true;await $("dirFullReportPartial").fire("change")};
   return {$,field,open,start,select,partial,calls,main,auth:()=>auth,recalc:()=>recalc,changeSession:v=>{sessionValue=v}};
 }
 const page=(extra={})=>({dataUrl:"data:image/jpeg;base64,AA==",base64:"AA==",mime:"image/jpeg",...extra}),localPage=page({local:{items:[{id:"f1",price:37000,row:1}],fx:{}}}),rate=Object.assign(Error("rate"),{code:"RATE_LIMIT"});
 let h=harness({fixture:[page(),page(),localPage],cloudResponses:[raw([n("viol:v1",3),n("violatingFirms",2),n("firmsCovered",8),n("act:a1",1),n("reportedViolations",3),n("visits",10)],[log]),rate,raw([n("fx:usdSell",1562),n("price:f2",20000),n("viol:v2",0)],[],[seiz])],initial:{'[data-price-id="f2"]':"19000"}});
 await h.open();ok(!h.$("dirFullReportRun").disabled,"prepare enables run");
 await h.start();ok(h.calls.length===2,"only cloud pages sent");ok(h.$("dirFullReportApply").disabled&&h.$("dirFullReportSelectAll").disabled,"partial cannot apply");ok(h.field('[data-viol-id="v1"]').value==="0","partial never mutates");ok(h.$("dirFullReportPages").children[2].children[0].textContent.includes("مكتملة"),"local later page completes despite quota");ok(h.$("dirFullReportPages").children[1].children[0].textContent.includes("بلغ حد الطلبات"),"rate translated");
 await h.start();ok(h.calls.length===3&&h.calls[2].context.pageId==="report-page-2","retry only pending page");ok(!h.$("dirFullReportSelectAll").disabled,"complete select enabled");ok(h.$("dirFullReportApply").disabled,"requires review acknowledgment");
 await h.select();ok(!h.$("dirFullReportApply").disabled,"bulk+ack ready");await h.$("dirFullReportApply").fire("click");
 ok(h.field('[data-price-id="f1"]').value==="37000","local price mapped");ok(h.field('[data-price-id="f2"]').value==="19000","existing price retained");ok(h.field('[data-viol-id="v1"]').value==="3","violation mapped");ok(h.field("#violatingFirmsInput").value==="2","firms not violations");ok(h.field("#summaryFirmsCovered").value==="8","firms not visits");ok(h.field('[data-act-id="a1"]').value==="1","action mapped");ok(h.field("#usdSell").value==="1562","FX mapped");ok(h.$("logTbody").children.length===1&&h.$("logTbody").children[0].querySelector(".log-proc").value==="321","log append");ok(h.$("seizTbody").children.length===1&&h.$("seizTbody").children[0].querySelector(".seiz-qty").value==="2","seizure append");ok(h.main.events===1&&h.recalc()===1,"one save and recalc");ok(h.calls.length===3,"apply no cloud call");await h.$("dirFullReportApply").fire("click");ok(h.$("logTbody").children.length===1,"repeat apply prevented");
 h=harness({fixture:[page(),page({private:true})],cloudResponses:[raw([n("viol:v1",2)])]});await h.open();await h.start(false);ok(h.calls.length===0&&h.$("dirFullReportApply").disabled,"no consent no cloud");await h.start(true);ok(h.calls.length===1&&h.$("dirFullReportApply").disabled,"private guard");
 h=harness({fixture:[localPage],session:"",cloudResponses:[]});await h.open();await h.start();ok(h.auth()===0&&h.calls.length===0,"all-local no auth");
 h=harness({fixture:[localPage],cloudResponses:[raw([n("price:f1",38000)])]});await h.open();await h.start(true,true);ok(h.calls.length===1,"explicit Gemini preference routes deterministic report page to cloud");await h.select();await h.$("dirFullReportApply").fire("click");ok(h.field('[data-price-id="f1"]').value==="38000","cloud-selected price applied after review");
 h=harness({fixture:[{...localPage,private:true}],cloudResponses:[]});await h.open();await h.start(true,true);ok(h.calls.length===0,"private deterministic page stays local even with cloud preference");
 h=harness({fixture:[page()],cloudResponses:[raw([n("viol:v1",2)],[],[],{date:"2026-11-28"})]});await h.open();await h.start();await h.select();ok(h.$("dirFullReportApply").disabled,"wrong date blocked");
 h=harness({fixture:[page()],cloudResponses:[raw([n("viol:v1",2)])]});await h.open();await h.start();await h.select();h.field('[data-viol-id="v1"]').value="7";await h.$("dirFullReportApply").fire("click");ok(h.field('[data-viol-id="v1"]').value==="7"&&h.main.events===undefined,"concurrent edit no overwrite");
 h=harness({fixture:[page()],cloudResponses:[raw([n("viol:v1",2),n("reportedViolations",2),n("price:f1",100)])],initial:{'[data-viol-id="v2"]':"1"}});await h.open();await h.start();await h.select();await h.$("dirFullReportApply").fire("click");ok(h.field('[data-viol-id="v1"]').value==="0"&&h.field('[data-price-id="f1"]').value===""&&h.main.events===undefined,"resulting form total mismatch atomic rejection");
 h=harness({fixture:[page(),page()],cloudResponses:[raw([n("viol:v1",2)],[log])]});await h.open();let evidence=h.$("dirFullReportPages").children[1];await evidence.children.find(x=>x.tagName==="button").fire("click");await h.start();ok(h.calls.length===1,"excluded evidence no cloud");await h.select();await h.$("dirFullReportApply").fire("click");evidence=h.$("dirFullReportPages").children[1];const target=evidence.children.find(x=>x.tagName==="select");target.value="0";await evidence.children.find(x=>x.tagName==="button"&&x.textContent.includes("إرفاق")).fire("click");ok(h.$("logTbody").children[0]._photos.length===1,"explicit evidence attachment");ok(h.calls.length===1,"evidence no additional cloud");
 h=harness({fixture:[page()],cloudResponses:[async()=>{h.changeSession("other");return raw([n("viol:v1",2)])}]});await h.open();await h.start();ok(h.$("dirFullReportApply").disabled&&h.field('[data-viol-id="v1"]').value==="0","late response rejected");
 // New real handler tests: opt-in partial merge, then resume only pending pages.
 const blocked=Object.assign(Error("policy"),{code:"AI_POLICY_UNVERIFIED"});
 h=harness({fixture:[localPage,page()],cloudResponses:[blocked,raw([n("viol:v1",2)])]});
 await h.open();await h.start();ok(h.$("dirFullReportApply").disabled&&!h.$("dirFullReportPartial").disabled,"partial is opt-in and offered");
 ok(h.$("dirFullReportGateReason").textContent.includes("بقي 1 صفحة"),"specific partial blocker visible");
 ok(h.$("dirFullReportRun").disabled===false,"policy gate remains manually resumable");
 await h.partial();await h.$("dirFullReportSelectAll").fire("click");ok(h.$("dirFullReportApply").disabled,"partial still needs acknowledgment");
 await h.select();ok(!h.$("dirFullReportApply").disabled,"reviewed partial enabled");await h.$("dirFullReportApply").fire("click");
 ok(h.field('[data-price-id="f1"]').value==="37000"&&h.field('[data-viol-id="v1"]').value==="0"&&h.calls.length===1&&h.main.events===1,"partial applies completed fields only, no cloud");
 ok(!h.$("dirFullReportRun").disabled&&h.$("dirFullReportApply").disabled,"partial stays resumable, no duplicate apply");
 await h.start();ok(h.calls.length===2&&h.calls[1].context.pageId==="report-page-2","resume does not resend complete pages");
 await h.select();await h.$("dirFullReportApply").fire("click");ok(h.field('[data-viol-id="v1"]').value==="2"&&h.field('[data-price-id="f1"]').value==="37000"&&h.main.events===2,"second batch adds only new values");
 h=harness({fixture:[page(),page()],cloudResponses:[raw([n("price:f1",100)],[],[],{date:"2026-11-28"}),rate]});await h.open();await h.start();await h.partial();await h.select();ok(h.$("dirFullReportApply").disabled&&h.$("dirFullReportGateReason").textContent.includes("تعارض"),"partial never bypasses known source scope mismatch");
 h=harness({fixture:[localPage,page()],cloudResponses:[rate]});await h.open();await h.start();await h.partial();await h.select();h.changeSession("new");await h.$("dirFullReportApply").fire("click");ok(h.field('[data-price-id="f1"]').value===""&&h.main.events===undefined,"partial stale session never writes");
 h=harness({fixture:[page(),page()],cloudResponses:[raw([n("viol:v1",2),n("reportedViolations",4),n("price:f1",100)]),rate]});await h.open();await h.start();await h.partial();await h.select();await h.$("dirFullReportApply").fire("click");ok(h.field('[data-price-id="f1"]').value===""&&h.field('[data-viol-id="v1"]').value==="0","partial preserves atomic total reconciliation");
 h=harness({fixture:[page(),page()],cloudResponses:[raw([n("price:f1",100)]),raw([n("price:f1",200)])]});await h.open();await h.start();
 const findEdit=()=>{const line=h.$("dirFullReportRows").children.find(x=>x.tagName==="div"&&x.children[0]?.type==="checkbox");const box=line.children[1],edit=box.children.find(x=>x.children.some(c=>c.tagName==="button"&&c.textContent==="تثبيت التصحيح"));return {line,input:edit.children[0],save:edit.children[1]}};
 let edit=findEdit();edit.input.value="-1";await edit.save.fire("click");ok(h.$("dirFullReportStatus").textContent.includes("غير صالحة")&&h.$("dirFullReportApply").disabled,"invalid correction rejected");
 edit=findEdit();edit.input.value="150.25";await edit.save.fire("click");await h.select();ok(h.$("dirFullReportApply").disabled,"manual correction never bulk selected");
 edit=findEdit();ok(edit.line.children[1].children.some(x=>x.textContent.includes("تصحيح يدوي")),"manual correction provenance visible");edit.line.children[0].checked=true;await edit.line.children[0].fire("change");
 await h.select();ok(!h.$("dirFullReportApply").disabled,"reviewed manual correction enabled");await h.$("dirFullReportApply").fire("click");ok(h.field('[data-price-id="f1"]').value==="150.25"&&h.calls.length===2,"manual correction exact decimal, no provider");
 h=harness({fixture:[page()],cloudResponses:[raw([n("viol:v1",null)])]});await h.open();await h.start();edit=findEdit();edit.input.value="1.5";await edit.save.fire("click");ok(h.$("dirFullReportStatus").textContent.includes("غير صالحة"),"fractional count correction rejected");
 h=harness({fixture:[page()],cloudResponses:[raw([n("viol:v1",null)])],initial:{'[data-viol-id="v1"]':""}});await h.open();await h.start();edit=findEdit();edit.input.value="0";await edit.save.fire("click");ok(h.$("dirFullReportRows").children.find(x=>x.tagName==="div"&&x.children[0]?.type==="checkbox").children[0].disabled===false,"explicit reviewed zero not unknown");
 // Execute actual OcrP2 batch routing with synthetic document rows and provider.
 const engine=new Function("parseNumStrict","moitUUID","MoitAdaptive55","moitOcrError542",html.slice(a,b)+";return OcrP2")(
   v=>({ok:v!==null&&v!==undefined&&v!==""&&Number.isFinite(Number(v)),value:Number(v)}),()=>"route-test",{plan:()=>null,errorDelay:()=>null},(code,msg)=>Object.assign(Error(msg),{code}));
 const geometry=(...cells)=>cells.map((s,i)=>({s,x:600-i*100}));
 const digital={fromPdf:true,hasRaster:false,rotated:false,textRows:[geometry("اسم الصنف","الوزن","السعر الحالي"),geometry("قمح","50 كجم","37000")],extractedText:"known public table"};
 const scopeJSON=JSON.stringify(["mock","صيرة","session","2026-11-29"]);
 const runRoute=async(page,prefer,permit=true)=>{let calls=0;const job=engine.create([page],scopeJSON,"prices");await engine.run(job,{catalog,current:()=>true,cloud:()=>permit,preferCloud:()=>prefer,send:async()=>{calls++;return {items:[{id:"f1",price:38000,conf:"high",sourceName:"قمح",sourceUnit:"50 كجم"}],fx:{}}}});return {calls,job}};
 let rr=await runRoute(digital,false);ok(rr.calls===0&&rr.job.pages[0].result.items[0].price===37000,"deterministic local option");
 rr=await runRoute(digital,true);ok(rr.calls===1&&rr.job.pages[0].result.items[0].price===38000,"explicit cloud choice bypasses local extraction");
 rr=await runRoute({...digital,extractedText:"رقم الهوية"},true);ok(rr.calls===0&&rr.job.pages[0].state==="done","private page remains local");
 rr=await runRoute(digital,true,"AI_SESSION_REQUIRED");ok(rr.calls===0&&rr.job.pages[0].state==="waiting","explicit cloud pending does not silently use local");
 // Gas OCR source scope is independent of the current UI selection.
 const gasScope=JSON.stringify(["mock","المعلا","session","2026-12-04"]);
 const gasResult={rows:[{agent:"وكيل تجريبي",qty:100,status:"صرف طبيعي"}],station:"جعولة",directorate:"المعلا",visitDate:"2026-12-04"};
 const gasPage=(data,id="p1")=>({id,state:"done",result:engine.validate(data,"gas",[],false)});
 const gasMerge=(...pages)=>engine.merge({scope:gasScope,mode:"gas",pages});
 ok(gasMerge(gasPage(gasResult)).scopeMismatch.length===0,"gas correct source scope accepted");
 ok(gasMerge(gasPage({...gasResult,directorate:"البريقة"})).scopeMismatch[0]==="p1","gas foreign source directorate blocked");
 ok(gasMerge(gasPage({...gasResult,visitDate:"2026-12-03"})).scopeMismatch[0]==="p1","gas prior source date blocked");
 ok(gasMerge(gasPage(gasResult),gasPage({...gasResult,visitDate:"2026-12-03"},"p2")).scopeMismatch.join()==="p2","gas multi-page scope mismatch retained");
 ok(gasMerge(gasPage({...gasResult,directorate:null,visitDate:null})).scopeMismatch.length===0,"gas unknown source metadata not fabricated");
 let invalidGasDate=false;try{gasPage({...gasResult,visitDate:"2026-02-30"})}catch(e){invalidGasDate=e.message==="INVALID_GAS_DATE"}ok(invalidGasDate,"invalid gas calendar date rejected");
 ok(html.includes("complete=progress.complete===progress.total&&!parsed.stationConflict&&!parsed.scopeMismatch.length"),"gas source mismatch disables approval");
 // Fractional prices must be exact across the document and deterministic price form paths.
 const fractional=engine.validate({items:[{id:"f1",price:18000.25,conf:"high",sourceName:"قمح",sourceUnit:"50 كجم"}],fx:{}},"prices",catalog,true);
 ok(fractional.items[0].price===18000.25,"OCR price fractional parity with Excel");
 ok(core.validate(raw([n("price:f1",18000.25)])).fields[0].value===18000.25,"report price fractional parity");
 h=harness({fixture:[page()],cloudResponses:[Object.assign(Error("invalid contract"),{code:"INVALID_DOCUMENT_SCHEMA"})]});await h.open();await h.start();ok(h.calls.length===1&&h.$("dirFullReportApply").disabled&&h.$("dirFullReportPages").children[0].children[0].textContent.includes("عقد البيانات"),"schema rejection remains pending without retry or apply");
 ok(html.includes("priceP2CanApply=complete")&&html.includes("privateText(p.page)?'PRIVACY_REQUIRED':cloud(p)")&&html.includes('<dialog id="dirCloudPinGateModal"'),"old gates retained");
 ok(!source.includes("ocrCachePolicy")&&source.includes("OcrP2.privateText"),"separate cache/privacy");
 return {scripts:scripts.length,count:checks.length,checks};
}
acceptance(fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8')).then(r=>{console.log(JSON.stringify(r,null,2));}).catch(e=>{console.error(e);process.exitCode=1;});
