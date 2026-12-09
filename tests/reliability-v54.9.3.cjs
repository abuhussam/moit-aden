'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const O=fs.readFileSync('ops.html','utf8'),S=fs.readFileSync('sw.js','utf8'),U=fs.readFileSync('auto-update-v54.js','utf8');
const start=O.indexOf('    function opsAdminRetryDelay('),end=O.indexOf('    function opsAdminDiagRender(',start);
const delay=Function(O.slice(start,end)+'\nreturn opsAdminRetryDelay')();
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};
for(const [e,read,budget,expected] of [[{code:'SERVER_BUSY',retryAfterMs:500},true,25000,625],[{code:'SERVER_BUSY',retryAfterMs:0},true,25000,375],[{code:'SERVER_BUSY',retryAfterMs:500},false,25000,null],[{code:'SERVER_BUSY',retryAfterMs:25000},true,25000,null],[{code:'SERVER_BUSY'},true,25000,null],[{code:'TIMEOUT'},true,25000,null],[{code:'NETWORK_ERROR'},true,25000,null],[{code:'QUOTA_EXCEEDED',retryAfterMs:0},true,25000,null]])ok(delay(e,read,budget,()=>.5)===expected,'bounded read retry '+JSON.stringify(e));
ok(!S.includes('signal:AbortSignal.timeout('),'portable timeout');
ok(!/localStorage|indexedDB/.test(U)&&U.includes('window.moitPrepareMandatoryUpdate(remote)!==true')&&U.includes('MOIT_MANDATORY_RELOAD_V1')&&U.includes('location.reload()'),'verified mandatory reload is gated; no destructive mutation of durable user storage');
ok(S.includes('MOIT_VERIFY_BUILD')&&U.includes('MOIT_VERIFY_BUILD'),'explicit recovery handshake');
ok(O.includes('UNKNOWN_OUTCOME')&&O.includes('opsAdminDiagnostics'),'read-only telemetry and uncertain writes');
ok(O.includes("result.state==='ready'&&result.current!==result.remote"),'explicit new-tab only');
for(const code of [S,U]){new Function(code);checks++;}
for(const m of O.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){if(!/\bsrc\s*=/.test(m[1])&&!/\btype\s*=\s*["'](?:application\/json|module)/.test(m[1])&&m[2].trim()){new Function(m[2]);checks++;}}
console.log('RELIABILITY_ASSERTIONS='+checks);
