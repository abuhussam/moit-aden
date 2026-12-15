'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const sha=process.env.MOIT_QUALIFIED_SOURCE_SHA,reportOnly=process.argv.includes('--audit');
assert(/^[0-9a-f]{40}$/.test(sha||''),'explicit qualified source SHA required');
const m=JSON.parse(fs.readFileSync(process.env.MOIT_ACCEPTANCE_LEDGER||'docs/engineering/smart-agent-sync-unified-storage/acceptance-results.json','utf8'));
const root=path.resolve(process.env.MOIT_EVIDENCE_ROOT||'qualification-evidence'),issues=[];
const requireGate=(ok,msg)=>{if(!ok)issues.push(msg);};
function ids(rows,prefix,n){assert(Array.isArray(rows)&&rows.length===n,prefix+' count');for(let i=1;i<=n;i++){const id=prefix+String(i).padStart(2,'0');assert.equal(rows.filter(x=>x.id===id).length,1,id+' missing/duplicate');}}
ids(m.results,'A',76);ids(m.mandatoryScenarios,'S',9);
const counts=Object.fromEntries(['PASS','FAIL','BLOCKED','NOT_RUN'].map(s=>[s,m.results.filter(r=>r.status===s).length]));
assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),76,'unknown status');assert.deepEqual(m.counts,counts,'incorrect counts');
// Evidence must be an actual local retained artifact, not a URL or checkbox.
// A collector must independently obtain run/job status and file digest; the
// verifier is fail-closed when those materials are unavailable.
function evidence(e){
 if(!e||typeof e!=='object'||e.sourceSha!==sha||!Number.isSafeInteger(e.runId)||e.runId<1||!Number.isSafeInteger(e.jobId)||e.jobId<1||e.jobConclusion!=='success'||typeof e.file!=='string'||!/^[a-f0-9]{64}$/.test(e.sha256||''))return false;
 const p=path.resolve(root,e.file);if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile())return false;
 if(!fs.realpathSync(p).startsWith(fs.realpathSync(root)+path.sep))return false;
 return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')===e.sha256;
}
for(const r of m.results){
 if(['A63','A64'].includes(r.id)&&r.status==='BLOCKED'){requireGate(!!r.blocker,r.id+' missing field blocker');continue;}
 requireGate(r.status==='PASS'&&r.commitSha===sha&&Array.isArray(r.evidence)&&r.evidence.length>0&&r.evidence.every(evidence),r.id+' incomplete or unverified evidence');
}
for(const s of m.mandatoryScenarios)requireGate(s.status==='PASS'&&s.commitSha===sha&&s.evidence?.length&&s.evidence.every(evidence),s.id+' incomplete or unverified evidence');
const runs=m.performanceRepeatability?.runs||[];
requireGate(m.performanceRepeatability?.sourceSha===sha&&runs.length>=3&&new Set(runs.map(x=>x.runId)).size===runs.length&&runs.every(x=>x.passed===true&&x.ciComplete===true&&x.allSixGates===true&&x.cpu4P95?.length===3&&x.cpu4P95.every(v=>Number.isFinite(v)&&v>=0&&v<=500)&&x.evidence?.length&&x.evidence.every(evidence)),'three distinct completed same-source CI runs and raw evidence required');
const visual=m.cutoverVisual;
requireGate(visual?.sourceSha===sha&&visual.passed===true&&[360,390,412,768,1366].every(width=>['chromium','firefox'].every(browser=>visual.captures?.some(x=>x.width===width&&x.browser===browser&&x.reviewed===true&&evidence(x.evidence)))),'reviewed five-width cutover captures required on both browsers');
const report={sourceSha:sha,ledgerSource:m.currentCandidate,counts,status:issues.length?'RC_WITH_BLOCKERS':'FIELD_READY',issues,productionApproved:false};
console.log(JSON.stringify(report,null,2));if(process.env.MOIT_GATE_REPORT)fs.writeFileSync(process.env.MOIT_GATE_REPORT,JSON.stringify(report,null,2)+'\n');
if(!reportOnly&&issues.length)process.exitCode=1;
