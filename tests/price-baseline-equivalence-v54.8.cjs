'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const [oldFile,newFile]=process.argv.slice(2);
function extract(file){
 const s=fs.readFileSync(file,'utf8');
 const start=s.indexOf(s.includes('function moitCreatePriceBaselineReader()')?'    function moitCreatePriceBaselineReader()':'    function getRealBaselineForItem(id) {');
 const end=s.indexOf('    function refreshCloudBaselineCache()',start);
 assert(start>=0&&end>start);return s.slice(start,end);
}
function make(source,fixture){
 let reads=0,radars=0;
 const doc={getElementById:id=>({value:id==='directorateSelect'?fixture.dir:fixture.date})};
 const ls={getItem:k=>{reads++;return fixture.store[k]??null;}};
 const radar=()=>{radars++;return {map:fixture.radar};};
 const parseNum=v=>Number(String(v??'').replaceAll(',',''))||0;
 const fn=new Function('document','localStorage','getRadarBaselinePrices','parseNum','MoitAnalytics',source+"\nreturn {one:getRealBaselineForItem,scan:typeof moitCreatePriceBaselineReader==='function'?moitCreatePriceBaselineReader:null};")(doc,ls,radar,parseNum,require('../analytics-v54.js'));
 return {fn,counts:()=>({reads,radars})};
}
const old=extract(oldFile),next=extract(newFile);
const hist=[{state:{directorate:'OTHER',visitDate:'2026-11-30',prices:{b:999}}},{state:{directorate:'DIR',visitDate:'2026-12-01',prices:{b:999}}},{state:{directorate:'DIR',visitDate:'2026-11-30',prices:{b:'2,000',zero:0}}},{state:{directorate:'DIR',visitDate:'2026-11-29',prices:{b:10,c:30}}}];
let assertions=0,before=0,after=0;
for(const h of [JSON.stringify(hist),'malformed','null','{}',JSON.stringify([null,...hist])])for(const c of [JSON.stringify({b:8,c:40,zero:12,x:50}),'malformed','null']){
 const fixture={dir:'DIR',date:'2026-12-01',radar:{a:100,zero:0},store:{moit_aden_saved_reports_v1:h,moit_aden_cloud_baseline_v1:c}};
 const a=make(old,fixture),b=make(next,fixture),scan=b.fn.scan();
 for(const id of ['a','b','c','zero','x','missing',...Array.from({length:81},(_,i)=>'p'+i)]){assert.deepEqual(scan(id),a.fn.one(id));assertions++;}
 before+=a.counts().reads+a.counts().radars;after+=b.counts().reads+b.counts().radars;
 fixture.dir='OTHER';fixture.store.moit_aden_cloud_baseline_v1='{"x":700}';
 for(const id of ['x','b']){assert.deepEqual(b.fn.scan()(id),a.fn.one(id));assertions++;}
}
assert(after<before*.1,'source reads not reduced by 90%');console.log(JSON.stringify({assertions,before,after}));
