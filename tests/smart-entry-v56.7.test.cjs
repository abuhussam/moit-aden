'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const step=Function(html.slice(html.indexOf('function moit567StepPrice('),html.indexOf('function renderCommodityTable('))+';return moit567StepPrice;')();
let n=0;
function eq(a,b,m){assert.equal(a,b,m);n++;}
for(const [v,d,expected] of [[999,1,1049],[1000,1,1100],[4999,1,5099],[5000,1,5250],[19999,1,20249],[20000,1,20500],[49999,1,50499],[50000,1,51000],[1000,-1,900],[25,-1,null],[null,1,null],[0,1,null],[-1,1,null],[NaN,1,null],[Infinity,1,null],[Number.MAX_SAFE_INTEGER,1,null],[1000,0,null],[1000,NaN,null]]){
 eq(step(v,d),expected,'step '+v+'/'+d);
}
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
const prior=Function(html.slice(html.indexOf('function moit567PriorPrices('),html.indexOf('function renderCommodityTable('))+';return moit567PriorPrices;')();
const dir='المعلا',date='2026-12-10',mapPrices=x=>x;
const row=(visitDate,prices,source='local',revision=0)=>({directorate:dir,visitDate,prices,source,revision,reportId:source==='cloud'?'report-'+revision:''});
const records=[row('2026-12-08',{oil1:1200,oil2:0}),row('2026-12-06',{oil2:2200}),row('2026-12-10',{oil3:3000}),{...row('2026-12-09',{oil3:3300}),directorate:'صيرة (كريتر)'},row('2026-12-05',{oil1:1000},'cloud',1),row('2026-12-07',{oil1:1100},'cloud',2),row('2026-12-09',{oil3:4400},'cloud',0)];
const result=prior(records,dir,date,ids,mapPrices,parser);
eq(result.oil1.value,1100,'authenticated history prioritized');eq(result.oil1.date,'2026-12-07','per-item date');eq(result.oil1.source,'cloud','receipt provenance');
eq(result.oil2.value,2200,'older observed price retained when recent missing');eq(result.oil2.date,'2026-12-06','independent date');eq(result.oil3,undefined,'exclude wrong district/current date/unverified cloud');
eq(prior([row('2026-12-08',{oil1:10}),row('2026-12-08',{oil1:20})],dir,date,ids,mapPrices,parser).oil1,undefined,'ambiguous same-date evidence excluded');
const block=html.slice(html.indexOf('function loadBaselinePrices('),html.indexOf('function saveCurrentPricesAsBaseline('));
let calls=0;const priorLabel={textContent:''},check={checked:false},choice={hidden:true,querySelector:()=>check},panel={hidden:true,textContent:''},actions={hidden:true};
const input={value:'42',dataset:{priceId:'oil1'},closest:()=>({querySelector:sel=>sel==='.moit567-prior'?priorLabel:choice})};
const doc={getElementById:id=>id==='directorateSelect'?{value:dir}:id==='visitDateInput'?{value:date}:id==='moit567PriorActions'?actions:panel,querySelectorAll:()=>[input]};
const load=Function('document','localStorage','window','MoitAnalytics','parseNumStrict','moit567PriorPrices','let smartPrior=null;'+block+';return loadBaselinePrices;')(doc,{getItem(){calls++;return JSON.stringify([row('2026-12-08',{oil1:500})]);}},{},{catalogPriceMap:mapPrices},parser,prior);
load(false);eq(calls,0,'no automatic reference read');eq(input.value,'42','no prefill');
load(true);eq(calls>0,true,'manual reference');eq(input.value,'42','no override');eq(panel.hidden,false,'reference visible');eq(priorLabel.textContent,'محلي غير مؤكد · 2026-12-08 · 500','reference separate');eq(check.checked,false,'no automatic confirmation');
const recall=Function(html.slice(html.indexOf('function moit567PriorPrices('),html.indexOf('function renderCommodityTable('))+';return moit567RecallPlan;')();
const cloud=(d,revision,prices,id='R-'+d)=>({directorate:dir,visitDate:d,reportId:id,revision,prices});
const run=(rows,target=date)=>recall(rows,dir,target,ids,mapPrices,parser,'2026-12-11');
const a=cloud('2026-12-03',1,{oil1:100,oil2:200,oil3:300}),b=cloud('2026-12-10',2,{oil1:110,oil2:0});
for(const target of ['2026-12-04','2026-12-10','2026-12-11']){
 const rr=run([a,b],target);eq(rr.date,'2026-12-10','LPF01-03 same daily snapshot');eq(rr.count,1);eq(rr.prior.oil1.value,110);eq(rr.prior.oil2,undefined);eq(rr.prior.oil3,undefined);
}
for(const d of ['10/12/2026','2026/12/10','١٠/١٢/٢٠٢٦',(Date.UTC(2026,11,10)/86400000)+25569]){
 eq(run([a,{...b,visitDate:d}]).date,'2026-12-10','LPF04 date normalization');
}
for(const d of ['2026-02-31','12/31/2026','2026-12-12']){assert.throws(()=>run([a,{...b,visitDate:d}]),/HISTORY_DATE/);n++;}
for(const row of [{...b,reportId:''},{...b,revision:0}]){assert.throws(()=>run([a,row]),/HISTORY_IDENTITY/);n++;}
eq(run([a,cloud('2026-12-10',1,{oil1:999,oil2:999}),b]).prior.oil2,undefined,'LPF08/35 no superseded fallback');
assert.throws(()=>run([b,{...b,prices:{oil1:111}}]),/HISTORY_CONFLICT/);n++;
eq(run([a,b,cloud('2026-12-11',1,{})]).date,'2026-12-10','LPF31 skip gas-only day');
eq(run([a,b,{...b,revision:3,state:'DELETED'}]).date,'2026-12-03','LPF10 no resurrection of deleted day');
eq(run([a,cloud('2026-12-10',2,JSON.stringify({oil1:99}))]).prior.oil1.value,99,'serialized cloud prices');
eq(run([a,cloud('2026-12-10',2,{oil1:99,oil2:-1,oil3:'1,2'})]).invalid.length,2,'LPF12 invalid not zero-filled');
assert.throws(()=>run([{...b,directorate:'صيرة'}]),/HISTORY_SCOPE/);n++;
const core=html.slice(html.indexOf('function moit567RecallDate('),html.indexOf('// END V567_LAST_PRICE_RECALL'));
const today=Function(core+';return moit567RecallToday;')(),cover=Function(core+';return moit567RecallCoverage;')();
eq(today(new Date('2026-12-10T21:01:00Z')),'2026-12-11','LPF06 Aden midnight');
const envelope={status:'success',schemaVersion:'v53-integrity',reports:[a,b],syncMeta:{days:'60',truncated:false}};
eq(cover(envelope,'60'),true);eq(cover({...envelope,syncMeta:{days:'60',truncated:true}},'60'),false);eq(cover({...envelope,syncMeta:{days:'all'}},'all'),false);eq(cover(envelope,'all'),false);
eq(new Set(Object.values(run([a,b]).prior).map(x=>x.date)).size,1,'LPF33 single provenance date');
console.log('PASS '+n+' v56.7 deterministic checks');
