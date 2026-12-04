'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),XLSX=require('xlsx-js-style');
const html=fs.readFileSync('index.html','utf8'),out=path.resolve('v552-excel-acceptance');
fs.mkdirSync(out,{recursive:true});
const cut=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return html.slice(i+a.length,j);};
const window={};Function('window',cut('// BEGIN V552_SMART_EXCEL_CORE','// END V552_SMART_EXCEL_CORE'))(window);
const E=window.MoitSmartExcelPriceEngine;
const consts=['FLOUR','RICE','SUGAR','OIL','MILK','FISH1','FISH2','VEG_MEAT','POULTRY','FROZEN_POULTRY'].map(k=>{const m=html.match(new RegExp('const '+k+'_ITEMS = \\[[\\s\\S]*?\\n    \\];'));assert.ok(m,k);return m[0];}).join('\n');
const catFn='function getAllCommoditiesCatalog() {'+cut('function getAllCommoditiesCatalog() {','function getRadarBaselinePrices()');
const catalog=Function(consts+'\n'+catFn+'\nreturn getAllCommoditiesCatalog()')();
const parse=Function('function parseNumStrict(val, opts = {}) {'+cut('function parseNumStrict(val, opts = {}) {','function parseNum(val) {')+'\nreturn parseNumStrict')();
const dirs=['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'];
const scope={dir:dirs[0],date:'2026-12-04',revision:'v54.9'};
const sheet=w=>w.Sheets['أسعار السلع'],meta=w=>w.Sheets['_MOIT_META'];
const fresh=(s=scope,c=catalog)=>E.generate(XLSX,c,s);
const plan=(w,s=scope,prev={},c=catalog)=>E.readPlan(XLSX,w,c,s,parse,prev);
const cell=(r,c)=>XLSX.utils.encode_cell({r,c});
const write=w=>XLSX.write(w,{type:'buffer',bookType:'xlsx',compression:true});
const bytes=b=>Uint8Array.from(b).buffer;
async function reopen(w){const b=write(w);await E.zipGuard(bytes(b));return {wb:XLSX.read(b,{type:'buffer',cellFormula:true,cellDates:true,cellHTML:false,bookVBA:true}),b};}
const fill=(w,n=89)=>{for(let i=0;i<n;i++)sheet(w)['D'+(i+4)]={t:'n',v:10000+i*101+0.25};return w;};
let assertions=0;
const ok=(condition,label)=>{assert.ok(condition,label);assertions++;};
const same=(a,b,label)=>{assert.deepEqual(a,b,label);assertions++;};
const reject=(fn,err)=>{assert.throws(fn,new RegExp(err));assertions++;};
(async()=>{
 same(catalog.length,89,'actual current catalog');same(new Set(catalog.map(x=>x.id)).size,89,'unique IDs');
 same(catalog.filter(x=>x.name==='ماليزي').map(x=>x.unit),['20 لتر','8 لتر','4 لتر'],'oil order');
 const empty=await reopen(fresh());fs.writeFileSync(path.join(out,'template-empty.xlsx'),empty.b);
 const emptySheet=sheet(empty.wb);
 for(let i=0;i<89;i++){const p=catalog[i],n=i+4;same(emptySheet['E'+n].v,p.id,'ID '+n);same(emptySheet['B'+n].v,p.name,'name '+n);same(emptySheet['C'+n].v,p.unit,'unit '+n);ok(emptySheet['D'+n]?.v==null||emptySheet['D'+n].v==='','blank price '+n);}
 same(plan(empty.wb,scope,{[catalog[0].id]:'9876'}).changes.length,0,'empty preserves all');
 for(const dir of dirs){
   const s={...scope,dir},x=await reopen(fill(fresh(s)));const p=plan(x.wb,s);
   same(p.total,89,dir+' count');same(p.changes.length,89,dir+' import count');
   same(p.changes.map(x=>[x.id,x.value]),catalog.map((x,i)=>[x.id,10000+i*101+0.25]),dir+' full round trip');
   const sameValues=Object.fromEntries(p.changes.map(x=>[x.id,x.text]));same(plan(x.wb,s,sameValues).changes.length,0,dir+' repeated file');
   if(dir===dirs[0])fs.writeFileSync(path.join(out,'template-filled.xlsx'),x.b);
 }
 const sparse=fill(fresh(),80),p=plan((await reopen(sparse)).wb,scope,{[catalog[88].id]:'777'});same(p.changes.length,80);same(p.empty,9);
 const sorted=fill(fresh()),ws=sheet(sorted);
 for(let i=0;i<44;i++)for(let c=0;c<5;c++){const a=cell(i+3,c),b=cell(91-i,c),x=ws[a];ws[a]=ws[b];ws[b]=x;}
 const ps=plan((await reopen(sorted)).wb);same(Object.fromEntries(ps.changes.map(x=>[x.id,x.value])),Object.fromEntries(catalog.map((x,i)=>[x.id,10000+i*101+0.25])),'sort whole rows');
 const missing=fill(fresh());for(let c=0;c<5;c++)delete sheet(missing)[cell(5,c)];
 const pm=plan((await reopen(missing)).wb);same(pm.changes.length,88);same(pm.missing,1);ok(!pm.changes.some(x=>x.id===catalog[2].id),'deleted row cannot shift prices');
 let w=fresh();sheet(w).E4={t:'s',v:'forged-id'};reject(()=>plan(w),'PRODUCT_ID_INVALID');
 w=fresh();for(const c of ['B','C','E'])sheet(w)[c+'5']={...sheet(w)[c+'4']};reject(()=>plan(w),'PRODUCT_ID_INVALID');
 w=fresh();sheet(w).C4={t:'s',v:'999 كجم'};reject(()=>plan(w),'PRODUCT_IDENTITY_MISMATCH');
 w=fresh();meta(w).B2={t:'s',v:dirs[1]};reject(()=>plan(w),'DIRECTORATE_MISMATCH');
 w=fresh();meta(w).B3={t:'s',v:'2026-12-03'};reject(()=>plan(w),'DATE_MISMATCH');
 w=fresh();meta(w).B4={t:'s',v:'old'};reject(()=>plan(w),'CATALOG_VERSION');
 w=fresh();sheet(w).B2={t:'s',v:'2026-12-03'};reject(()=>plan(w),'VISIBLE_SCOPE_MISMATCH');
 w=fresh();for(const [i,v] of ['١٥٠٠٠','۱۵۰۰۰','15,000','12.25','0.0000001','0','-1','12abc','1.234567890123456789','1,23','0.0000000000000001'].entries())sheet(w)['D'+(i+4)]={t:'s',v};
 const nums=plan((await reopen(w)).wb);same(nums.changes.map(x=>x.text),['15000','15000','15000','12.25','0.0000001']);same(nums.zero,1);same(nums.issues.length,5);
 w=fresh();sheet(w).D4={t:'n',v:12345};const conflict=plan(w,scope,{[catalog[0].id]:'100'});same(conflict.conflicts.length,1);
 w=fresh();sheet(w).D4={t:'n',f:'1+1',v:2};reject(()=>plan(w),'UNSAFE_CELL');
 await assert.rejects(E.zipGuard(bytes(write(w))),/UNSAFE_WORKBOOK_CONTENT/);assertions++;
 await assert.rejects(E.zipGuard(new Uint8Array([1,2,3]).buffer),/FILE_SIZE/);assertions++;
 await assert.rejects(E.zipGuard(new Uint8Array(3*1024*1024).buffer),/FILE_SIZE/);assertions++;
 const extended=[...catalog,{id:'test-extra',name:'اختبار',unit:'1 كجم'}];
 same(plan((await reopen(fresh(scope,extended))).wb,scope,{},extended).total,90,'dynamic add');
 const reduced=catalog.slice(1);same(plan((await reopen(fresh(scope,reduced))).wb,scope,{},reduced).total,88,'dynamic remove');
 fs.writeFileSync(path.join(out,'core-results.json'),JSON.stringify({status:'PASS',assertions,directorates:dirs.length,catalog:catalog.length,providerCalls:0,scope:'Real XLSX serialization and pure import plan, no browser/form persistence assertion'},null,2));
 console.log('V552_XLSX_CORE_PASS assertions='+assertions+' directorates='+dirs.length);
})().catch(e=>{console.error(e);process.exitCode=1;});
