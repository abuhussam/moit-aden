'use strict';
const assert=require('node:assert/strict');
// Installed only in the candidate test. Inspect true rowSpan on the actual
// raster host; do not infer a successful PDF from preview markup.
async function install(page,expected){
 await page.evaluate(expected=>{
  const native=window.html2canvas;window.__v33PriceRasterAudit=null;
  window.html2canvas=async function(host,options){
   const table=host.querySelector?.('table.pr-print');
   if(table?.querySelector('.v33-price-category')){
    const rows=Array.from(table.tBodies[0].rows),counts={},ids=[],segments=[];
    const top=host.getBoundingClientRect().top;
    for(const row of rows){
     const cell=row.querySelector('.v33-price-category');
     if(!cell)continue;
     const span=cell.rowSpan;if(span<1)throw Error('BAD_REAL_ROWSPAN');
     const first=rows.indexOf(row),covered=rows.slice(first,first+span);
     if(covered.length!==span||covered.slice(1).some(r=>r.querySelector('.v33-price-category')))throw Error('SPAN_NOT_REAL');
     const r=cell.getBoundingClientRect(),last=covered.at(-1).getBoundingClientRect();
     if(Math.abs(r.bottom-last.bottom)>1.5||getComputedStyle(cell).direction!=='rtl'||getComputedStyle(cell).textAlign!=='center')throw Error('SPAN_GEOMETRY');
     const label=cell.textContent.trim();counts[label]=(counts[label]||0)+span;
     ids.push(cell.title);
     segments.push({label,span,start:Math.round(r.top-top),end:Math.round(r.bottom-top)});
    }
    if(rows.length!==expected||Object.values(counts).reduce((a,b)=>a+b,0)!==expected||!segments.some(s=>s.span>1))throw Error('SPAN_COVERAGE');
    const bodySlice=segments.some(s=>s.start>=options.y-1&&s.end<=options.y+options.height+1);
    if(bodySlice&&segments.some(s=>s.start<options.y+options.height-1&&s.end>options.y+1&&!(s.start>=options.y-1&&s.end<=options.y+options.height+1)))throw Error('SPAN_CROSSES_RASTER_PAGE');
    window.__v33PriceRasterAudit={rows:rows.length,counts,segments};
   }
   return native.apply(this,arguments);
  };
 },expected);
}
async function verify(page){
 const a=await page.evaluate(()=>window.__v33PriceRasterAudit);
 assert(a&&a.rows===89,'actual classified raster evidence absent');
 assert.deepEqual(a.counts,{'القمح والدقيق':15,'الأرز':12,'السكر الأبيض':11,'زيوت الطبخ':14,'الحليب المجفف':12,'الأسماك':9,'الخضروات':3,'اللحوم الحمراء':2,'الدجاج الحي':5,'الدجاج المجمد':6});
 assert(a.segments.length>10,'expected categories repeated across pages');
 console.log('PASS V33 real classified raster geometry '+JSON.stringify(a));
}
module.exports={install,verify};
