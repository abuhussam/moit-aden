'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),MoitAnalytics=require('../analytics-v54.js'),MoitHybrid=require('../hybrid-v54.js');
const I=fs.readFileSync('index.html','utf8'),O=fs.readFileSync('ops.html','utf8');
const names=['RICE_ITEMS','OIL_ITEMS','FLOUR_ITEMS','SUGAR_ITEMS','MILK_ITEMS','FISH1_ITEMS','FISH2_ITEMS','VEG_MEAT_ITEMS','POULTRY_ITEMS','FROZEN_POULTRY_ITEMS'];
const defs=names.map(n=>I.match(new RegExp('const '+n+'\\s*=\\s*\\[[\\s\\S]*?\\];'))[0]).join('\n');
const arr=Function(defs+'\nreturn ['+names.join(',')+'].flat()')();
const groups=Function(O.match(/const COMMODITY_GROUPS = \[[\s\S]*?\n    \];/)[0]+'\nreturn COMMODITY_GROUPS')(),ops=groups.flatMap(g=>g.items.map(x=>({...x,groupKey:g.key,groupLabel:g.label})));
let checks=0;const ok=(x,m)=>{assert.ok(x,m);checks++};
const normal=x=>[x.id,x.name.replace(/^دجاج حي /,''),!x.unit||x.unit==='1 كجم'||x.unit==='حبة'?'':x.unit].join('|');
ok(arr.length===89&&ops.length===89&&new Set(arr.map(x=>x.id)).size===89,'89 distinct active IDs');
assert.deepEqual(arr.map(normal).sort(),ops.map(normal).sort());checks++;
// Each brand keeps its existing position; packages are descending within that brand.
for(const group of [arr,ops]){
 for(const ids of [["o11","o1","o2","o12","o3","o4","o13","o5","o6","o7","o8","o14","o9","o10"],["pf6","pf5","pf4","pf3","pf2","pf1"]]){
  assert.deepEqual(group.filter(x=>ids.includes(x.id)).map(x=>x.id),ids);checks++;
 }
 const brands=new Map();for(const x of group){const m=/^(\d+(?:\.\d+)?) (لتر|كجم|جرام)$/.exec(x.unit||'');if(!m)continue;const key=x.name+'|'+m[2],v=Number(m[1]);if(brands.has(key))ok(brands.get(key)>=v,'descending '+key);brands.set(key,v);}
}
for(const [key,count] of [['flour',15],['rice',12],['sugar',11],['oil',14]])ok(I.includes('id="'+key+'CatalogCount">'+count+' صنفاً</span>'),'initial badge '+key);

