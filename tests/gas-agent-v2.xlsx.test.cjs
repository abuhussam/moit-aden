'use strict';
const assert=require('node:assert/strict');
global.GasAgentRecoveryV2=require('../backend-patches/gas-agent-recovery-v2.js');
const E=global.GasAgentRecoveryV2,X=require('../backend-patches/gas-agent-excel-v2.js'),XLSX=require(process.argv[2]);
const row={agentId:'AGT-fixture-100',directorate:E.DIRS[0],name:'وكيل تجريبي',addr:'حي تجريبي',phone:'777123456',phone2:'733123456',type:'agent',status:'ACTIVE',notes:'=صيغة غير منفذة',coverage:''};
const book=X.exportBook(XLSX,[row]);const bytes=XLSX.write(book,{type:'buffer',bookType:'xlsx'});const back=XLSX.read(bytes,{type:'buffer',cellFormula:true,cellNF:true});const sh=back.Sheets[back.SheetNames[0]];assert.equal(sh.E2.t,'s');assert.equal(sh.E2.v,row.phone);assert.equal(sh.F2.v,row.phone2);assert.equal(sh.I2.f,undefined);assert.equal(sh.I2.v,row.notes);
const h=X.inspect(back,XLSX)[0].headers[0];const p=X.parse(back,XLSX,back.SheetNames[0],h.header,h.cols,'');assert.equal(p.candidates[0].agentId,row.agentId);assert.equal(p.candidates[0].phone,row.phone);
const title=XLSX.utils.aoa_to_sheet([['كشف تجريبي'],['م','اسم المديرية','اسم الوكيل','رقم الجوال','اسم الحي'],[1,'المنصورة','وكيل تجريبي',777123456,'حي اختبار']]);title.D3.f='1+1';const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,title,'كشف');const round=XLSX.read(XLSX.write(w,{type:'buffer',bookType:'xlsx'}),{type:'buffer',cellFormula:true});const h2=X.inspect(round,XLSX)[0].headers[0];assert.equal(h2.header,1);assert(X.parse(round,XLSX,'كشف',h2.header,h2.cols,'').candidates[0].issues.includes('UNTRUSTED_CELL_phone'));
console.log('PASS real XLSX binary export/import, text phones, title header and formula quarantine');
