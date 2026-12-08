'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../closure-v54.js'),html=fs.readFileSync('ops.html','utf8');
const at=html.indexOf('    function v549PdfSlices('),end=html.indexOf('    async function downloadCurrentPdf(',at);
const plan=Function(html.slice(at,end)+'\nreturn v549PdfSlices')();
let checks=0;function ok(x,m){assert.ok(x,m);checks++;}
const cell=(text,header=false)=>({text,header});
function xml(blocks,landscape){const b=Buffer.from(C.docx(blocks,{landscape}));let p=0;while(b.readUInt32LE(p)===0x04034b50){const len=b.readUInt32LE(p+18),nl=b.readUInt16LE(p+26),el=b.readUInt16LE(p+28),name=b.toString('utf8',p+30,p+30+nl),start=p+30+nl+el;if(name==='word/document.xml')return b.toString('utf8',start,start+len);p=start+len;}throw Error('missing DOCX document');}
const rows=[[cell('الصنف',true),cell('السعر',true)],[cell('تاريخ الرصد',true),cell('الوحدة',true)],[cell('أرز شاهين 20 كجم'),cell('41,500')],[cell('عنوان داخلي',true),cell('ليس رأس الجدول',true)]];
for(const landscape of [false,true]){
 const x=xml([{rows},{rows:[[cell('المخالفات',true),cell('العدد',true)],[cell('عدم عرض السعر'),cell('56')]]},{text:'تاريخ 2026-12-07 — السعر 41,500 ريال'}],landscape);
 ok((x.match(/<w:tblHeader\/>/g)||[]).length===3,'repeat only consecutive headers for all tables and orientations');
 ok((x.match(/<w:cantSplit\/>/g)||[]).length===6,'all rows protected');
 ok(x.includes('w:rtl w:val="0"')&&x.includes('w:rtl w:val="1"'),'explicit direction runs');
 ok(x.includes('2026-12-07')&&x.includes('41,500')&&x.includes('أرز شاهين '),'exact prices dates and Arabic');
}
ok(C.reportTitle('تقرير (نوفمبر 2026)')==='تقرير — نوفمبر 2026','decorative parentheses');
const rowsGeom=Array.from({length:100},(_,i)=>({getBoundingClientRect:()=>({top:i*24,bottom:(i+1)*24})}));
const host={getBoundingClientRect:()=>({top:0}),scrollHeight:2400,querySelectorAll:q=>q==='table.rep'?[]:rowsGeom};
const heads=[{id:0,top:0,height:48,end:1104},{id:1,top:1200,height:48,end:2400}];
const pages=plan(host,600,heads);
ok(pages[0].start===0&&pages.at(-1).end===2400,'complete coverage');
ok(pages.every((x,i)=>x.end-x.start+(x.header?.height||0)<=600&&(!i||x.start===pages[i-1].end)),'bounded contiguous pages');
ok(pages.some(x=>x.header?.id===0)&&pages.some(x=>x.header?.id===1),'both independent headings repeat');
ok(pages.every(x=>x.start%24===0&&x.end%24===0),'rows never cut');
ok(pages.every(x=>!x.header||(x.start>=x.header.top+x.header.height-1&&x.start<x.header.end-1)),'repeat only correct heading');
const styled=xml([{text:'تقرير تنفيذي',heading:true,role:'title'},{rows:[[cell('المؤشر',true),cell('القيمة',true)],[cell('عدد المنشآت'),cell('41,500')],[{text:'الإجمالي',total:true},{text:'41,500',total:true}]]}],false);
ok(styled.includes('<w:tblLayout w:type="fixed"/>')&&styled.includes('<w:tblCellMar>'),'fixed-width table with cell padding');
ok(styled.includes('w:fill="102A4E"')&&styled.includes('w:color w:val="FFFFFF"')&&styled.includes('w:fill="FEF3C7"'),'official contrast and totals');
ok(styled.includes('<w:vAlign w:val="center"/>')&&styled.includes('<w:keepNext/><w:keepLines/>'),'cell alignment and heading keep');
ok(styled.includes('w:sz w:val="32"')&&styled.includes('تقرير تنفيذي'),'title hierarchy');
ok((styled.match(/41,500/g)||[]).length===2,'exact numeric data preserved');
ok((styled.match(/<w:tblHeader\/>/g)||[]).length===1,'no repeated totals');
// Inspect every native package part independently, including no-image exports.
function parts(blocks){const b=Buffer.from(C.docx(blocks)),out={};let p=0;while(b.readUInt32LE(p)===0x04034b50){const len=b.readUInt32LE(p+18),nl=b.readUInt16LE(p+26),el=b.readUInt16LE(p+28),name=b.toString('utf8',p+30,p+30+nl),start=p+30+nl+el;out[name]=b.subarray(start,start+len);p=start+len;}return out;}
const noImage=parts([{text:'تقرير'}]),str=(p,n)=>p[n].toString('utf8');
ok(str(noImage,'word/document.xml').includes('r:id="rIdFooter"'),'footer referenced even without images');
ok(str(noImage,'word/footer1.xml').includes('w:instr="PAGE"')&&str(noImage,'word/footer1.xml').includes('w:instr="NUMPAGES"'),'dynamic page fields');
ok(str(noImage,'word/_rels/document.xml.rels').includes('Target="footer1.xml"')&&str(noImage,'[Content_Types].xml').includes('/word/footer1.xml'),'valid footer package relationships');
const icon='data:image/png;base64,'+fs.readFileSync('icon-512.png').toString('base64');
const withImage=parts([{rows:[Array.from({length:10},(_,i)=>({text:String(i),images:i===0?[{src:icon}]:[]}))]}]);
const imageXml=str(withImage,'word/document.xml'),cx=Number(imageXml.match(/<wp:extent cx="(\d+)"/)[1]),cw=Number(imageXml.match(/<w:tcW w:w="(\d+)"/)[1]);
ok(cx<=(cw-170)*635,'embedded image cannot exceed narrow cell content width');
ok(withImage['word/media/image1.png'].equals(fs.readFileSync('icon-512.png')),'image bytes unchanged');
ok(str(withImage,'word/_rels/document.xml.rels').includes('rIdImg1')&&str(withImage,'word/_rels/document.xml.rels').includes('rIdFooter'),'image and footer relationships coexist');
console.log('v56.3/v56.4 report formatting assertions:',checks);
