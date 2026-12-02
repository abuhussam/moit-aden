'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const src=fs.readFileSync('ops.html','utf8'),start=src.indexOf('    function opsGeminiQuotaGauge542('),end=src.indexOf('    function opsGeminiMonitorState542(',start);
const gauge=Function(src.slice(start,end)+'\nreturn opsGeminiQuotaGauge542')();
let checks=0;const ok=(v,l)=>{assert.ok(v,l);checks++};
for(const [u,l,expected] of [[0,20,[0,20,0,'green']],[11,20,[55,9,0,'green']],[12,20,[60,8,0,'amber']],[16,20,[80,4,0,'amber']],[17,20,[85,3,0,'red']],[20,20,[100,0,0,'red']],[34,20,[170,0,14,'red']]]){const g=gauge(u,l);ok(g.known&&Math.abs(g.pct-expected[0])<1e-9&&g.remaining===expected[1]&&g.over===expected[2]&&g.tone===expected[3]&&Math.abs(g.fill-Math.min(100,expected[0]))<1e-9,'exact local quota '+u+'/'+l);}
for(const [u,l] of [[null,20],[undefined,20],[0,null],[0,0],[1,0],[-1,20],[1,-1],[1.5,20],[1,2.5],['1',20],[1,'20'],[NaN,20],[Infinity,20],[Number.MAX_SAFE_INTEGER+1,20]])ok(gauge(u,l).known===false,'unknown/invalid quota');
ok(gauge(Number.MAX_SAFE_INTEGER,1).fill===100,'large valid observation bounded');
for(const m of src.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){if(!/\bsrc\s*=/.test(m[1])&&!/\btype\s*=\s*["'](?:application\/json|module)/.test(m[1])&&m[2].trim()){new Function(m[2]);checks++;}}
console.log('QUOTA_INTELLIGENCE_ASSERTIONS='+checks);
