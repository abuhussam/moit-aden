/* RC3 local helpers: no network, no persistence, no generated code. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MoitClosure=api;})(globalThis,function(){
'use strict';
const key=s=>String(s??'').normalize('NFKC').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/\s+/g,' ').trim();
function agentChoices(dir,registry,local){const seen=new Set(),out=[];const add=(a,source)=>{const k=key(a.name);if(!k||seen.has(k))return;seen.add(k);out.push({name:String(a.name),addr:String(a.addr||''),phone:String(a.phone||''),type:a.type==='showroom'?'showroom':'agent',source,agentId:source==='central'?a.agentId:null});};if(registry?.enabled){for(const a of registry.rows||[]){if(a.directorate!==dir)continue;if(a.status==='ACTIVE')add(a,'central');else seen.add(key(a.name));}}for(const a of Array.isArray(local)?local:[])add(a,'local');return out;}
function gasObservation(rows,zeroConfirmed,parse,{preserveAnonymous=false}={}){
 const number=v=>{const p=parse(v,{integer:true,nonNegative:true});return !p.ok||p.value!==null&&(!Number.isSafeInteger(p.value)||p.value<0)?{state:'invalid',value:null}:{state:p.value===null?'missing':p.value===0?'observedZero':'observed',value:p.value};};
 // New form placeholders are not observations. Keep anonymous historical
 // rows on an existing report update; the immutable source must not be lost.
 const used=(rows||[]).filter(g=>{const k=reportGasKind(g,number);return k==='record'||preserveAnonymous&&k==='anonymousZero';});
 const parsed=used.map(g=>number(g.qty));
 if(!used.length)return {rows:[],total:zeroConfirmed?0:null,state:zeroConfirmed?'observedZero':'missing'};
 if(parsed.some(n=>n.value===null))return {rows:used,total:null,state:'missing'};
 const total=parsed.reduce((s,n)=>s+n.value,0);if(!Number.isSafeInteger(total))throw Error('إجمالي الغاز خارج الحد');
 return {rows:used,total,state:total===0?'observedZero':'observed'};
}
function gasOcrTotal(rows){if(!Array.isArray(rows)||!rows.length||rows.some(r=>!Number.isSafeInteger(r.qty)||r.qty<0))return null;const total=rows.reduce((a,r)=>a+r.qty,0);return Number.isSafeInteger(total)?total:null;}
// Derive explicit states from the validated new report; do not rewrite historical rows.
function observationStates(payload){const fields=['usdSell','usdBuy','sarSell','sarBuy','gasTotal','violationsTotal','violatingFirms','actionsTotal','firmsCovered'];return Object.fromEntries(fields.map(k=>{const v=payload[k];if(v==null)return [k,'missing'];if(typeof v!=='number'||!Number.isFinite(v)||v<0||(!/^(usd|sar)/.test(k)&&!Number.isSafeInteger(v)))throw Error('قيمة غير صالحة: '+k);return [k,v===0?(/^(usd|sar)/.test(k)?'legacyUnknown':'observedZero'):'observed'];}));}
// Native OPC/OOXML; store-only ZIP, UTF-8 XML, no HTML altChunk or executable relationships.
const enc=new TextEncoder();const xml=s=>String(s??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function crc(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function zip(files){const chunks=[],central=[];let off=0,cs=0;const header=(n)=>{const a=new Uint8Array(n),v=new DataView(a.buffer);return {a,u:(i,x)=>v.setUint16(i,x,true),l:(i,x)=>v.setUint32(i,x,true)}};for(const [name,content] of Object.entries(files)){const n=enc.encode(name),b=content instanceof Uint8Array?content:enc.encode(content),c=crc(b),h=header(30),d=header(46);h.l(0,0x04034b50);h.u(4,20);h.u(6,0x800);h.u(12,33);h.l(14,c);h.l(18,b.length);h.l(22,b.length);h.u(26,n.length);d.l(0,0x02014b50);d.u(4,20);d.u(6,20);d.u(8,0x800);d.u(14,33);d.l(16,c);d.l(20,b.length);d.l(24,b.length);d.u(28,n.length);d.l(42,off);chunks.push(h.a,n,b);central.push(d.a,n);off+=30+n.length+b.length;cs+=46+n.length;}const e=header(22);e.l(0,0x06054b50);e.u(8,Object.keys(files).length);e.u(10,Object.keys(files).length);e.l(12,cs);e.l(16,off);const all=new Uint8Array(off+cs+22);let p=0;for(const a of [...chunks,...central,e.a]){all.set(a,p);p+=a.length;}return all;}
// Keep logical Unicode order and use separate LTR runs for numbers and dates.
function paragraph(text,heading=false,style={}){
 const value=String(text??''),rtl=/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/u.test(value),size=style.size||(heading?28:22),color=style.color||(heading?'102A4E':'0F172A'),bold=heading||style.bold,props=(bold?'<w:b/><w:bCs/>':'')+'<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/><w:szCs w:val="'+size+'"/>';
 const run=(s,dir)=>'<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>'+props+'<w:rtl w:val="'+(dir?'1':'0')+'"/><w:lang w:val="en-US" w:bidi="ar-YE"/></w:rPr><w:t xml:space="preserve">'+xml(s)+'</w:t></w:r>';
 const lines=value.split(/\r?\n/).map(line=>{if(!rtl)return run(line,false);const re=/[+−-]?[A-Za-z0-9٠-٩۰-۹]+(?:[.,:/+%٪٫٬-][A-Za-z0-9٠-٩۰-۹]+)*[%٪]?/gu;let out='',last=0;for(const m of line.matchAll(re)){if(m.index>last)out+=run(line.slice(last,m.index),true);out+=run(m[0],false);last=m.index+m[0].length;}return out+(last<line.length||!out?run(line.slice(last),true):'');}).join('<w:r><w:br/></w:r>');
 return '<w:p><w:pPr>'+(heading&&!style.cell?'<w:keepNext/><w:keepLines/>':'')+'<w:bidi w:val="'+(rtl?'1':'0')+'"/><w:spacing w:before="'+(heading&&!style.cell?120:0)+'" w:after="'+(style.cell?0:80)+'" w:line="'+(style.cell?260:300)+'" w:lineRule="auto"/><w:jc w:val="'+(style.align||(rtl?'right':'center'))+'"/></w:pPr>'+lines+'</w:p>';
}
// Presentation-only table layout: keep values, spans and row order unchanged.
function table(rows,renderImage=()=>'',landscape=false,kind='data'){
 if(!rows.length)return '';
 const columns=Math.max(...rows.map(r=>r.reduce((n,c)=>n+(c.span||1),0)));
 if(columns>100)throw Error('عدد أعمدة غير مدعوم');
 const layout=kind==='letterhead'||kind==='kpi',width=landscape?15250:10318;
 const weights=Array(columns).fill(1);
 // Explicit percentage widths are useful for the official three-cell masthead.
 if(kind==='letterhead'&&columns===3)weights.splice(0,3,36,28,36);
 else if(!layout&&columns>2){
  for(const r of rows){let pos=0;for(const c of r){const span=c.span||1;if(span===1&&pos<columns){
   const v=String(c.text??'');const length=Math.max(...v.split(/\r?\n/).map(x=>x.length));
   if(/\p{L}/u.test(v)&&!c.header)weights[pos]=Math.max(weights[pos],Math.min(2.8,0.85+length/24));
  }pos+=span;}}
 }
 const total=weights.reduce((a,b)=>a+b,0),grid=weights.map(w=>Math.floor(width*w/total));grid[grid.length-1]+=width-grid.reduce((a,b)=>a+b,0);
 let headerOpen=true;
 const borders=layout?'':'<w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(t=>'<w:'+t+' w:val="single" w:sz="4" w:color="CBD5E1"/>').join('')+'</w:tblBorders>';
 return '<w:tbl><w:tblPr><w:bidiVisual/><w:tblW w:w="5000" w:type="pct"/>'+borders+'<w:tblLayout w:type="fixed"/><w:tblCellMar>'+['top','left','bottom','right'].map(t=>'<w:'+t+' w:w="'+(columns>=12?45:85)+'" w:type="dxa"/>').join('')+'</w:tblCellMar></w:tblPr><w:tblGrid>'+grid.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>'+rows.map((r,i)=>{
  headerOpen=headerOpen&&r.length>0&&r.every(c=>c.header);
  let pos=0;const cells=r.map(c=>{
   const span=c.span||1,cw=grid.slice(pos,pos+span).reduce((a,b)=>a+b,0);pos+=span;
   const fill=c.header?'102A4E':c.total?'FEF3C7':layout?'FFFFFF':i%2?'F8FAFC':'FFFFFF';
   const size=columns>=12?(c.header?18:16):columns>=8?(c.header?20:18):(c.header?22:20);
   const align=kind==='letterhead'?(pos===1?'right':pos===columns?'left':'center'):c.header||c.total||kind==='kpi'||!/[\u0600-\u06FF]/u.test(String(c.text))||String(c.text).length<15?'center':'right';
   return '<w:tc><w:tcPr><w:tcW w:w="'+cw+'" w:type="dxa"/>'+(span>1?'<w:gridSpan w:val="'+span+'"/>':'')+'<w:shd w:fill="'+fill+'"/><w:vAlign w:val="center"/></w:tcPr>'+paragraph(c.text,!!c.header,{cell:true,size:kind==='letterhead'?20:size,color:c.header?'FFFFFF':'0F172A',bold:!!c.total||kind==='letterhead',align})+(c.images||[]).map(img=>renderImage(img,Math.max(1,cw-(columns>=12?90:170)))).join('')+'</w:tc>';
  }).join('');
  return '<w:tr><w:trPr><w:cantSplit/>'+(headerOpen?'<w:tblHeader/>':'')+'</w:trPr>'+cells+'</w:tr>';
 }).join('')+'</w:tbl>';
}
// Decode only embedded raster images; no remote fetching or executable SVG.
function raster(src){if(typeof src!=='string'||src.length>8*1024*1024)return null;const m=src.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/i);if(!m)return null;try{const bytes=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));const v=new DataView(bytes.buffer);let w=0,h=0,ext=m[1].toLowerCase();if(ext==='png'){if(bytes.length<33||v.getUint32(0)!==0x89504e47||v.getUint32(4)!==0x0d0a1a0a||v.getUint32(12)!==0x49484452)return null;w=v.getUint32(16);h=v.getUint32(20);}else{if(bytes[0]!==255||bytes[1]!==216)return null;let i=2;while(i+4<bytes.length){if(bytes[i++]!==255)return null;while(bytes[i]===255)i++;const mark=bytes[i++];if(mark===217||mark===218)break;const len=v.getUint16(i);if(len<2||i+len>bytes.length)return null;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(mark)){if(len<8)return null;h=v.getUint16(i+3);w=v.getUint16(i+5);break;}i+=len;}}if(!w||!h||w>12000||h>12000||w*h>40000000)return null;return {bytes,w,h,ext:ext==='jpeg'?'jpg':'png'};}catch(_){return null;}}
function docx(blocks,{landscape=false}={}){const files={},relationships=[];let count=0,total=0;function image(b,maxWidthTwips){const r=raster(b.src);if(!r)return paragraph('[صورة غير مضمنة: '+String(b.alt||'مصدر غير مدعوم')+']');if(count>=120||total+r.bytes.length>32*1024*1024)throw Error('تجاوز حد الصور في DOCX؛ قسم التقرير');total+=r.bytes.length;const id=++count,name='image'+id+'.'+r.ext,rid='rIdImg'+id;files['word/media/'+name]=r.bytes;relationships.push('<Relationship Id="'+rid+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/'+name+'"/>');const requested=Number(b.width),scale=Math.min(1,600/r.w,440/r.h,Number.isFinite(maxWidthTwips)?maxWidthTwips*635/(r.w*9525):1,Number.isFinite(requested)&&requested>0?requested/r.w:1),cx=Math.max(1,Math.round(r.w*scale*9525)),cy=Math.max(1,Math.round(r.h*scale*9525)),alt=xml(String(b.alt||'صورة').slice(0,200));return '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+id+'" name="Picture '+id+'" descr="'+alt+'"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="'+id+'" name="'+name+'"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="'+rid+'"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';}
const body=blocks.map(b=>b.rows?table(b.rows,image,landscape,b.kind):b.src?image(b):paragraph(b.text,b.heading,b.role==='title'?{size:32,align:'center'}:b.role==='subtitle'?{size:22,align:'center',color:'475569'}:{})).join('');const ns=' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'+(count?' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"':'');relationships.push('<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>');const field=name=>'<w:fldSimple w:instr="'+name+'"><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>';files['word/footer1.xml']='<?xml version="1.0" encoding="UTF-8"?><w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr>'+field('PAGE')+'<w:r><w:t xml:space="preserve"> / </w:t></w:r>'+field('NUMPAGES')+'</w:p></w:ftr>';return zip({'[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+(count?'<Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/>':'')+'<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>','_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>','word/document.xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'+ns+'><w:body>'+body+'<w:sectPr><w:footerReference w:type="default" r:id="rIdFooter"/>'+(landscape?'<w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/>':'<w:pgSz w:w="11906" w:h="16838"/>')+'<w:pgMar w:top="794" w:right="794" w:bottom="794" w:left="794" w:header="400" w:footer="360" w:gutter="0"/><w:bidi/></w:sectPr></w:body></w:document>',...({'word/_rels/document.xml.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+relationships.join('')+'</Relationships>'}),...files});}
function htmlBlocks(html,document){const t=document.createElement('template');t.innerHTML=html;const blocks=[];const omit=new Set(['STYLE','SCRIPT','HEAD','TITLE','META','LINK','IFRAME','OBJECT','EMBED','SVG','CANVAS','NOSCRIPT','TEMPLATE']);const img=n=>({src:n.getAttribute('src')||'unsupported',alt:n.getAttribute('alt')||'',width:Number(n.getAttribute('width'))||undefined});const text=n=>{if(n.nodeType===3)return n.textContent;if(omit.has(n.tagName)||n.tagName==='IMG')return '';if(n.tagName==='BR')return '\n';return Array.from(n.childNodes||[]).map(c=>{const v=text(c);return v&&['DIV','P','LI'].includes(c.tagName)?v+'\n':v;}).join('');};function images(n){if(omit.has(n.tagName))return [];if(n.tagName==='IMG')return [img(n)];return Array.from(n.childNodes||[]).flatMap(images);}function walk(n){if(n.nodeType===3){const v=n.textContent.trim();if(v)blocks.push({text:v});return;}if(omit.has(n.tagName))return;if(n.tagName==='IMG'){blocks.push(img(n));return;}if(n.tagName==='TABLE'){const rows=Array.from(n.rows||[]).map(r=>Array.from(r.cells).map(c=>({text:text(c).trim(),images:images(c),span:Math.min(100,Math.max(1,c.colSpan||1)),header:c.tagName==='TH'||r.parentElement?.tagName==='THEAD',total:r.classList.contains('total-row')||r.parentElement?.tagName==='TFOOT'})));if(rows.length)blocks.push({rows,kind:n.classList.contains('report-letterhead')?'letterhead':n.classList.contains('kpi-tbl')?'kpi':'data'});return;}if(['P','H1','H2','H3','H4','H5','H6','LI'].includes(n.tagName)||n.classList?.contains('pdf-sec-title')||n.classList?.contains('report-title')||n.classList?.contains('report-subtitle')){const section=n.classList?.contains('pdf-sec-title'),role=n.classList?.contains('report-title')?'title':n.classList?.contains('report-subtitle')?'subtitle':undefined;const v=(section?Array.from(n.childNodes).map(text).filter(x=>x.trim()).join(' — '):text(n)).trim();if(v)blocks.push({text:v,heading:/^H[1-6]$/.test(n.tagName)||section||role==='title',role});blocks.push(...images(n));return;}for(const c of n.childNodes||[])walk(c);}walk(t.content);return blocks;}
// Only static presentation markup is allowed in report previews; no active elements, handlers or URLs.
function safeImageSrc(v){return typeof v==='string'&&v.length<=8*1024*1024&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(v)?v:'';}
function safeReportHtml(html,document){const t=document.createElement('template');t.innerHTML=String(html);const tags=new Set('DIV SPAN P H1 H2 H3 H4 H5 H6 TABLE THEAD TBODY TFOOT TR TD TH COL COLGROUP UL OL LI BR HR B STRONG I EM SMALL IMG SECTION HEADER FOOTER'.split(' '));const attrs=new Set('class dir lang style colspan rowspan width height align valign alt title src'.split(' '));for(const e of Array.from(t.content.querySelectorAll('*'))){if(!tags.has(e.tagName)){e.remove();continue;}for(const a of Array.from(e.attributes)){const name=a.name.toLowerCase(),v=a.value;if(!attrs.has(name)||(name==='src'&&(e.tagName!=='IMG'||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/i.test(v)))||(name==='style'&&/url\s*\(|expression\s*\(|@import|behavior\s*:|binding\s*:|\\/i.test(v)))e.removeAttribute(a.name);}}return t.innerHTML;}
function downloadDocx(html,filename,document,options={}){const blocks=htmlBlocks(html,document);if(!blocks.length)throw Error('لا محتوى صالح للتصدير');const blob=new Blob([docx(blocks,options)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});const a=document.createElement('a');const url=URL.createObjectURL(blob);a.href=url;a.download=String(filename).replace(/\.docx?$/i,'').replace(/[\\/:*?"<>|]/g,'_')+'.docx';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},1000);}
// Shared read-only gas report presentation; never changes the saved report,
// ingestion, analytics or dispatch totals.
const reportHas=v=>String(v??'').trim()!=='';
const reportGasNumber=(v,number)=>number(v,{integer:true});
function reportGasKind(g,number){
 if(!g||typeof g!=='object')return 'placeholder';
 const qty=reportGasNumber(g.qty,number),status=String(g.status??'').trim();
 if([g.agent,g.loc,g.phone,g.notes].some(reportHas)||(status&&status!=='صرف طبيعي'))return 'record';
 if(qty.value===0)return 'anonymousZero';
 return qty.value!==null||qty.state==='invalid'?'record':'placeholder';
}
function reportGasRows(rows,number){return (Array.isArray(rows)?rows:[]).filter(g=>reportGasKind(g,number)==='record');}
function reportGasQty(g,number){
 const n=reportGasNumber(g.qty,number);
 return n.state==='invalid'?'قيمة غير صالحة: '+String(g.qty??''):n.value===null?'غير مرصود':n.value.toLocaleString('en-US');
}
function reportNarrative(value){
 // Strip paired emphasis around Arabic text only; preserve literal symbols,
 // multiplication, line breaks, and meaningful punctuation. Escape at render.
 return String(value??'').replace(/(^|[\s(«])(?:\*\*([^*\n]+)\*\*|\*([^*\n]+)\*)(?=$|[\s.,،؛:!?؟)»])/gu,(m,b,a,c)=>/[\p{Script=Arabic}]/u.test(a??c)?b+(a??c):m);
}
function reportGasProjection(rows,{historical=false,unavailable=false,zeroConfirmed=false,observation,declared,station}={},number){
 const source=Array.isArray(rows)?rows:[],gasRows=reportGasRows(source,number);
 unavailable=unavailable||!Array.isArray(rows);
 const anonymous=source.filter(g=>reportGasKind(g,number)==='anonymousZero').length,uncertain=historical&&anonymous>0;
 const values=gasRows.map(g=>reportGasNumber(g.qty,number)),known=values.filter(n=>n.value!==null);
 const sum=known.reduce((a,n)=>a+n.value,0),safe=Number.isSafeInteger(sum);
 const zeroConflict=zeroConfirmed===true&&gasRows.length>0&&(!safe||known.length!==gasRows.length||sum!==0);
 const complete=gasRows.length>0&&known.length===gasRows.length&&safe&&!uncertain&&!unavailable&&!zeroConflict;
 const saved=reportGasNumber(declared,number),fmt=n=>n.toLocaleString('en-US');
 const confirmed=!gasRows.length&&!unavailable&&!uncertain&&(zeroConfirmed===true||(observation==='observedZero'&&saved.value===0));
 const messages=[];
 if(!gasRows.length)messages.push(unavailable?'تفاصيل توزيع الغاز غير متاحة في السجل.':confirmed?'تم تأكيد عدم توزيع الغاز لهذا اليوم (0 أسطوانة).':'لم يتم رصد توزيع الغاز لهذا اليوم.');
 if(unavailable&&gasRows.length)messages.push('تفاصيل توزيع الغاز غير مكتملة في المصدر؛ المعروض هو الجزء المرصود فقط.');
 if(zeroConflict)messages.push('تأكيد عدم التوزيع يتعارض مع تفاصيل الصفوف المرصودة؛ يلزم التحقق من المصدر.');
 if(uncertain)messages.push('يتضمن المصدر '+anonymous+' صفوفاً بلا بيانات تعريفية تحمل صفراً غير مؤكد؛ لم تُحتسب كرصد، وبقيت محفوظة في المصدر.');
 let totalLabel='',totalText='';
 if(complete){totalLabel='∑ الإجمالي العام للكميات المُشرف على توزيعها';totalText=fmt(sum)+' أسطوانة';}
 else if(gasRows.length){totalLabel='مجموع الكميات المرصودة — البيانات غير مكتملة';totalText=known.length&&safe?fmt(sum)+' أسطوانة':'غير مرصود';}
 if(historical&&saved.value!==null&&(!complete||saved.value!==sum)&&!(confirmed&&!gasRows.length&&saved.value===0))messages.push('الإجمالي المحفوظ في المصدر: '+fmt(saved.value)+' أسطوانة'+(complete?' — مختلف عن مجموع الصفوف المرصودة.':' — لا يمكن تأكيد مطابقته للتفاصيل المتاحة.'));
 if(historical&&saved.state==='invalid'&&reportHas(declared)&&declared!=='غير مرصود')messages.push('الإجمالي المحفوظ غير صالح رقمياً: '+String(declared));
 return {rows:gasRows,station:gasRows.length?String(station??'').trim():'',messages,totalLabel,totalText,complete,confirmed,value:complete?sum:confirmed&&!gasRows.length?0:null};
}
// Report presentation only; preserve original cell content and values.
function reportHtml(html,document){
 const t=document.createElement('template');t.innerHTML=String(html??'');
 for(const table of t.content.querySelectorAll('table')){
  table.dir='rtl';table.style.direction='rtl';
  const rows=Array.from(table.rows);if(!table.tHead){
   const leading=[];for(const row of rows){if(!row.cells.length||!Array.from(row.cells).every(c=>c.tagName==='TH'))break;leading.push(row);}
   if(leading.length&&leading.length<rows.length){const head=table.createTHead();for(const row of leading)head.append(row);}
  }
  if(table.tHead&&table.tHead.rows.length)table.tHead.style.display='table-header-group';
  // Totals describe the entire selected period, not each printed page.
  if(table.tFoot)table.tFoot.style.display='table-row-group';
  for(const row of table.rows){row.style.breakInside='avoid';row.style.pageBreakInside='avoid';for(const cell of row.cells){
   if(cell.querySelector('table'))continue;
   const value=cell.textContent.trim();
   if(/^[+−-]?[0-9٠-٩۰-۹][0-9٠-٩۰-۹.,٫٬:/%٪+−–\-\s]*$/u.test(value)){cell.dir='ltr';cell.style.direction='ltr';cell.style.unicodeBidi='isolate';cell.style.textAlign='center';}
   else if(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/u.test(value)){cell.dir='rtl';cell.style.direction='rtl';}
   cell.style.letterSpacing='normal';if(cell.tagName==='TH')cell.style.whiteSpace='normal';if(table.classList.contains('rep')){cell.style.verticalAlign='middle';if(cell.tagName==='TD'&&cell.dir==='rtl'&&value.length>=24&&!cell.style.textAlign)cell.style.textAlign='right';}
  }}
  // Apply the Office-only declaration last, after CSSOM has serialized styles.
  if(table.tHead)for(const row of table.tHead.rows)row.setAttribute('style',row.style.cssText+';mso-table-header:yes;');
 }
 for(const e of t.content.querySelectorAll('h1,h2,h3,h4,h5,h6,.pdf-sec-title,.report-title')){e.style.letterSpacing='normal';e.style.breakAfter='avoid';e.style.pageBreakAfter='avoid';
  const walker=document.createTreeWalker(e,4);let node;while((node=walker.nextNode()))node.nodeValue=node.nodeValue.replace(/\s*\(([^()\n]+)\)/g,' — $1');
 }
 return t.innerHTML;
}
function reportTitle(text){return String(text??'').replace(/\s*\(([^()\n]+)\)/g,' — $1').replace(/\s{2,}/g,' ').trim();}
return Object.freeze({agentChoices,gasObservation,gasOcrTotal,observationStates,docx,htmlBlocks,downloadDocx,raster,safeReportHtml,safeImageSrc,reportHtml,reportTitle,reportGasRows,reportGasQty,reportGasProjection,reportNarrative});
});
