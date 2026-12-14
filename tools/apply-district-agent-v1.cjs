'use strict';
const fs=require('node:fs'),path=require('node:path');
const patch=fs.readFileSync(path.join(__dirname,'../backend-patches/district-agent-v1.gs'),'utf8');
function apply(source){
 if(source.includes('function districtAgentUpsertV1_('))throw Error('Patch already applied; inspect the source');
 for(const helper of ['v54AgentSheet_','v54AgentRead_','auth_','dir_','schema_','computePayloadHash_','verifyWrittenRow_','create_','rows_','write_','headers_','id_','props_','stable_','dict_','digits_','now_','newId_','ensureRow_','ensureCols_','out_','check_'])if(!new RegExp('function\\s+'+helper+'\\s*\\(').test(source))throw Error('Missing production helper '+helper);
 const dispatch=/if\s*\(a\s*===\s*['"]admin_agent_upsert['"]\)\s*(?:\{\s*)?return\s+out_\(v54AgentUpsert_\(ss,\s*d,\s*s\)\);/g;
 const matches=[...source.matchAll(dispatch)];if(matches.length!==1)throw Error('Unknown or duplicate agent dispatch');
 const authAt=source.lastIndexOf('auth_(d)',matches[0].index),lockAt=source.lastIndexOf('lock.tryLock(',matches[0].index);
 if(authAt<0||lockAt<0||lockAt>authAt)throw Error('Existing lock/auth order not established');
 const read=/if\s*\(a\s*===\s*['"]agent_registry_read['"]\)\s*\{[\s\S]*?return\s+out_\(Object\.assign\(\{\s*status:\s*['"]success['"]\s*\},\s*registry\)\);\s*\}/g;
 if([...source.matchAll(read)].length!==1)throw Error('Unknown agent registry read contract');
 source=source.replace(read,block=>{
  if(!/v54AgentRead_\(ss,\s*s\)/.test(block)||!/phone:\s*o\.phone,\s*type:/.test(block))throw Error('Unknown agent projection');
  return block.replace(/v54AgentRead_\(ss,\s*s\)/,'districtAgentRowsV1_(ss,s)').replace(/phone:\s*o\.phone,\s*type:/,'phone: o.phone, phone2: o.phone2, notes: o.notes, coverage: o.coverage, type:').replace(/return\s+out_\(Object\.assign\(/,"if (districtAgentWriteEnabledV1_(ss,s)) registry.districtWriteContract='district-agent-v1';\n        return out_(Object.assign(");});
 source=source.replace(dispatch,m=>"if (a === 'district_agent_upsert_v1') return out_(districtAgentUpsertV1_(ss,d,s));\n    "+m);
 return source+'\n\n'+patch+'\n';
}
module.exports={apply};
if(require.main===module){const [input,output]=process.argv.slice(2);if(!input||!output||path.resolve(input)===path.resolve(output)||fs.existsSync(output))throw Error('Usage: node tools/apply-district-agent-v1.cjs Code.gs Code.patched.gs (new output only)');const result=apply(fs.readFileSync(input,'utf8'));new (require('node:vm').Script)(result);fs.writeFileSync(output,result,{flag:'wx'});console.log('Generated candidate only; no deployment or source overwrite');}
