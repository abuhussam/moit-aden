'use strict';
// Presentation only. The analytics, editor, saved reports and numeric workbook
// values keep their precision. Require every template anchor to match.
const assert=require('node:assert/strict');
const hash=text=>require('node:crypto').createHash('sha256').update(text).digest('hex');
function swap(s,a,b,n=1){
 const pieces=s.split(a);
 assert.equal(pieces.length-1,n,'report template: '+a.slice(0,75));
 return pieces.join(b);
}
function wholeRial(n){
 return n.toLocaleString('en-US',{maximumFractionDigits:0});
}
function moneyRow(label){return /^(?:متوسط الدولار |سعر )/.test(label);}
function styleRialCells(ws,sh){
 const row=sh.headerRowIdx??0,headers=sh.aoa[row]||[];
 const columns=[];
 headers.forEach((h,i)=>{
  if(/^(?:المتوسط|متوسط السعر|متوسط عدن(?: الحالي)?|مؤشر السلة(?: الأساسية)?)$/.test(h)||
    (sh.name.endsWith('الصرف_والسلة')&&/^(دولار|سعودي) (شراء|بيع)$/.test(h))||
    (sh.name==='مقارنة_السلعة'&&h==='السعر (ر.ي)'))columns.push(i);
 });
 for(let i=row+1;i<sh.aoa.length;i++){
  const targets=sh.name==='مقارنة_فترتين'&&moneyRow(sh.aoa[i][0])?[1,2,3]:columns;
  for(const c of targets){
   const cell=ws[XLSX.utils.encode_cell({r:i+2,c})];
   if(cell?.t!=='n'||!Number.isFinite(cell.v))continue;
   cell.z='#,##0';
   cell.s={...cell.s,numFmt:cell.z};
  }
 }
}
function chartRials(ctx,config){
 const monetary=['ovFxLineChart','aggChartFxTrend','repFxBasketChart','cmpChartCanvas','adenBasketVsFxChart','aggChartTopMovers'].includes(ctx.canvas.id);
 if(!monetary&&!config.rialTooltip)return;
 const opts=config.options??={};
 const plugins=opts.plugins??={};
 if(plugins.tooltip===false)return;
 const tip=plugins.tooltip??={},cb=tip.callbacks??={};
 cb.label??=item=>(item.dataset.label?item.dataset.label+' • ':'')+(Number.isFinite(item.raw)?wholeRial(item.raw):'غير مرصود');
}
function hybrid(s){
 const anchor="const fmt=v=>";
 s=swap(s,anchor,wholeRial.toString()+"\nconst rial=n=>Number.isFinite(n)?wholeRial(n):fmt(n);\nconst metricText=(m,v)=>m==='price'||/^(usd|sar)(Buy|Sell)$/.test(m)?rial(v):fmt(v);\n"+anchor);
 for(const expr of ['c.price','c.value','totalValue','t.total','t.partial','min','savings','z.max','z.min','p.spread','p.avg','x.avg','s.basket.cost','s.basket.partial'])s=swap(s,'fmt('+expr+')','rial('+expr+')');
 for(const expr of ['p.min','p.max'])s=swap(s,'fmt('+expr+')','rial('+expr+')',2);
 for(const expr of ['z[0].value','z[1].value','change.difference'])s=swap(s,'fmt('+expr+')','metricText(metric,'+expr+')');
 for(const expr of ['best[0].value','x.value'])s=swap(s,'fmt('+expr+')','metricText(i.metric,'+expr+')');
 s=swap(s,'fmt(z.value)','metricText(col.m,z.value)');
 s=swap(s,'fmt(totals[j].value)','metricText(col.m,totals[j].value)',2);
 return swap(s,'matrix[j].map(fmt)','matrix[j].map((v,k)=>metricText(cols[k].m,v))');
}
function reports(s){
 const edit=(...args)=>{s=swap(s,...args);};
 const anchor='    const v33ChartOrNotice=';
 edit(anchor,[wholeRial,moneyRow,styleRialCells,chartRials].map(f=>f.toString()).join('\n')+'\n'+anchor);
 edit("const id=ctx.canvas.id+'-offline-note'", "chartRials(ctx,config);\n const id=ctx.canvas.id+'-offline-note'");
 edit('data: { labels: spec.chart.labels, datasets },',"rialTooltip:/ريال/.test(spec.chart.title||''),data: { labels: spec.chart.labels, datasets },");
 const price=s.match(/function v549PriceText\(value\)[^\n]+/)[0];
 edit(price,"function v549PriceText(value){return Number.isFinite(value)?wholeRial(value):'غير مرصود';}");
 const fx=s.match(/function v564FxAverage\(n\)\{[\s\S]*?\n    \}/)[0];
 edit(fx,"function v564FxAverage(n){return v564FxStateOK({state:'observed',value:n})?wholeRial(n):'—';}");
 edit('≈ متوسط مقرب للعرض','المتوسط معروض لأقرب ريال');
 edit('مقرب إلى منزلتين','يُعرض لأقرب ريال');
 edit("num(a.avg),'pr-avg'","num(Math.round(a.avg)),'pr-avg'");
 edit("const avg=ws[XLSX.utils.encode_cell({r,c:firstSummary+2})];if(typeof avg?.v==='number')avg.z='#,##0.00';",'');
 edit('XLSX.utils.book_append_sheet(wb, ws, sh.name.slice(0, 31));','styleRialCells(ws,sh);\n        XLSX.utils.book_append_sheet(wb, ws, sh.name.slice(0, 31));');
 for(const k of ['Usd','Sar'])edit("d.avg"+k+" || '-'",'v564FxAverage(d.avg'+k+')');
 edit('r.insights.max,r.insights.avg,r.insights.count]),priceNote','r.insights.max,v549PriceText(r.insights.avg),r.insights.count]),priceNote');
 edit('label(x.r),x.old,x.now,x.pct,x.count','label(x.r),v549PriceText(x.old),v549PriceText(x.now),x.pct,x.count');
 edit("const num=v=>Number(v.toFixed(2))","const num=series.includes('ريال يمني')?wholeRial:v=>Number(v.toFixed(2))");
 edit('...r.values]),caption)',"...(k==='priceTrend'?r.values.map(v549PriceText):r.values)]),caption)");
 for(const x of ['m.v1','m.v2','c.difference'])edit('fmtNum('+x+',2)','fmtNum('+x+',moneyRow(m.label)?0:2)');
 edit("format=x=>x===null?'غير متوفر':x.toLocaleString","format=x=>x===null?'غير متوفر':isAvg?wholeRial(x):x.toLocaleString");
 return s;
}
function fieldMessages(index,ops){
 const gas=s=>{
  const unavailable="code(e)==='UNKNOWN_ACTION'?'خدمة كشف الغاز المشترك غير متاحة في السكربت المتصل. تحقق من رابط الربط والإصدار المنشور قبل الاعتماد. تعذر التأكد من وجود كشف سابق.':";
  const open="say('ERROR','تعذر تحميل الكشف: '+code(e)";
  s=swap(s,open,"say('ERROR',"+unavailable+"'تعذر تحميل الكشف: '+code(e)");
  const action="code(e)==='GAS_ALREADY_EXISTS'?'يوجد كشف معتمد لهذا التاريخ";
  return swap(s,action,unavailable+action);
 };
 index=swap(index,"x.phase==='BLOCKED'?'الحفظ موقوف — '+x.error","x.phase==='BLOCKED'?(x.error==='MULTIPLE_HEADS_REQUIRE_EXPLICIT_RECOVERY'?'الحفظ معلّق حتى تختار مسودة':'الحفظ موقوف — '+x.error)");
 index=swap(index,"b.setAttribute('role','alert');b.textContent='تعذر تفعيل محرك الحفظ التجريبي",`const choose=code==='MULTIPLE_HEADS_REQUIRE_EXPLICIT_RECOVERY';
 if(choose){b.style.cssText='background:#12395b;color:white;padding:16px;max-height:70vh;overflow:auto;box-shadow:0 8px 22px #0003';}
 b.setAttribute('role',choose?'region':'alert');
 if(choose)b.setAttribute('aria-label','اختيار مسودة محلية');
 b.textContent=choose?'لديك أكثر من مسودة محلية. اختر المديرية والتاريخ لاستكمال العمل. يبقى الحفظ معلّقًا حتى الاختيار، وتبقى المسودات الأخرى محفوظة.':'تعذر تفعيل محرك الحفظ التجريبي`);
 index=swap(index,"btn.textContent=[h.scope[0],h.scope[1],h.scope[2],h.updatedAt].join(' · ');",`btn.style.color='#12395b';btn.dir='rtl';
 const saved=new Date(h.updatedAt);
 const when=Number.isFinite(saved.getTime())?saved.toLocaleString('ar-YE-u-nu-latn',{timeZone:'Asia/Aden',dateStyle:'short',timeStyle:'short'}):'';
 btn.textContent=[...h.scope,when&&'آخر حفظ '+when].filter(Boolean).join(' · ');`);
 return {index:gas(index),ops:gas(ops)};
}
function enhance(index,ops,original){
 const updated=hybrid(original);
 const tag=h=>'data-moit-field-module="hybrid-v54.js" data-moit-field-sha256="'+hash(h)+'">'+h;
 ops=swap(ops,tag(original),tag(updated));
 return {...fieldMessages(index,reports(ops)),hybrid:updated};
}
module.exports={enhance,reports,hybrid,fieldMessages};
