'use strict';
const assert=require('node:assert/strict');
async function verify(page){
 const result=await page.evaluate(()=>{
  const date='2026-12-13',values=[41000,42000,43000,44000,42000,42000,46000];
  const items=ALL_ITEMS.slice(0,3),names=ADEN_8_DIRS.slice(0,7);
  const reports=names.map((d,i)=>normalizeReport({directorate:d,visitDate:date,reportId:d+'-'+date,revision:1,prices:{[items[0].id]:values[i],[items[1].id]:i===0?20642:20643},extraDataJson:JSON.stringify({priceCatalogRevision:'v54.9'})}));
  const original=filteredOvReports;
  const cat=document.querySelector('#ovPriceCatFilter'),q=document.querySelector('#ovPriceSearch');
  const previous=[cat.value,q.value];
  let overview;
  try{
   filteredOvReports=reports;cat.value='all';q.value='';renderOverviewPricesTable();
   overview=Array.from(document.querySelectorAll('#ovPricesTableBody tr')).slice(0,3).map(tr=>tr.cells[7].textContent.trim());
  }finally{filteredOvReports=original;[cat.value,q.value]=previous;renderOverviewPricesTable();}
  const prices=computeConsolidatedPrices(reports);
  const catalog={prices,catalog:ALL_ITEMS,snapshotId:'test',coverage:{items:2}};
  const doc=new DOMParser(),parse=html=>doc.parseFromString(html,'text/html');
  const table=parse(v549CatalogHtml(catalog));
  const reg=buildDirectoratePriceRegister(reports,items,ADEN_8_DIRS,date,date,'day',(r,id)=>MoitAnalytics.price(r,id));
  const matrix=parse('<table>'+priceRegisterMatrix(reg,true)+'</table>');
  const period=parse(buildTwoPeriodExportBody({metrics:[{label:'متوسط الدولار (بيع)',v1:1720.375,v2:1722.75},{label:'سعر الأرز',v1:42857.1429,v2:20642.8571}]}));
  const fx=[1720.375,511.625,null,0].map(v564FxAverage);
  const out={overview,raw:prices[0].avg,fx,exact:v564FxExact(1720.375),catalog:table.querySelector('tbody tr').cells[5].textContent,
   matrix:Array.from(matrix.querySelectorAll('.pr-avg'),x=>x.textContent.trim()),
   period:[...period.querySelectorAll('td')].map(x=>x.textContent),formatted:[42857.1429,8333.3333,20642.8571,999.5,null].map(v549PriceText)};
  if(window.XLSX){
   const saved=XLSX.writeFile;
   try{
    XLSX.writeFile=book=>{
     const wb=XLSX.read(XLSX.write(book,{bookType:'xlsx',type:'array'}),{type:'array',cellNF:true});
     out.xls=[['أسعار','J4'],['أسعار','J6'],['الصرف_والسلة','C4'],['كشف_الأسعار','O4'],['المؤشرات_الرقمية','I4']].map(([k,a])=>{const c=wb.Sheets[k][a];return c?{v:c.v,w:c.w,z:c.z}:null;});
    };
    saveStyledWorkbook([v549CatalogSheet(catalog,'أسعار'),{name:'الصرف_والسلة',aoa:[['التاريخ','عدد التقارير','دولار شراء'],[date,7,1720.375]],widths:[14,14,14]},...priceRegisterSheets(reg,'test')],'test.xlsx');
   }finally{XLSX.writeFile=saved;}
  }
  return out;
 });
 assert.match(result.overview[0],/^42,857(?![.\d])/);
 assert.match(result.overview[1],/^20,643(?![.\d])/);
 assert.match(result.overview[2],/غير مرصود/);
 assert.ok(Math.abs(result.raw-300000/7)<1e-7);
 assert.deepEqual(result.fx,['1,720','512','—','—']);
 assert.equal(result.exact,'1,720.375');
 assert.equal(result.catalog,'42,857');
 assert.deepEqual(result.matrix,['42,857','20,643','غير مرصود']);
 assert.deepEqual(result.formatted,['42,857','8,333','20,643','1,000','غير مرصود']);
 assert.equal(result.period[1],'1,720');assert.equal(result.period[2],'1,723');assert.equal(result.period[6],'42,857');
 assert.match(result.period[4],/\.\d{2}%/);
 assert.ok(result.xls);{
  const [p,empty,f,register,stats]=result.xls;
  assert.ok(Math.abs(p.v-result.raw)<1e-7);assert.equal(p.w,'42,857');assert.ok(empty?.v==null);
  assert.equal(f.v,1720.375);assert.equal(f.w,'1,720');
  assert.equal(register.w,'42,857');assert.equal(stats.w,'42,857');
 }
 return result;
}
module.exports=verify;
