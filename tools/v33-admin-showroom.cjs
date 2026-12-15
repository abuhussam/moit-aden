'use strict';
const assert=require('node:assert/strict');
function enhance(html){
 function once(a,b){assert.equal(html.split(a).length,2,'V33 admin showroom anchor '+a.slice(0,100));html=html.replace(a,()=>b);}
 once('<button id="ga2New" type="button" class="rounded-lg bg-amber-400 px-3 py-2">إضافة وكيل</button>','<button id="ga2New" type="button" class="rounded-lg bg-amber-400 px-3 py-2">إضافة وكيل</button><button id="ga2NewShowroom" type="button" class="rounded-lg bg-emerald-700 text-white px-3 py-2">🏢 إضافة معرض الشركة</button>');
 once('<select id="ga2Filter" aria-label="تصفية المديرية"></select>','<select id="ga2Filter" aria-label="تصفية المديرية"></select><select id="ga2TypeFilter" aria-label="تصفية التصنيف"><option value="">جميع التصنيفات</option><option value="agent">وكيل</option><option value="showroom">معرض الشركة</option></select><select id="ga2StatusFilter" aria-label="تصفية الحالة"><option value="">جميع الحالات</option><option value="ACTIVE">نشط</option><option value="INACTIVE">غير نشط</option></select>');
 once("function registryView(){show('registry');const q=E.strict(by('ga2Search').value),di=by('ga2Filter').value;const body=table(['المديرية','اسم الوكيل','الجوال','العنوان','الحالة','الإجراء']);","function registryView(){show('registry');const q=E.strict(by('ga2Search').value),di=by('ga2Filter').value,type=by('ga2TypeFilter').value,status=by('ga2StatusFilter').value;const body=table(['المديرية','اسم الوكيل / المعرض','الجوال','العنوان','التصنيف','الحالة','الإجراء']);");
 once("for(const a of registry){if(di&&a.directorate!==di||q&&!E.strict([a.name,a.phone,a.phone2,a.addr].join(' ')).includes(q))continue;","for(const a of registry){if(di&&a.directorate!==di||type&&a.type!==type||status&&a.status!==status||q&&!E.strict([a.name,a.phone,a.phone2,a.addr].join(' ')).includes(q))continue;");
 once("cell(tr,a.addr);cell(tr,a.status==='ACTIVE'?'نشط':'غير نشط');","cell(tr,a.addr);cell(tr,a.type==='showroom'?'معرض الشركة':'وكيل');cell(tr,a.status==='ACTIVE'?'نشط':'غير نشط');");
 once("by('ga2New').addEventListener('click',()=>editAgent(null,by('ga2Filter').value));","by('ga2New').addEventListener('click',()=>editAgent(null,by('ga2Filter').value));\nby('ga2NewShowroom').addEventListener('click',()=>{if(busy||!current())return;editAgent(null,by('ga2Filter').value);by('ga2Edit_type').value='showroom';by('ga2Summary').textContent='إضافة معرض الشركة — اختر المديرية والاسم الفعلي للمنفذ';});\nfor(const id of ['ga2TypeFilter','ga2StatusFilter'])by(id).addEventListener('change',()=>{if(!busy&&view==='registry')registryView();});");
 // Existing authenticated writer, operation ID, receipt validator, journal
 // and eight-directorate selector are reused; do not create another write route.
 once("if(!confirm('تأكيد حفظ بيانات الوكيل المركزي؟'))return;","if(!confirm('تأكيد حفظ '+(agent.type==='showroom'?'معرض الشركة':'الوكيل')+' في السجل المركزي؟\\nالمديرية: '+agent.directorate+'\\nالاسم: '+agent.name+'\\nالحالة: '+(agent.status==='ACTIVE'?'نشط':'غير نشط')))return;");
 return html;
}
module.exports={enhance};
