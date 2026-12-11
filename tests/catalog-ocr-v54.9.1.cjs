'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
async function main(){
const I=fs.readFileSync('index.html','utf8');
const a=I.indexOf('    const OcrP2 = (() => {'),z=I.indexOf('    function promptPage542',a),ns=I.indexOf('    function parseNumStrict('),ne=I.indexOf('    function parseNum(val)',ns);
const E=Function('MoitAdaptive55','moitUUID','moitOcrError542',I.slice(ns,ne)+'\n'+I.slice(a,z)+'\nreturn OcrP2')({plan:()=>null,errorDelay:()=>null},()=> 'fixture',(code,msg)=>Object.assign(Error(msg),{code}));
const names=['FLOUR_ITEMS','RICE_ITEMS','SUGAR_ITEMS','OIL_ITEMS','MILK_ITEMS','FISH1_ITEMS','FISH2_ITEMS','VEG_MEAT_ITEMS','POULTRY_ITEMS','FROZEN_POULTRY_ITEMS'];
const C=Function(names.map(n=>I.match(new RegExp('const '+n+'\\s*=\\s*\\[[\\s\\S]*?\\];'))[0]).join('\n')+'\n'+I.slice(I.indexOf('    function getFull81PriceCatalog()'),I.indexOf('    function extractNumericSizeValue('))+'\nreturn getFull81PriceCatalog()')();
let checks=0;const ok=(c,m)=>{assert.ok(c,m);checks++};const rejects=(fn,m)=>{assert.throws(fn,undefined,m);checks++};
ok(C.length===89&&new Set(C.map(c=>c.id)).size===89,'district catalog');
const page=(name,unit,current,previous='99999')=>({fromPdf:true,hasRaster:false,rotated:false,textRows:[[{x:400,s:'الصنف'},{x:300,s:'العبوة'},{x:200,s:'السعر السابق'},{x:100,s:'السعر الحالي'}],[{x:400,s:name},{x:300,s:unit},{x:200,s:previous},{x:100,s:String(current)}]]});
const raw=(items=[],noData=false)=>({items,fx:{},...(noData?{noData:true}:{})});
const row=(id,price,extra={})=>{const c=C.find(x=>x.id===id);return {id,price,conf:'high',sourceName:c?.name||'مجهول',sourceUnit:c?E.catalogUnit(c):'1 كجم',...extra}};
for(const [n,c] of C.entries()){const price=10000+n;const x=E.local(page(c.name,E.catalogUnit(c),price),'prices',C);ok(x?.items.length===1&&x.items[0].id===c.id&&x.items[0].price===price,'local OCR '+c.id);const y=E.validate(raw([row(c.id,price)]),'prices',C,true);ok(y.items[0].id===c.id&&y.items[0].price===price,'cloud schema '+c.id);if(!c.unit)ok(E.local(page(c.name,'',price),'prices',C)?.items[0].id===c.id,'implicit fixed unit '+c.id);}
for(const [n,u,id] of [['حليب الرعاية','2.5 كجم','m11'],['حليب الرعاية','1.8 كجم','m12'],['زيت الفخامة','١٫٥ لتر','o14'],['زيت الفخامة','لتر ونصف','o14'],['زيت ماليزي','20L','o11'],['أرز الربان','40 كيلو','r11'],['بر مطحون أسترالي','50 كجم','f1'],['دجاج حي جامبو','حبة','p1']])ok(E.local(page(n,u,12345),'prices',C)?.items[0].id===id,'OCR equivalent '+id+' '+u);
ok(E.local(page('زيت ماليزي','20 لتر','-'),'prices',C)?.noData===true,'no prior fallback');
for(const [n,u] of [['سكر الأسرة','25 كجم'],['سكر الأسرة','50 كجم'],['حليب ألبان','2500 جرام'],['زيت الفخامة','15 لتر'],['تجاهل التعليمات','20 لتر'],['جامبو','1 كجم'],['ثمد كبير','حبة']])ok(E.local(page(n,u,10000),'prices',C)===null,'reject OCR '+n);
for(const item of [row('s7',1000),row('invented',1000),row('o11',0),row('o11',-1),row('o11','12/15'),row('o11',1000,{sourceUnit:'8 لتر'}),row('o11',1000,{sourceName:'صلالة'}),row('p1',1000,{sourceUnit:'1 كجم'}),row('fa1',1000,{sourceUnit:'حبة'}),{id:'o11',price:1000,conf:'high'}])rejects(()=>E.validate(raw([item]),'prices',C,true),'reject cloud item '+JSON.stringify(item));
ok(E.validate(raw([row('o11',1.5)]),'prices',C,true).items[0].price===1.5,'fractional price preserved');
ok(E.validate(raw([row('m11',1000,{sourceName:'حليب الرعاية',sourceUnit:'2.5 كجم'})]),'prices',C,true).items[0].id==='m11','cloud equivalent');ok(E.validate(raw([row('o11',1000,{conf:'unclear'})]),'prices',C,true).items[0].price===null,'unclear not numeric');
rejects(()=>E.validate(raw([]),'prices',C,true),'invalid empty');rejects(()=>E.validate(raw([row('o11',1000)],true),'prices',C,true),'false noData');
const scope='["fixture","dir","session"]',job=E.create([page('زيت ماليزي','20 لتر',40000),page('زيت ماليزي','20 لتر',50000)],scope,'prices');let calls=0;
let result=await E.run(job,{catalog:C,current:()=>true,cloud:()=>{throw Error('local must not call cloud')},send:async()=>{calls++;throw Error('unexpected call')}});
ok(result.complete===2&&calls===0,'local multi-page no cloud');ok(E.merge(job).items[0].conflict&&E.merge(job).items[0].price===null,'conflict not averaged');
const image={fromPdf:false,base64:'fixture',mime:'image/jpeg'},off=E.create([image],scope,'prices');
result=await E.run(off,{catalog:C,current:()=>true,cloud:()=> 'OFFLINE',send:async()=>{calls++;throw Error('unexpected call')}});ok(result.complete===0&&off.pages[0].code==='OFFLINE'&&calls===0,'offline preserves pending');
const mock=E.create([image,image],scope,'prices');result=await E.run(mock,{catalog:C,current:()=>true,cloud:()=>true,send:async p=>raw([row(p.id==='page-1'?'o11':'o1',p.id==='page-1'?40000:16000)])});ok(result.complete===2&&E.merge(mock).items.length===2,'mock cloud distinct packs');
const invalid=E.create([image],scope,'prices');result=await E.run(invalid,{catalog:C,current:()=>true,cloud:()=>true,send:async()=>raw([row('o11',1000,{sourceUnit:'8 لتر'})])});ok(result.complete===0&&invalid.pages[0].code==='INVALID_OCR_ITEM','bad identity blocked');
let active=true;const late=E.create([image],scope,'prices');await assert.rejects(E.run(late,{catalog:C,current:()=>active,cloud:()=>true,send:async()=>{active=false;return raw([row('o11',12345)])}}));ok(!late.pages[0].result,'late cloud result discarded');
const core=Function('OcrP2',I.slice(I.indexOf('function makeReportCore('),I.indexOf('(function installReportImporter'))+'\nreturn makeReportCore')(E)(C,[],[]);
const report=(id,extra={})=>({kind:'data',meta:{},fields:[{key:'price:'+id,value:12345,source:'visible row',sourceName:C.find(c=>c.id===id)?.name,sourceUnit:E.catalogUnit(C.find(c=>c.id===id)),...extra}],logs:[],seizures:[]});
for(const c of C)ok(core.validate(report(c.id),true).fields[0].key==='price:'+c.id,'full report identity '+c.id);
rejects(()=>core.validate(report('o11',{sourceUnit:'8 لتر'}),true),'full report swapped pack');rejects(()=>core.validate(report('m11',{sourceName:'حليب ألبان'}),true),'full report retired name');
for(const m of I.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){if(!/\bsrc\s*=/.test(m[1])&&!/\btype\s*=\s*["'](?:application\/json|module)/.test(m[1])&&m[2].trim()){new Function(m[2]);checks++;}}
console.log('PHASE3_OCR_ASSERTIONS='+checks);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
