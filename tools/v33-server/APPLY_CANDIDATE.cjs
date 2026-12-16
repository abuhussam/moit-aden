'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const BASE='2137d5b551541f616ba026940625a47825fcf1bcba00c824b1aba623c173d362';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function apply(raw,patch){assert.equal(sha(raw),BASE,'base differs from supplied owner-attested script');let s=raw.toString('utf8');const nl=s.includes('\r\n')?'\r\n':'\n';
function once(a,b){a=a.replace(/\n/g,nl);b=b.replace(/\n/g,nl);assert.equal(s.split(a).length,2,'source anchor '+a.slice(0,120));s=s.replace(a,()=>b);}
assert(!s.includes('function v33GasPatch_'),'already patched');
once("    if(a==='admin_section_read')return out_(v562AdminSectionRead_(ss,d,s));","    if(a==='gas_section_read_v33')return out_(v33GasRead_(ss,d,s));\n    if(a==='gas_section_patch_v33')return out_(v33GasPatch_(ss,d,s));\n    if(a==='admin_section_read')return out_(v562AdminSectionRead_(ss,d,s));");
// Keep legacy admin writes available before collaborative use; after a
// section is marked collaborative, require the scoped editor for ALL gas
// writes, including admin imports, until they adopt the same change contract.
// Old price/FX paths remain available. No silent stale metadata.
once("var hash=computePayloadHash_(c),old=reportRow_(ss,dir,dt),j=jFind_(ss,op),isNewOp=!j;","var hash=computePayloadHash_(c),old=reportRow_(ss,dir,dt),j=jFind_(ss,op),isNewOp=!j;\n if(section==='gas'&&old&&dict_(json_(old.r[26]||{},'object','extraDataJson').gasSectionV33)&&!j)fail_('GAS_COLLAB_REQUIRED','كشف الغاز مرتبط بمسار التعديل المشترك؛ استخدم محرر الغاز المحمي');");
once("if(!gasOnly&&old){\n            var trustedExtra=json_(old.r[26]||{},'object','extraDataJson');\n            if(dict_(trustedExtra.opsGasAuthority)&&s.role!=='admin'){","if(old){\n            var trustedExtra=json_(old.r[26]||{},'object','extraDataJson');\n            if(gasOnly&&dict_(trustedExtra.gasSectionV33))fail_('GAS_COLLAB_REQUIRED','استخدم محرر الغاز المشترك');\n            if(!gasOnly&&(dict_(trustedExtra.gasSectionV33)||dict_(trustedExtra.opsGasAuthority)&&s.role!=='admin')){");
once("        delete safeExtra.opsGasAuthority;\n        if(dict_(trusted.opsGasAuthority)){\n            safeExtra.opsGasAuthority=trusted.opsGasAuthority;\n            if(s.role!=='admin'){","        delete safeExtra.opsGasAuthority;\n        delete safeExtra.gasSectionV33;\n        if(dict_(trusted.gasSectionV33))safeExtra.gasSectionV33=trusted.gasSectionV33;\n        if(dict_(trusted.opsGasAuthority))safeExtra.opsGasAuthority=trusted.opsGasAuthority;\n        if(dict_(trusted.opsGasAuthority)||dict_(trusted.gasSectionV33)){\n            if(s.role!=='admin'||dict_(trusted.gasSectionV33)){");
// Existing protected upsert compares the business content and then restores
// trusted rows (including identities). For a new collaborative section,
// additionally reject an explicitly supplied conflicting row identity.
once("stable_(v562GasCore_(canonical.gasRows))===stable_(v562GasCore_(old.r[21]||[])),'ADMIN_GAS_AUTHORITATIVE'","stable_(v562GasCore_(canonical.gasRows))===stable_(v562GasCore_(old.r[21]||[]))&&(!dict_(trustedExtra.gasSectionV33)||v33GasCompatibleIdentities_(canonical.gasRows,gas_(old.r[21]||[]))),'ADMIN_GAS_AUTHORITATIVE'");
s+=nl+patch.replace(/\r?\n/g,nl)+nl;
new vm.Script(s);return s;}
if(require.main===module){const [base,out]=process.argv.slice(2);if(!base||!out||path.resolve(base)===path.resolve(out))throw Error('usage: node APPLY_CANDIDATE.cjs original.gs candidate.gs (different paths)');const raw=fs.readFileSync(base),patch=fs.readFileSync(path.join(__dirname,'v33-gas-collaboration.gs'),'utf8');const candidate=apply(raw,patch);fs.writeFileSync(out,candidate,{flag:'wx'});console.log(JSON.stringify({baseSha256:sha(raw),candidateSha256:sha(Buffer.from(candidate)),bytes:Buffer.byteLength(candidate),deployment:false,flag:'MOIT_V33_GAS_COLLAB_ENABLED defaults disabled',warning:'RC_WITH_BLOCKERS: isolated native GAS, field acceptance and owner approval required'}));}
module.exports={apply,BASE};
