'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),A=require('../analytics-v54.js');
const O=fs.readFileSync('ops.html','utf8');const C=Function(O.match(/const COMMODITY_GROUPS = \[[\s\S]*?\n    \];/)[0]+'\nreturn COMMODITY_GROUPS.flatMap(g=>g.items.map(x=>({...x,groupKey:g.key,groupLabel:g.label})))')();
const cut=(a,b)=>O.slice(O.indexOf(a),O.indexOf(b,O.indexOf(a)+a.length));let checks=0;const ok=(x,l)=>{assert.ok(x,l);checks++;};
const fmt=(v,d=0)=>v==null?'—':v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const H=Function('fmtNum','escHtml',cut('    function v549PriceText(','    function buildAggDocBody(')+'\nreturn {v549CatalogSheet,v549CatalogHtml,v549PriceText}')(fmt,s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;'));
const dirs=['المعلا','البريقة'],date='2026-12-02';
for(const mode of ['empty','sparse','full']){
 const p1=mode==='full'?Object.fromEntries(C.map((p,n)=>[p.id,10000+n*100])):mode==='sparse'?{o11:40000,o14:0}:{};
 const p2=mode==='full'?Object.fromEntries(C.map((p,n)=>[p.id,20000+n*100])):mode==='sparse'?{o11:50000,o14:3500}:{};
 const S=A.snapshot({catalog:C,dirs,reports:[{directorate:dirs[0],visitDate:date,prices:p1},{directorate:dirs[1],visitDate:date,prices:p2}]});
 const sheet=H.v549CatalogSheet(S,'test'),html=H.v549CatalogHtml(S);ok(sheet.aoa.length===90&&sheet.aoa.every(r=>r.length===14),mode+' dimensions');
 for(const [n,p] of S.prices.entries()){const r=sheet.aoa[n+1];ok(r[13]===p.id&&r[2]===p.name&&r[3]===p.unit&&r[9]===p.avg&&r[11]===p.spreadPct&&r[12]===(p.count?'مرصود':'غير مرصود'),mode+' '+p.id);ok(html.includes('class="v549-item-'+p.id+'"'),mode+' HTML '+p.id);}
 ok((html.match(/class="v549-item-/g)||[]).length===89,mode+' HTML count');
}
const plan=Function(cut('    function v549PdfSlices(','    async function downloadCurrentPdf(')+'\nreturn v549PdfSlices')();
for(const h of [36,36.5,27.25])for(const total of [400,5000,18000]){
 const rows=Array.from({length:Math.floor(total/h)},(_,n)=>({getBoundingClientRect:()=>({top:n*h,bottom:(n+1)*h})}));
 const host={getBoundingClientRect:()=>({top:0}),scrollHeight:total,querySelectorAll:q=>q==='table.rep'?[]:rows};const slices=plan(host,1000);
 ok(slices[0].start===0&&slices.at(-1).end===total,'coverage '+h+' '+total);
 ok(slices.every((x,n)=>x.end-x.start<=1000&&(n===0||x.start===slices[n-1].end)),'contiguous bounded pages');
 ok(slices.every(x=>rows.every(r=>{const z=r.getBoundingClientRect();return !(Math.round(z.top)<x.end&&Math.round(z.bottom)>x.end);})), 'shared row boundaries');
}
assert.throws(()=>plan({getBoundingClientRect:()=>({top:0}),scrollHeight:2000,querySelectorAll:q=>q==='table.rep'?[]:[{getBoundingClientRect:()=>({top:0,bottom:1500})}]},1000),/PDF_ROW_EXCEEDS_PAGE/);checks++;
// Exact production pagination function: the final short page is rebalanced
// only for gas reports, keeping all measured rows and repeated headings.
for(const gas of [false,true]){
 const total=2150,rows=Array.from({length:43},(_,n)=>({getBoundingClientRect:()=>({top:n*50,bottom:(n+1)*50})}));
 const host={getBoundingClientRect:()=>({top:0}),scrollHeight:total,querySelectorAll:q=>q==='table.rep'?[]:rows,querySelector:q=>q==='.v24-gas-report'&&gas?{}:null};
 const slices=plan(host,1000);
 ok(slices.length===3&&slices[0].start===0&&slices.at(-1).end===total,'gas tail full coverage '+gas);
 ok(slices.every((x,n)=>x.end-x.start<=1000&&(n===0||x.start===slices[n-1].end)&&x.start%50===0&&x.end%50===0),'gas tail row-safe geometry '+gas);
 ok(gas?slices.at(-1).end-slices.at(-1).start>=300:slices.at(-1).end-slices.at(-1).start===150,'gas-only tail balancing '+gas);
}
ok(H.v549PriceText(null)==='غير مرصود'&&H.v549PriceText(45000)==='45,000'&&H.v549PriceText(1.25)==='1.25','semantic price display');console.log('PHASE2_CONTRACT_ASSERTIONS='+checks);
