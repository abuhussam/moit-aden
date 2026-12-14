/* Browser-only SheetJS adapter. Values are untrusted; no formula evaluation. */
var GasAgentExcelV2=(function(){
'use strict';
const E=GasAgentRecoveryV2;
const aliases={
 name:['اسم الوكيل','اسم المسوق','اسم المسوّق','الاسم','اسم الوكيل / المسوق','name'],
 directorate:['المديرية','اسم المديرية','directorate'],
 addr:['العنوان','الحي','اسم الحي','المنطقة','addr'],
 phone:['رقم الجوال','الجوال','الهاتف','رقم الهاتف','phone'],
 phone2:['الجوال الثاني','الهاتف الثاني','هاتف إضافي','جوال إضافي','phone2'],
 notes:['ملاحظة','ملاحظات','الملاحظات','notes'],coverage:['التغطية','تغطية','coverage'],
 type:['التصنيف','النوع','نوع الوكيل','type'],status:['الحالة','حالة القيد','حالة الاعتماد','status'],
 agentId:['معرف الوكيل','معرف القيد المركزي','agentId']
};
const label=v=>E.loose(v).replace(/\s+/g,' ').toLowerCase();
function detect(grid){
 const out=[];for(let i=0;i<Math.min(30,grid.length);i++){
 const cols={},duplicates=[];
 (grid[i]||[]).forEach((x,j)=>{const fields=Object.keys(aliases).filter(k=>aliases[k].some(a=>label(a)===label(x)));if(fields.length===1){if(cols[fields[0]]!=null)duplicates.push(fields[0]);else cols[fields[0]]=j;}});
 if(cols.name!=null&&Object.keys(cols).length>=2)out.push({header:i,cols,duplicates,score:Object.keys(cols).length});
 }
 out.sort((a,b)=>b.score-a.score||a.header-b.header);return out;
}
function sheetGrid(sheet,XLSX){
 const ref=sheet['!ref'];if(!ref)return {grid:[],range:null};const range=XLSX.utils.decode_range(ref);
 if(range.e.r-range.s.r+1>1030||range.e.c-range.s.c+1>100)throw Error('حد الورقة 1030 صفاً و100 عمود');
 const grid=[];for(let r=range.s.r;r<=range.e.r;r++){const row=[];for(let c=range.s.c;c<=range.e.c;c++){const cell=sheet[XLSX.utils.encode_cell({r,c})];row.push(cell&&cell.v!=null?String(cell.v):'');}grid.push(row);}
 return {grid,range};
}
function inspect(wb,XLSX){
 if(!wb||!Array.isArray(wb.SheetNames)||wb.SheetNames.length>30)throw Error('عدد أوراق غير مدعوم');
 return wb.SheetNames.map(name=>{try{const {grid}=sheetGrid(wb.Sheets[name],XLSX);return {name,headers:detect(grid)};}catch(e){return {name,headers:[],error:e.message};}});
}
function parse(wb,XLSX,name,header,cols,defaultDir){
 const sheet=wb.Sheets[name];if(!sheet)throw Error('اختر الورقة');const {grid,range}=sheetGrid(sheet,XLSX);
 if(!range||!Number.isInteger(header)||header<0||header>=grid.length||!cols||!Number.isInteger(cols.name))throw Error('اختر صف الترويسة وعمود الاسم');
 const indexes=Object.values(cols);if(indexes.some(i=>!Number.isInteger(i)||i<0||i>range.e.c-range.s.c)||new Set(indexes).size!==indexes.length)throw Error('تعيين أعمدة غير صالح');
 const out=[],excluded=[];
 for(let i=header+1;i<grid.length;i++){
 const row=grid[i];if(!row.some(v=>E.str(v)))continue;
 const c={source:'excel',sourceRow:range.s.r+i+1,issues:[]};
 for(const [f,j] of Object.entries(cols)){if(!Object.prototype.hasOwnProperty.call(aliases,f))continue;const pos={r:range.s.r+i,c:range.s.c+j},cell=sheet[XLSX.utils.encode_cell(pos)];
 const merge=(sheet['!merges']||[]).find(m=>pos.r>=m.s.r&&pos.r<=m.e.r&&pos.c>=m.s.c&&pos.c<=m.e.c);
 if(merge&&(merge.s.r!==merge.e.r||merge.s.c!==merge.e.c))c.issues.push('MERGED_CELL_'+f);
 if(cell&&(cell.f||cell.F||cell.t==='e'||cell.t==='d'||cell.t==='b')){c.issues.push('UNTRUSTED_CELL_'+f);c[f]='';continue;}
 if((f==='phone'||f==='phone2')&&cell?.t==='n'&&(!Number.isSafeInteger(cell.v)||/e[+-]?\d/i.test(String(cell.w||'')))){c.issues.push('NUMERIC_PHONE_REVIEW');c[f]='';continue;}
 c[f]=E.str(row[j]);
 }
 if(!c.name&&!c.issues.length){excluded.push({row:c.sourceRow,reason:'EMPTY_NAME'});continue;}
 if(!E.personName(c.name)&&!c.issues.length){excluded.push({row:c.sourceRow,reason:'NON_AGENT_ROW'});continue;}
 if(!c.directorate)c.directorate=defaultDir||'';else if(!E.dir(c.directorate))c.issues.push('UNKNOWN_DIRECTORATE');
 if(c.status){const s=label(c.status);if(['active','نشط','معتمد'].includes(s))c.status='ACTIVE';else if(['inactive','غير نشط','موقوف'].includes(s))c.status='INACTIVE';else c.issues.push('INVALID_STATUS');}
 if(c.type){const s=label(c.type);if(['agent','وكيل','مسوق'].includes(s))c.type='agent';else if(['showroom','معرض الشركه','معرض'].includes(s))c.type='showroom';else c.issues.push('INVALID_TYPE');}
 if(/^[=+@-]/.test(c.name||''))c.issues.push('FORMULA_LIKE_NAME');
 out.push(c);if(out.length>1000)throw Error('حد الملف 1000 وكيل');
 }
 return {candidates:out,excluded};
}
function exportBook(XLSX,rows){
 const fields=['agentId','directorate','name','addr','phone','phone2','type','status','notes','coverage'];
 const headers=['agentId','المديرية','اسم الوكيل','العنوان','رقم الجوال','الجوال الثاني','التصنيف','حالة القيد','الملاحظات','التغطية'];
 const data=[headers,...rows.map(r=>fields.map(f=>E.str(r[f])))];
 const ws=XLSX.utils.aoa_to_sheet(data);for(let i=1;i<data.length;i++)for(let j=0;j<fields.length;j++){const a=XLSX.utils.encode_cell({r:i,c:j});if(ws[a]){ws[a].t='s';ws[a].v=String(ws[a].v??'');delete ws[a].f;delete ws[a].w;ws[a].z='@';}}
 ws['!cols']=fields.map(f=>({wch:f==='name'?36:f==='addr'||f==='notes'?32:20}));const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'سجل الوكلاء');return wb;
}
return {aliases,detect,inspect,parse,exportBook};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=GasAgentExcelV2;
