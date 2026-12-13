'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const marker=/\/\/ BEGIN P1_DRAFT_RESCUE_EXPORT:[^\n]*\n([\s\S]*?)\/\/ END P1_DRAFT_RESCUE_EXPORT/;
const m=html.match(marker);assert(m,'rescue source present');
const sandbox={};vm.runInNewContext(m[1]+'\nthis.rescue=collectP1DraftRescue;',sandbox);
const rescue=sandbox.rescue;
const prefix='moit_v567_scoped_draft_v1_',legacy='moit_aden_last_saved_report_v2';
function storage(entries){const map=new Map(entries);return {get length(){return map.size;},key:i=>Array.from(map.keys())[i]??null,getItem:k=>map.get(k)??null,setItem(){throw Object.assign(Error('fixture full'),{name:'QuotaExceededError'});},removeItem(){throw Error('no deletion allowed');}};}
const entries=Array.from({length:866},(_,i)=>[prefix+'dir|2026-12-13|legacy-'+i,JSON.stringify({i,payload:'x'.repeat(5700)})]);
entries.push([legacy,'{"pointer":1}'],['MOIT_DIR_AUTODRAFT_V40','malformed raw'],['moit_aden_saved_history_v1','[]'],['private-api-key','do not export']);
const live={directorate:'التواهي',visitDate:'2026-12-13',prices:{a:0,b:null,c:''},gasRows:[],logRows:[],seizRows:[]};
const backup=rescue({collect:()=>live,getLocal:()=>storage(entries),getSession:()=>storage([['MOIT_MANDATORY_DISTRICT_DRAFT_V1','handoff']]),pending:['pending raw']});
assert.equal(backup.records.length,872);assert.equal(backup.errors.length,0);
for(const [key,raw] of entries.slice(0,866))assert(backup.records.some(r=>r.key===key&&r.raw===raw));
assert.deepEqual(JSON.parse(backup.records.find(r=>r.source==='live').raw),live);
assert(backup.records.some(r=>r.raw==='malformed raw'));assert(!backup.records.some(r=>r.key==='private-api-key'));
assert.equal(backup.manifest.outboxIncluded,false);
console.log('PASS P1-E01/E02 866 exact records; live/pending/history/V40/session; allowlist; zero writes',backup.manifest.estimatedBytes);
const blocked=rescue({collect:()=>live,getLocal:()=>{throw Object.assign(Error('blocked'),{name:'SecurityError'});},getSession:()=>{throw Error('blocked');},pending:['pending']});
assert.equal(blocked.records.length,2);assert.equal(blocked.errors.length,2);assert.equal(blocked.manifest.completeForListedSources,false);
console.log('PASS P1-E03 storage getters unavailable: live and pending still captured');
const broken=rescue({collect:()=>{throw Error('bad form');},getLocal:()=>storage([[legacy,'raw']]),getSession:()=>storage([]),pending:[]});
assert.equal(broken.records.length,1);assert.equal(broken.errors[0].source,'live');assert.equal(broken.manifest.completeForListedSources,false);
console.log('PASS P1-E04 incomplete export marked, readable raw preserved');
// Exact source functions from the branch reproduce the legacy event race in a deterministic fixture.
// The writer overwrites its scoped snapshot before another document handles the old pointer event.
const section=html.slice(html.indexOf('      function findScopedDraftForRaw'),html.indexOf('      function markDraftConflict'));
assert(section.includes('legacy-'));
let sequence=0;const map=new Map();
const localStorage={get length(){return map.size;},key:i=>Array.from(map.keys())[i]??null,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
const ctx={localStorage,sessionStorage:{getItem:()=>null},draftPrefix:prefix,draftWriter:'receiver',draftKeyFor:s=>s?.directorate?prefix+encodeURIComponent(s.directorate)+'|'+s.visitDate+'|receiver':null,draftScope:s=>JSON.stringify([s.directorate,s.visitDate]),draftContent:s=>{const {_savedAt,_savedAtIso,...rest}=s;return JSON.stringify(rest);},moitUUID:()=>String(++sequence)};
vm.runInNewContext(section+'\nthis.preserve=preserveLegacyDraft;',ctx);
const writer=prefix+encodeURIComponent('التواهي')+'|2026-12-13|writer';
const snapshots=Array.from({length:867},(_,i)=>JSON.stringify({...live,prices:{a:i},_savedAtIso:new Date(1700000000000+i).toISOString()}));
for(let i=0;i<866;i++){map.set(writer,snapshots[i+1]);ctx.preserve(snapshots[i]);}
assert.equal([...map.keys()].filter(k=>k.includes('|legacy-')).length,866);
ctx.preserve(snapshots[0]);assert.equal([...map.keys()].filter(k=>k.includes('|legacy-')).length,866);
console.log('PASS P1-E05 root-cause mechanism: delayed pointer events generate 866 distinct legacy copies; exact replay deduped');
assert(html.includes('drafts.slice(shown,shown+40)'));
assert(html.includes('draftContent(legacy)===draftContent(currentState)'));
console.log('PASS P1-E06 bounded rendering and identical-pointer containment source gates');
