'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('ops.html','utf8');
let parsed=0;for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){if(/\bsrc\s*=/.test(m[1])||/\btype\s*=\s*["'](?:application\/json|module)/.test(m[1]))continue;if(m[2].trim()){Function(m[2]);parsed++;}}
assert.ok(parsed>0);
const segment=html.slice(html.indexOf('    function opsAdminError('),html.indexOf('    async function opsAdminRequest('));
const {opsPinStatusMap:p,opsKeySnapshot:k,opsAdminMessage:e}=Function(segment+'\nreturn {opsPinStatusMap,opsKeySnapshot,opsAdminMessage};')();
assert.deepEqual(p({a:'CONFIGURED',b:'',c:'8765'},['a','b','c','d']),{a:'configured',b:'unset',c:'unknown',d:'unknown'});
assert.throws(()=>p(null,[]));assert.equal(k({keys:[],count:0}).count,0);
assert.equal(k({keys:[{idx:0,masked:'••••abcd'}],count:1}).keys[0].masked,'••••abcd');
assert.equal(k({keys:[{idx:0,masked:'••••abcd',enabled:true,keyRef:'ref_1'}],count:1}).keys[0].keyRef,'ref_1');
assert.throws(()=>k({keys:[],count:1}));assert.throws(()=>k({keys:[{idx:0,masked:'AIzaSyntheticFullSecret'}],count:1}));assert.throws(()=>k({keys:[{idx:0,masked:'••••a'},{idx:0,masked:'••••b'}],count:2}));
assert.equal(k({keys:[{idx:0,masked:'••••a',keyRef:'AIzaSyntheticFullSecret'}],count:1}).keys[0].keyRef,undefined);
assert.equal(k({keys:[],count:0,activeModel:'AIzaSyntheticFullSecret'}).model,null);
assert.match(e({code:'UNKNOWN_ACTION'}),/غير متاحة/);assert.doesNotMatch(e({message:'AIzaSyntheticFullSecret'}),/AIza/);
console.log('v54.7.4 contract PASS; parsed scripts:',parsed);
