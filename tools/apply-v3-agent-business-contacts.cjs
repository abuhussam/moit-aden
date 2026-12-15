'use strict';
// Opt-in for owner-verified PUBLIC commercial contacts only. Off by default.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const oldRow="    return {agentId:a.agentId,directorate:dir,name:a.name,revision:a.revision,status:'ACTIVE',type:a.type};";
const oldContract="  return {status:'success',enabled:true,contract:'agent-choices-v3',rows:rows};";
const newRow=[
"    var result={agentId:a.agentId,directorate:dir,name:a.name,revision:a.revision,status:'ACTIVE',type:a.type};",
"    if(publicBusinessContacts){",
"      var addr=typeof a.addr==='string'?a.addr.trim():'',phone=typeof a.phone==='string'?a.phone.trim():typeof a.phone==='number'&&Number.isSafeInteger(a.phone)&&a.phone>=0?String(a.phone):'';",
"      result.addr=addr.length<=300&&!/[\\u0000-\\u001f\\u007f]/.test(addr)?addr:'';",
"      result.phone=/^[0-9٠-٩۰-۹+ ()-]{0,30}$/.test(phone)?phone:'';",
"    }",
"    return result;"
].join('\n');
function apply(src){
 assert(!src.includes('GAS_AGENT_V3_PUBLIC_BUSINESS_CONTACTS_ENABLED'),'already patched');
 const start=src.indexOf('function gasAgentPublicChoicesV3_(ss,d) {');
 assert(start>=0,'exported V3 names projection missing');
 const end=src.indexOf('\n}',start)+2;
 assert(end>start,'projection end missing');
 const block=src.slice(start,end),nl=block.includes('\r\n')?'\r\n':'\n',normalized=block.replace(/\r\n/g,'\n');
 assert(normalized.includes("GAS_AGENT_V3_PUBLIC_CHOICES_ENABLED")&&normalized.includes("a.directorate===dir")&&normalized.includes("a.status==='ACTIVE'"),'existing authorization scope not proven');
 for(const a of [oldRow,oldContract,"  var rows=registry.rows.filter"])assert.equal(normalized.split(a).length,2,'projection anchor '+a);
 const patched=normalized.replace("  var rows=registry.rows.filter","  var publicBusinessContacts=props_().getProperty('GAS_AGENT_V3_PUBLIC_BUSINESS_CONTACTS_ENABLED')==='YES';\n  var rows=registry.rows.filter").replace(oldRow,()=>newRow).replace(oldContract,"  return {status:'success',enabled:true,contract:publicBusinessContacts?'agent-choices-v3-business':'agent-choices-v3',rows:rows};").replace(/\n/g,nl);
 const out=src.slice(0,start)+patched+src.slice(end);new Function(out);
 return out;
}
function selfTest(){
 const sample=[
 'function gasAgentPublicChoicesV3_(ss,d) {',
 "  check_(props_().getProperty('GAS_AGENT_V3_PUBLIC_CHOICES_ENABLED')==='YES','FEATURE_DISABLED');",
 "  var dir=d.directorate,registry=districtAgentRowsV1_(ss,{role:'directorate',dir:dir});",
 "  check_(registry.rows.every(function(a){return a.directorate===dir;}),'REGISTRY_SCOPE');",
 "  var rows=registry.rows.filter(function(a){return a.status==='ACTIVE';}).map(function(a){",
 oldRow,'  });',oldContract,'}'
 ].join('\n');
 let mode=false;const row={agentId:'AGT-fixture',directorate:'A',name:'fixture',revision:1,status:'ACTIVE',type:'agent',addr:'business address',phone:'770000001',phone2:'PRIVATE',notes:'PRIVATE',coverage:'PRIVATE'};
 const f=new Function('props_','check_','districtAgentRowsV1_',apply(sample)+'\nreturn gasAgentPublicChoicesV3_;')(()=>({getProperty:k=>k==='GAS_AGENT_V3_PUBLIC_CHOICES_ENABLED'||mode?'YES':'NO'}),(ok,c)=>{if(!ok)throw Error(c)},()=>({rows:[row,{...row,status:'INACTIVE'}]}));
 const r=f({}, {directorate:'A'});assert.equal(r.contract,'agent-choices-v3');assert(!('addr'in r.rows[0]));assert(!('phone'in r.rows[0]));
 mode=true;const b=f({}, {directorate:'A'});assert.equal(b.contract,'agent-choices-v3-business');assert.equal(b.rows.length,1);assert.equal(b.rows[0].addr,row.addr);assert.equal(b.rows[0].phone,row.phone);assert(!JSON.stringify(b).includes('PRIVATE'));
 row.phone=770000001;assert.equal(f({}, {directorate:'A'}).rows[0].phone,'770000001');
 row.phone='bad';row.addr='bad\naddress';assert.equal(f({}, {directorate:'A'}).rows[0].phone,'');assert.equal(f({}, {directorate:'A'}).rows[0].addr,'');
 assert.throws(()=>f({}, {directorate:'B'}),/REGISTRY_SCOPE/);console.log('PASS business contact explicit opt-in; names-only default, active scoped allowlist, invalid contact blank, no private fields');
}
module.exports={apply,selfTest};
if(require.main===module){if(process.argv[2]==='--test')selfTest();else{const [input,output]=process.argv.slice(2);assert(input&&output&&path.resolve(input)!==path.resolve(output)&&!fs.existsSync(output));fs.writeFileSync(output,apply(fs.readFileSync(input,'utf8')),{flag:'wx'});console.log('Candidate generated, not deployed; public commercial contact exposure OFF unless explicitly approved.');}}
