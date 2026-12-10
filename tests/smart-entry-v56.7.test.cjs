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
console.log('PASS '+n+' v56.7 deterministic checks');
