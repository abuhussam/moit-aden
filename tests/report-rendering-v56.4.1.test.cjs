'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
const slice=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return html.slice(i,j)};
const MoitClosure=require('../closure-v54.js'),MoitAnalytics=require('../analytics-v54.js');
const {project,qty,narrative}=new Function('MoitClosure','MoitAnalytics',slice('    function parseNumStrict(','    function parseNum(val)')+slice('    function fmtNum(val)','    // Feature 2:')+slice('      // Read-only report projection:','      function districtPdfEvidenceSize')+';return {project:districtPdfProjection,qty:districtPdfGasQty,narrative:districtPdfNarrative}')(MoitClosure,MoitAnalytics);
const blank={agent:'',loc:'',phone:'',qty:'٠',status:'صرف طبيعي',notes:'',recordId:'technical'};
const agent=i=>({agent:'وكيل '+i,loc:'عنوان',phone:'0770000000',qty:'٥٠',status:'صرف طبيعي'});
let checks=0;
function check(v,label){assert.ok(v,label);checks++;console.log('PASS '+label)}
function render(rows,{archive=false,total=null,...fields}={}){
 const snap={archive,state:{gasRows:rows,gasStation:'',logRows:[],seizRows:[],...fields},totals:{gasTotal:total}};
 const before=JSON.stringify(snap),out=project(snap);check(JSON.stringify(snap)===before,'source immutable');return out;
}
for(const n of [0,1,2,5,10,21,50]){
 const rows=[...Array.from({length:n},(_,i)=>agent(i)),...Array.from({length:21},()=>({...blank}))];
 const p=render(rows);check(p.state.gasRows.length===n,'actual rows '+n);check(n?p.gasDisplay.totalText===((n*50).toLocaleString('en-US')+' أسطوانة'):p.gasDisplay.messages[0].includes('لم يتم رصد'),'observation total '+n);
}
let p=render([{...agent(1),qty:0},{...agent(2),qty:null},{...agent(3),qty:'bad'},{status:'موقف'},{status:'تغطية مربع وكيل'},{phone:'0770000000'}]);
check(p.state.gasRows.length===6,'zero, incomplete, invalid, stopped, coverage, phone retained');
check(qty(p.state.gasRows[0])==='0'&&qty(p.state.gasRows[1])==='غير مرصود'&&qty(p.state.gasRows[2]).includes('bad'),'zero missing invalid distinct');
check(p.gasDisplay.totalLabel.includes('غير مكتملة'),'partial totals not final');
p=render([blank],{archive:true,total:0,gasStation:'محطة أخرى'});check(!p.state.gasRows.length&&!p.state.gasStation&&p.gasDisplay.messages.join(' ').includes('غير مؤكد'),'historical anonymous zeros disclosed');
p=render([],{archive:true,total:0,reportExtra:{observationStates:{gasTotal:'observedZero'}}});check(p.gasDisplay.messages[0].includes('تم تأكيد'),'confirmed no distribution');
p=render([],{archive:true,pdfGasUnavailable:true,total:0});check(p.gasDisplay.messages[0].includes('غير متاحة'),'missing archived details distinct');
p=render([agent(1)],{archive:true,total:90});check(p.gasDisplay.messages.join(' ').includes('مختلف')&&p.gasDisplay.totalText==='50 أسطوانة','conflicting declared total retained and explained');
p=render([{...blank,qty:' '},{...blank,qty:null},{...blank,qty:undefined},{...blank,qty:'۰'}]);check(p.state.gasRows.length===0,'whitespace and Arabic/Persian zero');
p=render([{...agent(1),qty:'١٬٢٣٤'},agent(1)]);check(p.state.gasRows.length===2&&p.gasDisplay.totalText==='1,284 أسطوانة','Arabic thousands and duplicate records');
p=render([],{logRows:[{status:'قيد المتابعة'},{firm:'منشأة',photos:['x']}],seizRows:[{action:'تحريز',qty:0,date:'2026-12-09'},{item:'صنف',qty:0}]});check(p.state.logRows.length===1&&p.state.seizRows.length===1,'empty dynamic tables projected only');
check(narrative('*عنوان عربي*\n**نص مهم**\n2 * 3 (رقم) <script>')==='عنوان عربي\nنص مهم\n2 * 3 (رقم) <script>','paired emphasis only; escaping stays in renderer');
const ops=fs.readFileSync('ops.html','utf8'),oa=ops.indexOf('    function buildSingleReportHtml(r)'),ob=ops.indexOf('    function exportSingleReportWord(',oa);
assert.ok(oa>=0&&ob>oa);
const build=new Function('MoitClosure','MoitAnalytics','v54SelectedSnapshot','buildKpiCardsRow','v549CatalogHtml','fmtNum','v564FxExact','escHtml',ops.slice(oa,ob)+';return buildSingleReportHtml')(MoitClosure,MoitAnalytics,()=>({}),x=>JSON.stringify(x),()=>'<p>CATALOG</p>',String,String,x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'));
const record={directorate:'المنصورة',gasRows:Array.from({length:21},()=>({...blank})),gasTotal:0,gasStation:'محطة أخرى',visitIntro:'*مقدمة*'};
const original=JSON.stringify(record),view=build(record);
check(!view.includes('محطة أخرى')&&!view.includes('<th>اسم المسوق')&&view.includes('غير مؤكد')&&view.includes('غير مرصود'),'ops individual PDF and Word exclude phantom rows');
check(JSON.stringify(record)===original,'ops source immutable');
const filled=build({...record,gasRows:[agent(1),blank],gasTotal:50,gasStation:'محطة روان'});
check(filled.includes('0770000000')&&filled.includes('وكيل 1')&&filled.includes('محطة روان')&&filled.includes('50 أسطوانة'),'ops individual report preserves agent and phone');
const absent=build({...record,gasRows:[],gasTotal:0,pdfGasUnavailable:true,missingFields:['gasTotal'],_numericStates:{gasTotal:{state:'missing',value:null}}});
check(absent.includes('تفاصيل توزيع الغاز غير متاحة')&&!absent.includes('الإجمالي المحفوظ في المصدر: 0'),'ops normalized missing total never becomes declared zero');

// Partial or absent source details must never become a certified final total.
const shared=(rows,opts)=>MoitClosure.reportGasProjection(rows,opts,MoitAnalytics.number);
let incomplete=shared([agent(1)],{historical:true,unavailable:true,declared:100});
check(incomplete.rows.length===1&&incomplete.totalText==='50 أسطوانة'&&incomplete.value===null&&!incomplete.complete&&incomplete.messages.join(' ').includes('غير مكتملة'),'partial unavailable source retains observed detail but refuses final total');
incomplete=shared(undefined,{historical:true,declared:0});
check(incomplete.value===null&&incomplete.messages[0].includes('غير متاحة'),'absent source differs from empty observed collection');
incomplete=shared([agent(1)],{zeroConfirmed:true});
check(!incomplete.confirmed&&!incomplete.complete&&incomplete.value===null&&incomplete.messages.join(' ').includes('يتعارض'),'contradictory zero confirmation cannot certify positive rows');
check(shared([],{zeroConfirmed:true}).value===0,'explicit empty zero remains valid');
check(shared([{...agent(1),qty:0}],{zeroConfirmed:true}).value===0,'identified zero remains valid');
const partialOps=build({...record,gasRows:[agent(1)],gasTotal:100,pdfGasUnavailable:true});
check(partialOps.includes('غير مكتملة')&&partialOps.includes('50 أسطوانة')&&partialOps.includes('100 أسطوانة'),'ops partial details and declared source total visible separately');

console.log('REPORT_RENDERING_ASSERTIONS='+checks);
