'use strict';
// Generates a NEW candidate from the actual exported Apps Script source.
// No deployment, no schema change, no write route changes, default-disabled.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const helper=String.raw`
function gasAgentPublicChoicesV3_(ss,d) {
  check_(props_().getProperty('GAS_AGENT_V3_PUBLIC_CHOICES_ENABLED')==='YES','FEATURE_DISABLED','قائمة الأسماء العامة غير مفعلة');
  check_(d&&Object.keys(d).every(function(k){return k==='action'||k==='directorate';}),'VALIDATION_ERROR','طلب غير صالح');
  var dir=dir_(d.directorate);
  check_(dir===d.directorate&&['صيرة (كريتر)','خور مكسر','المعلا','التواهي','الشيخ عثمان','المنصورة','دار سعد','البريقة'].includes(dir),'VALIDATION_ERROR','مديرية غير صالحة');
  schema_(ss);
  check_(gasAgentV2Enabled_(ss),'FEATURE_DISABLED','السجل المركزي غير مفعل');
  var registry=districtAgentRowsV1_(ss,{role:'directorate',dir:dir});
  check_(registry&&registry.enabled===true&&Array.isArray(registry.rows),'REGISTRY_UNAVAILABLE','السجل غير متاح');
  check_(registry.rows.every(function(a){return a&&a.directorate===dir;}),'REGISTRY_SCOPE','نطاق السجل غير صالح');
  var rows=registry.rows.filter(function(a){return a.status==='ACTIVE';}).map(function(a){
    check_(typeof a.agentId==='string'&&a.agentId&&typeof a.name==='string'&&a.name.trim()&&Number.isSafeInteger(a.revision)&&a.revision>0&&['agent','showroom'].includes(a.type),'REGISTRY_IDENTITY','هوية غير صالحة');
    return {agentId:a.agentId,directorate:dir,name:a.name,revision:a.revision,status:'ACTIVE',type:a.type};
  });
  check_(new Set(rows.map(function(a){return a.agentId;})).size===rows.length,'REGISTRY_IDENTITY','تكرار معرف مركزي');
  return {status:'success',enabled:true,contract:'agent-choices-v3',rows:rows};
}
`;
function apply(src){
 for(const h of ['doPost','getSS_','gasAgentV2Enabled_','districtAgentRowsV1_','auth_','out_','check_','dir_','props_','schema_'])assert(new RegExp('function\\s+'+h+'\\s*\\(').test(src),'missing actual source helper '+h);
 assert(!src.includes('function gasAgentPublicChoicesV3_('),'already patched');
 const auth='var s = auth_(d);',read="if (a === 'agent_registry_read') {",at=src.indexOf(auth),post=src.indexOf('function doPost('),lock=src.lastIndexOf('held = lock.tryLock(',at);
 assert.equal(src.split(auth).length,2,'auth anchor ambiguous');
 assert(post>=0&&lock>post&&lock<at&&src.indexOf(read,at)>at,'unproven dispatcher lock/auth anchors');
 // Reject rather than guessing at lock or actual deployed source layout.
 const block=src.slice(lock,at);
 const end=src.indexOf('function preflightV54ReadOnly()',at);
 assert(end>at,'dispatcher end missing');
 const gate=/lock = LockService\.getScriptLock\(\);\s*held = lock\.tryLock\(25000\);\s*check_\(held, 'SERVER_BUSY', 'الخادم مشغول؛ أعد نفس العملية'\);/g;
 assert([...src.slice(post,at).matchAll(gate)].length===1,'actual lock acquisition guard missing');
 assert(/finally\s*\{\s*if\s*\(\s*held\s*\)\s*lock\.releaseLock\(\);\s*\}\s*\}/.test(src.slice(at,end)),'lock release guard missing');
 const nl=src.includes('\r\n')?'\r\n':'\n',insert="if (a === 'agent_registry_choices_v3') return out_(gasAgentPublicChoicesV3_(getSS_(),d));"+nl+"    ",suffix=nl+helper.replace(/\n/g,nl);
 const out=src.replace(auth,()=>insert+auth)+suffix;
 assert.equal(out.slice(0,-suffix.length).replace(insert+auth,auth),src,'original source changed');
 new Function(out);
 return out;
}
function selfTest(){
 const rows=[{directorate:'الشيخ عثمان',agentId:'A',revision:1,name:'اختبار',status:'ACTIVE',type:'agent',phone:'PRIVATE',phone2:'PRIVATE',addr:'PRIVATE',notes:'PRIVATE',coverage:'PRIVATE'},{directorate:'الشيخ عثمان',agentId:'B',revision:1,name:'غير نشط',status:'INACTIVE',type:'agent'}];
 let enabled=true;
 const f=new Function('props_','dir_','gasAgentV2Enabled_','districtAgentRowsV1_','check_','schema_',helper+'\nreturn gasAgentPublicChoicesV3_;')(()=>({getProperty:()=>enabled?'YES':'NO'}),x=>x,()=>true,()=>({enabled:true,rows}),(v,c)=>{if(!v)throw Error(c)},()=>{});
 const req={action:'agent_registry_choices_v3',directorate:'الشيخ عثمان'},result=f({},req);
 assert.deepEqual(result.rows,[{agentId:'A',directorate:'الشيخ عثمان',name:'اختبار',revision:1,status:'ACTIVE',type:'agent'}]);
 assert(!JSON.stringify(result).includes('PRIVATE'));assert.throws(()=>f({},{...req,sessionToken:'x'}),/VALIDATION_ERROR/);
 assert.throws(()=>f({},{...req,directorate:'المعلا'}),/REGISTRY_SCOPE/);
 enabled=false;assert.throws(()=>f({},req),/FEATURE_DISABLED/);
 console.log('PASS public choices scope, default flag, no private fields or inactive agents');
}
module.exports={apply,selfTest};
if(require.main===module){if(process.argv[2]==='--test')selfTest();else{const [input,output]=process.argv.slice(2);assert(input&&output&&path.resolve(input)!==path.resolve(output)&&!fs.existsSync(output),'Usage: node APPLY_GAS_CHOICES.cjs EXPORTED_CURRENT.gs NEW_CANDIDATE.gs');fs.writeFileSync(output,apply(fs.readFileSync(input,'utf8')),{flag:'wx'});console.log('Candidate generated; not deployed. Owner must approve public names and enable the server flag.');}}
