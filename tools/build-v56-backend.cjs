'use strict';
// Private source input only; never commit the generated GAS or its configuration.
const previous=require('./build-v55.3.3-clean-backend.cjs');
function patch(source){
 let s=previous.patch(source).source,changes=0;
 const replace=(a,b)=>{if(s.split(a).length!==2)throw Error('V56_ANCHOR_MISMATCH:'+a.slice(0,100));s=s.replace(a,()=>b);changes++;};
 replace("row رقم الصف المطبوع إن وجد وإلا null. لا تضف صف الإجمالي إلى rows.","row الرقم المطبوع للمسوق كما هو حتى إن تكرر أو خرج عن التسلسل، وإلا null. لا تخمّن الرقم. declaredTotal الإجمالي المطبوع منفصلاً أو null عند غيابه؛ لا تحسبه من الصفوف ولا تغير الكميات لتطابقه. احتفظ بكل الصفوف الناقصة والموقوفة. لا تضف صف الإجمالي إلى rows.");
 replace('\\"rows\\":[{\\"agent\\":\\"اسم الوكيل التجاري\\"','\\"declaredTotal\\":null,\\"rows\\":[{\\"agent\\":\\"اسم الوكيل التجاري\\"');
 replace("noData: noData, rows: arr(obj({ agent: str(200), loc: str(240, true), phone: str(80, true)","noData: noData, declaredTotal: num(true,0), rows: arr(obj({ agent: str(200,true), loc: str(240, true), phone: str(80, true)");
 replace("v.rows.every(function (r) { return nonblank(r.agent) && uniqueRow(r); });","v.rows.every(function (r) { return r.agent===null || typeof r.agent==='string'; });");
 replace("var quotaKind=v5533QuotaKind_(body), info = { retryAfterMs: ai542RetryInfo_(res, body), daily: ai542IsDaily_(body), quotaKind:quotaKind };","var quotaKind=v5533QuotaKind_(body), info = { retryAfterMs: ai542RetryInfo_(res, body), daily: quotaKind==='daily', quotaKind:quotaKind };");
 replace("if (code === 'QUOTA_EXCEEDED' && !v5533RecordBlock_(st,req,id,extra,now)) {\n        st.blockedUntil = Math.max(st.blockedUntil, now + (extra.retryAfterMs || 60000));\n        if (extra.daily)\n            st.blockedDay = st.day;\n        st.parallel = 1;\n    }","if (code === 'QUOTA_EXCEEDED') {\n        var isolated=v5533RecordBlock_(st,req,id,extra,now);\n        extra.quotaSource=isolated?(extra.daily?'PROVIDER_PROJECT_DAILY':'PROVIDER_PROJECT_BACKOFF'):(extra.daily?'PROVIDER_OR_LEGACY_GLOBAL_DAILY':'PROVIDER_UNCLASSIFIED_REJECTION');\n        if(!isolated){\n            st.blockedUntil = Math.max(st.blockedUntil, now + (extra.retryAfterMs || 60000));\n            if (extra.daily) st.blockedDay = st.day;\n            st.parallel = 1;\n        }\n    }");
 replace("quotaSource:quotaKind?'PROVIDER_PROJECT_REJECTION':'PROVIDER_UNCLASSIFIED_REJECTION', retrySafe:false","quotaSource:info.quotaSource||'PROVIDER_UNCLASSIFIED_REJECTION', retrySafe:false");
 replace("return ai542Blocked_(st,now)||(st.daily>=lim.rpd?{code:'QUOTA_DAILY',retryAfterMs:null,quotaSource:'LOCAL_GLOBAL_DAILY'}:null)||v55ProjectBlock_(st,p,0,now);","return ai542Blocked_(st,now)||v55ProjectBlock_(st,p,0,now)||(st.daily>=lim.rpd?{code:'QUOTA_DAILY',retryAfterMs:null,quotaSource:'LOCAL_GLOBAL_DAILY'}:null);");
 s=s.replaceAll("v55.3.3-clean-document-core","v56.0-source-quota-core");
 s+="\nfunction preflightV56ReadOnly(){return preflightV5533CleanReadOnly();}\n";
 new Function(s);
 return {source:s,changes};
}
module.exports={patch};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),a=process.argv[2],b=process.argv[3];
 if(!a||!b||path.resolve(a)===path.resolve(b))throw Error('Usage: node build-v56-backend.cjs PRIVATE_V556.txt PRIVATE_V56.gs');
 const result=patch(fs.readFileSync(a,'utf8'));fs.writeFileSync(b,result.source,{encoding:'utf8',flag:'wx'});
 console.log('Full private candidate: '+result.changes+' additional anchored changes; zero provider calls.');
}
