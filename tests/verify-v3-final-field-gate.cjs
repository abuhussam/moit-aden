'use strict';
// Run only for the intended final field candidate. This guard never changes
// UI activation or certifies results by itself. It refuses missing evidence.
const fs=require('node:fs'),assert=require('node:assert/strict');
const sha=process.env.MOIT_QUALIFIED_SOURCE_SHA;
assert(/^[0-9a-f]{40}$/.test(sha||''),'explicit qualified source SHA required');
const m=JSON.parse(fs.readFileSync('docs/engineering/smart-agent-sync-unified-storage/acceptance-results.json','utf8'));
const ids=Array.from({length:76},(_,i)=>'A'+String(i+1).padStart(2,'0'));
assert.equal(m.results.length,76);
for(const id of ids){
 const rows=m.results.filter(x=>x.id===id);assert.equal(rows.length,1,id+' missing/duplicate');
 const r=rows[0];
 if(['A63','A64'].includes(id)&&r.status==='BLOCKED'){assert(r.blocker,id+' needs explicit field blocker');continue;}
 assert(r.status==='PASS'&&r.commitSha===sha&&Array.isArray(r.evidence)&&r.evidence.length>0,id+' not qualified for requested source');
}
assert.equal(m.mandatoryScenarios.length,9);
for(const s of m.mandatoryScenarios)assert(s.status==='PASS'&&s.commitSha===sha&&s.evidence?.length,s.id+' not qualified');
assert(m.performanceRepeatability?.sourceSha===sha&&m.performanceRepeatability?.runs?.length>=3&&m.performanceRepeatability.runs.every(x=>x.passed===true&&x.cpu4P95?.length>=3&&x.cpu4P95.every(v=>Number.isFinite(v)&&v<=500)),'three complete passing benchmark runs required');
assert(m.cutoverVisual?.sourceSha===sha&&m.cutoverVisual?.passed===true,'cutover UI evidence required');
console.log('Field candidate evidence ledger gate passed; actual field A63/A64 remain separate.');
