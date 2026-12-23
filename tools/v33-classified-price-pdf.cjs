'use strict';
const assert=require('node:assert/strict');
// Explicit item-ID mapping derived from the reference 89-item catalog.
// No positional mapping, no change to catalog or source data.
function priceCategories(){
 const range=(p,n)=>Array.from({length:n},(_,i)=>p+(i+1));
 const defs=[
 ['القمح والدقيق',range('f',15)],['الأرز',range('r',12)],
 ['السكر الأبيض',['s1','s2','s3','s4','s5','s6','s9','s13','s10','s11','s12']],
 ['زيوت الطبخ',range('o',14)],['الحليب المجفف',range('m',12)],
 ['الأسماك',[...range('fa',5),...range('fb',4)]],
 ['الخضروات',['vm1','vm2','vm3']],['اللحوم الحمراء',['vm4','vm5']],
 ['الدجاج الحي',range('p',5)],['الدجاج المجمد',range('pf',6)]
 ];
 const map=Object.create(null);
 for(const [label,ids] of defs)for(const id of ids){if(map[id])throw Error('DUPLICATE_PRICE_CATEGORY '+id);map[id]=label;}
 return Object.freeze(map);
}
function classifyPriceHtml(source,items,wide){
 const map=v33PriceCategories(),t=document.createElement('template');t.innerHTML=source;
 const tables=t.content.querySelectorAll('table.rep.pr-print');
 if(tables.length!==1)throw Error('V33_CLASSIFIED_PRICE_TABLE_COUNT');
 const table=tables[0],rows=Array.from(table.tBodies[0]?.rows||[]),head=table.tHead?.rows[0],cols=Array.from(table.querySelectorAll(':scope > colgroup > col'));
 if(rows.length!==items.length||!head||head.cells[0]?.textContent.trim()!=='#'||cols.length!==head.cells.length||new Set(items.map(i=>i.id)).size!==items.length)throw Error('V33_CLASSIFIED_PRICE_SHAPE');
 // Keep the original 20% product column. A 1.2 point reduction wraps
 // item 83 onto another line and pushes the final signatures down.
 const widths=wide?[8.5,12,...Array(8).fill(6.4),7.5,7.5,5.3,8]:[9.6,20,...Array(8).fill(8.8)];
 if(widths.length!==cols.length)throw Error('V33_CLASSIFIED_PRICE_WIDTHS');
 cols.forEach((col,i)=>col.style.width=widths[i]+'%');
 const missing=items.filter(item=>!map[item.id]).length;
 if(missing&&typeof showToast==='function')showToast('عدد الأصناف غير المصنفة في الكشف '+missing+'، راجع تصنيفات الكتالوج قبل الاعتماد','⚠️');
 head.cells[0].textContent='التصنيف';
 head.cells[0].style.textAlign='center';
 for(let i=0;i<rows.length;i++){
  const item=items[i],r=rows[i],cell=r.cells[0];
  if(!cell||r.cells.length!==head.cells.length)throw Error('V33_CLASSIFIED_PRICE_ROW_SHAPE');
  const label=map[item.id]||'غير مصنف';
  cell.classList.add('v33-price-category');
  cell.title=item.id;cell.dir='rtl';cell.textContent=label;
  Object.assign(cell.style,{backgroundColor:'#eaf0f6',color:map[item.id]?'#102a4e':'#991b1b',fontWeight:'700',textAlign:'center',verticalAlign:'middle',whiteSpace:'normal',wordBreak:'normal',overflowWrap:'normal',direction:'rtl',unicodeBidi:'isolate',border:'1px solid #cbd5e1'});
 }
 return t.innerHTML;
}
function mergePricePageCells(host,slices){
 const tables=Array.from(host.querySelectorAll('table.pr-print')).filter(t=>t.querySelector('.v33-price-category'));
 if(!tables.length)return [];
 const origin=host.getBoundingClientRect().top,round=Math.round,evidence=[];
 const shape=el=>{const b=el.getBoundingClientRect();return {top:b.top-origin,bottom:b.bottom-origin,left:b.left,right:b.right,height:b.height};};
 const close=(a,b)=>Math.abs(a-b)<=1.1;
 const documentHeight=host.scrollHeight;
 for(const table of tables){
  const rows=Array.from(table.tBodies[0].rows),map=v33PriceCategories();
  const before=rows.map(row=>{const cell=row.cells[0],rect=shape(row);if(!cell.classList.contains('v33-price-category'))throw Error('V33_CATEGORY_CELL_MISSING');return {row,cell,rect,id:cell.title,label:cell.textContent,other:Array.from(row.cells).slice(1).map(c=>({node:c,shape:shape(c),html:c.outerHTML}))};});
  if(new Set(before.map(r=>r.id)).size!==before.length)throw Error('V33_DUPLICATE_PRICE_ROW');
  const head=shape(table.tHead),tableBounds=shape(table),pages=new Map();
  // Use the original paginator's measured row boundaries, never fixed row counts.
  for(const entry of before){
   const page=slices.findIndex(s=>round(entry.rect.top)>=s.start&&round(entry.rect.bottom)<=s.end);
   if(page<0)throw Error('V33_PRICE_ROW_CROSSES_PAGE '+entry.id);
   if(!pages.has(page))pages.set(page,[]);
   pages.get(page).push(entry);
   entry.row.style.height=entry.rect.height+'px';
  }
  for(const [page,entries] of pages){
   let i=0;const spans=[];
   while(i<entries.length){
    const first=entries[i];let end=i+1;
    // Unknown IDs remain individual warnings; known categories merge only adjacent rows on this page.
    while(end<entries.length&&map[first.id]&&entries[end].label===first.label)end++;
    const count=end-i;
    first.cell.rowSpan=count;first.cell.classList.add('v33-price-category-merged');
    for(let j=i+1;j<end;j++)entries[j].cell.remove();
    spans.push({label:first.label,ids:entries.slice(i,end).map(r=>r.id),rowSpan:count});
    i=end;
   }
   evidence.push({page,spans});
  }
  // A rowspan can affect layout in different engines. Refuse capture rather
  // than silently crop or skip data if row/column geometry moved.
  for(const entry of before){
   const now=shape(entry.row);
   if(!close(now.top,entry.rect.top)||!close(now.bottom,entry.rect.bottom))throw Error('V33_PRICE_ROW_REFLOW '+entry.id);
   for(const old of entry.other){const n=shape(old.node);if(old.node.outerHTML!==old.html||!close(n.top,old.shape.top)||!close(n.bottom,old.shape.bottom)||!close(n.left,old.shape.left)||!close(n.right,old.shape.right))throw Error('V33_PRICE_DATA_REFLOW '+entry.id);}
  }
  const actualHead=shape(table.tHead),actualTable=shape(table);
  if(!close(actualHead.top,head.top)||!close(actualHead.bottom,head.bottom)||!close(actualTable.bottom,tableBounds.bottom)||Math.abs(host.scrollHeight-documentHeight)>1)throw Error('V33_PRICE_PAGE_GEOMETRY_CHANGED');
 }
 return evidence;
}
function enhance(html){
 function once(a,b){assert.equal(html.split(a).length,2,'V33 PDF source anchor '+a.slice(0,130));html=html.replace(a,()=>b);}
 const anchor='    function mergedPdfOfficialPriceDoc(d){';
 once(anchor,'    const v33PriceCategories=('+priceCategories.toString()+');\n    const v33ClassifyPriceHtml=('+classifyPriceHtml.toString()+');\n    const v33MergePricePageCells=('+mergePricePageCells.toString()+');\n'+anchor);
 const begin=html.indexOf(anchor),end=html.indexOf('    function mergedPdfSectionOptions(){',begin);
 assert(begin>0&&end>begin);
 let fn=html.slice(begin,end);
 const ret='return \'<table class="rep pr-print" dir="rtl" style="width:100%;table-layout:fixed">\'+cols+head+\'<tbody>\'+rows+\'</tbody></table>\';';
 assert.equal(fn.split(ret).length,2);
 fn=fn.replace(ret,()=>ret.replace('return ','return v33ClassifyPriceHtml(').replace(/;$/,',d.rows.map(r=>r.item),false);'));
 html=html.slice(0,begin)+fn+html.slice(end);
 once("else if(kind==='pdf')openPdfPreview(title,priceRegisterSubtitle(d),priceRegisterDoc(d),filename+'.pdf');","else if(kind==='pdf')openPdfPreview(title,priceRegisterSubtitle(d),v33ClassifyPriceHtml(priceRegisterDoc(d),d.rows.map(r=>r.item),true),filename+'.pdf');");
 once("const slices=v549PdfSlices(host,Math.floor(width*bodyH/bodyW),headings),headers=new Map();","const slices=v549PdfSlices(host,Math.floor(width*bodyH/bodyW),headings),headers=new Map();\n          v33MergePricePageCells(host,slices);");
 once("const maxBody=Math.floor(width*bodyH/bodyW),slices=v549PdfSlices(host,maxBody,headings);","const maxBody=Math.floor(width*bodyH/bodyW),slices=v549PdfSlices(host,maxBody,headings);\n        v33MergePricePageCells(host,slices);");
 // Direct printing must use the same page-aware renderer, not browser auto-pagination.
 once("if(mergedPdfParts(source)){showToast('سيتم تجهيز PDF بالتخطيط المختار؛ افتح الملف الناتج للطباعة','🖨️');return downloadCurrentPdf();}","if(mergedPdfParts(source)||source.includes('v33-price-category')){showToast('سيتم تجهيز PDF بالتخطيط المعتمد؛ افتح الملف الناتج للطباعة','🖨️');return downloadCurrentPdf();}");
 return html;
}
module.exports={priceCategories,enhance};