const expected={r11:['الربان','40 كجم'],r12:['الربان','20 كجم'],o11:['ماليزي','20 لتر'],o12:['صلالة','20 لتر'],o13:['الجزيرة','20 لتر'],o14:['الفخامة','1.5 لتر'],f13:['دقيق مصري','50 كجم'],f14:['دقيق مصري','25 كجم'],f15:['دقيق مصري','10 كجم'],s13:['الأسرة','5 كجم'],m11:['الرعاية','2500 جرام'],m12:['الرعاية','1800 جرام'],f4:['بر السنابل مطحون','50 كجم'],f5:['بر السنابل مطحون','25 كجم'],f6:['بر السنابل مطحون','10 كجم']};
for(const [id,[name,unit]] of Object.entries(expected)){ok(arr.some(x=>x.id===id&&x.name===name&&x.unit===unit),id+' exact identity');ok(MoitAnalytics.catalogPriceReset(id),id+' initial reset');}
ok(!arr.some(x=>['s7','s8'].includes(x.id))&&arr.some(x=>x.id==='s9'&&x.unit==='10 كجم'),'retired sugar not reused');
const old={f4:999,m11:888,m12:777,s7:50000,s8:25000,s9:900,f2:200,o1:300};const original=JSON.stringify(old),current={priceCatalogRevision:'v54.9'};
assert.deepEqual(MoitAnalytics.catalogPriceMap(old,{}),{s9:900,f2:200,o1:300});checks++;
assert.deepEqual(MoitAnalytics.catalogPriceMap(old,current),{f4:999,m11:888,m12:777,s9:900,f2:200,o1:300});checks++;
ok(JSON.stringify(old)===original,'no stored source mutation');
const reports=[{directorate:'A',visitDate:'2026-12-02',prices:{o11:1000}},{directorate:'B',visitDate:'2026-12-02',prices:{o11:1500}},{directorate:'C',visitDate:'2026-12-02',prices:{o11:0}}];
const stats=MoitAnalytics.stats(reports,arr.find(x=>x.id==='o11'));ok(stats.avg===1250&&stats.count===2&&stats.spreadPct===50,'zero omitted, accurate stats');
ok(Math.abs(MoitAnalytics.coverage(reports,arr,['A','B','C'],()=>false).itemPct-100/89)<1e-10,'coverage exact denominator');
assert.deepEqual(MoitAnalytics.BASKET.items.map(x=>x.id),['f2','r1','s1','o1','m1','p1']);checks++;
const pstart=I.indexOf('    function parseDigitalPricePdfLocally('),pend=I.indexOf('    function parseDigitalGasPdfLocally(',pstart);
const parse=Function(I.slice(pstart,pend)+'\nreturn parseDigitalPricePdfLocally')();
const rows=['أرز الربان 40 كجم | 45000','أرز الربان 20 كجم | 25000','زيت ماليزي 20 لتر | 40000','زيت صلالة 20 لتر | 41000','زيت الجزيرة 20 لتر | 42000','زيت الفخامة ١٫٥ لتر | 3100','سكر الأسرة 5 كجم | 5500','سكر الأسرة 50 كجم | 52000','سكر الأسرة 25 كجم | 28000','سكر الأسرة 10 كجم | 10000','دقيق مصري 50 كجم | 32000','دقيق مصري 25 كجم | 16000','دقيق مصري 10 كجم | 6500','حليب الرعاية 2500 جرام | 19000','حليب الرعاية 1800 جرام | 14000','حليب ألبان 2500 جرام | 25000'];
const got=Object.fromEntries(parse(rows.join('\n')).items.map(x=>[x.id,x.price]));
for(const [id,v] of Object.entries({r11:45000,r12:25000,o11:40000,o12:41000,o13:42000,o14:3100,s13:5500,s9:10000,f13:32000,f14:16000,f15:6500,m11:19000,m12:14000}))ok(got[id]===v,'legacy local OCR '+id);
ok(!('s7'in got)&&!('s8'in got)&&!('o7'in got),'no pack alias');
const a=I.indexOf('    const OcrP2 = (() => {'),b=I.indexOf('    function promptPage542',a);
const nstart=I.indexOf('    function parseNumStrict('),nend=I.indexOf('    function parseNum(val)',nstart);
const engine=Function('MoitAdaptive55','moitUUID','moitOcrError542',I.slice(nstart,nend)+'\n'+I.slice(a,b)+'\nreturn OcrP2')({},()=>'',()=>Error('fixture'));
const cat=arr.map(x=>({...x,cat:''})),header=[{x:300,s:'الصنف'},{x:200,s:'العبوة'},{x:100,s:'السعر الحالي'}];
const page=(name,u,price)=>({fromPdf:true,hasRaster:false,rotated:false,textRows:[header,[{x:300,s:name},{x:200,s:u},{x:100,s:String(price)}]]});
for(const [id,[name,u]] of Object.entries(expected)){const r=engine.local(page(name,u,12345),'prices',cat);ok(r?.items.length===1&&r.items[0].id===id,'structured OCR '+id);}
ok(engine.local(page('حليب ألبان','2500 جرام',10000),'prices',cat)===null,'old brand not matched');
ok(engine.local(page('سكر الأسرة','50 كجم',50000),'prices',cat)===null,'retired sugar not matched');
ok(engine.local(page('زيت الفخامة','لتر ونصف',3400),'prices',cat)?.items[0].id==='o14','liquid aliases');
const env={catalog:ops,dirs:['المعلا','البريقة'],clock:{today:'2026-12-02',yesterday:'2026-12-01'},scope:{dirs:['المعلا','البريقة'],from:'',to:''},scopeKey:'fixture',meta:{}};
for(const [question,id] of [['كم سعر زيت ماليزي 20 لتر اليوم','o11'],['كم سعر زيت صلالة 20L اليوم','o12'],['كم سعر زيت الفخامة لتر ونصف اليوم','o14'],['كم سعر زيت الفخامة ١٫٥ لتر اليوم','o14'],['كم سعر أرز الربان 40 كيلو اليوم','r11'],['كم سعر دقيق مصري 25 كيلو اليوم','f14'],['كم سعر سكر الأسرة 5 كيلو اليوم','s13'],['كم سعر حليب الرعاية 1800 جرام اليوم','m12'],['كم سعر بر السنابل مطحون 10 كيلو اليوم','f6']]){
 const p=MoitHybrid.localPlan(question,env);const ids=[...new Set(p.intents.flatMap(x=>x.itemIds||[]))];ok(ids.length===1&&ids[0]===id,'local analyst '+id+' '+JSON.stringify(ids));
}
for(const s of [I,O])for(const m of s.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){if(!/\bsrc\s*=/.test(m[1])&&!/\btype\s*=\s*["'](?:application\/json|module)/.test(m[1])&&m[2].trim())new Function(m[2]);}

// Phase 1: full synthetic matrix, exact ID-level prices, null states, exclusions and dates.
const dirs=['المعلا','البريقة','صيرة (كريتر)'],dt='2026-12-02',prev='2026-12-01';
const pa=Object.fromEntries(ops.map((x,n)=>[x.id,10000+n*100])),pb=Object.fromEntries(ops.map((x,n)=>[x.id,20000+n*100]));
const mk=(directorate,prices,visitDate=dt)=>({directorate,visitDate,prices,reportId:directorate+visitDate});
const full=[mk(dirs[0],pa),mk(dirs[1],pb),mk(dirs[2],{o11:0})];
const snap=MoitAnalytics.snapshot({reports:full,catalog:ops,dirs});
ok(snap.prices.length===89&&snap.coverage.itemPct===100,'full catalog coverage');
for(const p of snap.prices){ok(p.count===2&&p.avg===(pa[p.id]+pb[p.id])/2&&p.min===pa[p.id]&&p.max===pb[p.id]&&p.spread===10000&&Math.abs(p.spreadPct-10000/pa[p.id]*100)<1e-9,'exact per-ID stats '+p.id);}
for(const n of [0,1,3]){const partial=MoitAnalytics.snapshot({reports:[mk(dirs[0],Object.fromEntries(Object.entries(pa).slice(0,n)))],catalog:ops,dirs});ok(partial.prices.length===89&&partial.prices.filter(p=>p.count>0).length===n&&Math.abs(partial.coverage.itemPct-n/89*100)<1e-10,'partial coverage '+n);ok(partial.prices.slice(n).every(p=>p.avg===null&&p.spread===null),'missing not zero '+n);}
for(const [v,state] of [[0,'legacyUnknown'],['','missing'],[-1,'invalid'],['bad','invalid']]){const r=mk(dirs[0],{o11:v});const p=MoitAnalytics.price(r,'o11');ok(p.state===state&&p.value===null,'state '+state);}
ok(MoitAnalytics.price(full[0],'o11',()=>true).state==='excluded','excluded state');
ok(MoitAnalytics.metric({...full[0],violTotal:0},'violTotal').value===0,'real non-price zero');
const unaligned=MoitAnalytics.stats([full[0],mk(dirs[1],pb,prev)],ops.find(p=>p.id==='o11'));ok(unaligned.spread===null&&unaligned.spreadPct===null,'unaligned dates not compared');
const ex=MoitAnalytics.snapshot({reports:full,catalog:ops,dirs,excluded:(d,t,id)=>d===dirs[0]&&id==='o11'}).prices.find(p=>p.id==='o11');ok(ex.avg===pb.o11&&ex.count===1&&ex.spread===null,'exclusion removes price from calculation');

// PDF paginator must independently enforce the exact active release catalog without OCR helper dependencies.
const pdfGuard=I.split('\n').find(x=>x.includes("throw Error('PDF_CATALOG_INCOMPLETE')"));
const validatePdfCatalog=Function('expectedCatalog','catalog',pdfGuard);
const pdfIds=arr.map(x=>'pdf-item-'+x.id);
validatePdfCatalog(pdfIds,pdfIds);checks++;
for(const [expected,actual] of [[pdfIds.slice(1),pdfIds.slice(1)],[pdfIds,pdfIds.slice(1)],[pdfIds,[...pdfIds.slice(1),pdfIds[1]]],[pdfIds,[...pdfIds.slice(1),'wrong']]]){
 let rejected=false;try{validatePdfCatalog(expected,actual);}catch(e){rejected=e.message==='PDF_CATALOG_INCOMPLETE';}ok(rejected,'independent PDF catalog guard rejects invalid rows');
}
console.log('CATALOG_CONTRACT_ASSERTIONS='+checks);
