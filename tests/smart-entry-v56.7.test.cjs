'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const step=Function(html.slice(html.indexOf('function moit567StepPrice('),html.indexOf('function renderCommodityTable('))+';return moit567StepPrice;')();
let n=0;
function eq(a,b,m){assert.equal(a,b,m);n++;}
for(const [v,d,expected] of [[999,1,1049],[1000,1,1100],[4999,1,5099],[5000,1,5250],[19999,1,20249],[20000,1,20500],[49999,1,50499],[50000,1,51000],[1000,-1,900],[25,-1,null],[null,1,null],[0,1,null],[-1,1,null],[NaN,1,null],[Infinity,1,null],[Number.MAX_SAFE_INTEGER,1,null],[1000,0,null],[1000,NaN,null]]){
 eq(step(v,d),expected,'step '+v+'/'+d);
}
const block=html.slice(html.indexOf('function loadBaselinePrices('),html.indexOf('function saveCurrentPricesAsBaseline('));
let calls=0;const priorLabel={textContent:''},panel={hidden:true,textContent:''},input={value:'42',dataset:{priceId:'f1'},closest:()=>({querySelector:()=>priorLabel})};
const doc={getElementById:()=>panel,querySelectorAll:()=>[input]};
const load=Function('document','getRadarBaselinePrices',block+';return loadBaselinePrices;')(doc,()=>{calls++;return {map:{f1:500},label:'2026-12-01'};});
load(false);eq(calls,0,'no automatic reference read');eq(input.value,'42','no prefill');
load(true);eq(calls,1,'manual reference');eq(input.value,'42','no override');eq(panel.hidden,false,'reference visible');eq(priorLabel.textContent,'السابق (محلي): 500','reference separate');eq(panel.textContent.includes('غير مؤكد الاعتماد'),true,'local evidence labeled');
const p=html.slice(html.indexOf('function parseNumStrict('),html.indexOf('function parseNum(val)'));
const parser=Function(p+';return parseNumStrict;')();
for(const [raw,value] of [['١٢٬٣٤٥',12345],['۱۲۳۴۵',12345],['12,345',12345],['',null],['0',0],['1.25',1.25]])eq(parser(raw,{nonNegative:true}).value,value,'parser '+raw);
for(const raw of ['-1','1,2','1e3','50/100','Infinity'])eq(parser(raw,{nonNegative:true}).ok,false,'reject '+raw);
const clip=Function(html.slice(html.indexOf('function moit567ClipboardPlan('),html.indexOf('function renderCommodityTable('))+';return moit567ClipboardPlan;')();
const catalog=[{id:'oil1',name:'زيت',unit:'1.5 لتر'},{id:'oil2',name:'زيت',unit:'5 لتر'},{id:'oil3',name:'زيت',unit:'20 لتر'}],ids=catalog.map(x=>x.id);
const plan=(text,start='oil1')=>clip(text,ids,start,catalog,parser);
const json=x=>JSON.stringify(x);
eq(json(plan('١٠٠٠\n\n3000')),json([{id:'oil1',value:1000},{id:'oil3',value:3000}]),'blank column preserves row identity');
eq(json(plan('زيت\t١٫٥ لتر\t1000\nزيت\t5 لتر\t2000')),json([{id:'oil1',value:1000},{id:'oil2',value:2000}]),'exact names and units');
eq(json(plan('oil3\t3000\noil1\t1000')),json([{id:'oil3',value:3000},{id:'oil1',value:1000}]),'explicit identifiers preserve identity');
eq(json(plan('1000\n2000\n','oil2')),json([{id:'oil2',value:1000},{id:'oil3',value:2000}]),'trailing Excel newline');
for(const [raw,start] of [['1000\n2000','oil3'],['oil1\t1000\noil1\t2000'],['زيت\t15 لتر\t2000'],['=1+1\n100'],['0\n100'],['-10\n100'],['oil1\t100\t200\t300'],['unknown\t100']]){
 let rejected=false;try{plan(raw,start);}catch(_){rejected=true;}eq(rejected,true,'reject ambiguous/unsafe '+raw);
}
console.log('PASS '+n+' v56.7 deterministic checks');
