'use strict';
// Production-shaped V3.3 build: no loopback proxy, no field ZIP files.
// The existing IndexedDB primary cutover and retirement gates are unchanged.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {previewHosting}=require('./build-v3-cloud-field.cjs');
const display=require('./v33-report-display.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const sri=b=>crypto.createHash('sha256').update(b).digest('base64');
function build(dir){
 const read=n=>fs.readFileSync(path.join(dir,n));
 const old=JSON.parse(read('moit-build.json'));
 assert(/^[a-f0-9]{16}$/.test(old.id),'base generation missing');
 const expected=Object.keys(old.files).sort();
 assert.deepEqual(fs.readdirSync(dir).sort(),[...expected,'moit-build.json','sw.js'].sort(),'unexpected hosting files');
 for(const n of expected)assert.equal(sha(read(n)),old.files[n],'base asset mismatch '+n);
 const originalHybrid=read('hybrid-v54.js'),originalAnalytics=read('analytics-v54.js'),originalClosure=read('closure-v54.js');
 const gasQuality=require('./v33-gas-report-quality.cjs');
 let {index,ops}=previewHosting(read('index.html').toString('utf8'),read('ops.html').toString('utf8'));
 ({index,ops}=display.fieldMessages(index,display.reports(ops)));
 const v341=require('./v341-registry-preflight.cjs');
 ops=v341.enhance(gasQuality.enhance(ops));
 const analytics=Buffer.from(v341.enhanceAnalytics(gasQuality.enhanceAnalytics(originalAnalytics.toString('utf8'))),'utf8');
 const hybrid=Buffer.from(display.hybrid(originalHybrid.toString('utf8')),'utf8');
 const closure=Buffer.from(v341.enhanceClosure(originalClosure.toString('utf8')),'utf8');
 const changed={'closure-v54.js':{old:sri(originalClosure),next:sri(closure)},'hybrid-v54.js':{old:sri(originalHybrid),next:sri(hybrid)},'analytics-v54.js':{old:sri(originalAnalytics),next:sri(analytics)}};
 for(const [name,h] of Object.entries(changed))assert.notEqual(h.old,h.next,'module not transformed '+name);
 const id=sha(JSON.stringify({base:old.id,index:sha(index),ops:sha(ops),hybrid:sha(hybrid),analytics:sha(analytics),closure:sha(closure),mode:'v341-hosting-v1'})).slice(0,16);
 assert.notEqual(id,old.id);
 const outputs={'hybrid-v54.js':hybrid,'analytics-v54.js':analytics,'closure-v54.js':closure};
 for(const [name,html] of [['index.html',index],['ops.html',ops]]){
  assert(html.includes(old.id),'base generation missing '+name);
  assert(!/moit-connected-field-transport|__moit_field_cloud|data-moit-field-module/.test(html),'field-only transport/module in '+name);
  assert(html.includes('v33OpenGasEditor')&&html.includes('v33-shared-gas-editor'),'gas editor missing '+name);
  const counts={};
  const bound=html.replace(/(<script\b[^>]*\bsrc="\.\/((?:hybrid|analytics|closure)-v54\.js)\?moit_build=)([a-f0-9]{16})("[^>]*\bintegrity="sha256-)([^"]+)(")/g,(_,a,asset,g,b,s,c)=>{
   const h=changed[asset];assert.equal(g,old.id);assert.equal(s,h.old);counts[asset]=(counts[asset]||0)+1;return a+g+b+h.next+c;
  });
  assert.equal(counts['hybrid-v54.js']||0,name==='ops.html'?1:0,'hybrid integrity anchor '+name);
  assert.equal(counts['analytics-v54.js']||0,1,'analytics integrity anchor '+name);
  assert.equal(counts['closure-v54.js']||0,1,'closure integrity anchor '+name);
  outputs[name]=Buffer.from(bound.replaceAll(old.id,id),'utf8');
 }
 const bytes=n=>outputs[n]||read(n);
 for(const name of ['index.html','ops.html']){
  const html=bytes(name).toString('utf8');
  const scripts=[...html.matchAll(/<script\b[^>]*\bsrc="\.\/([^"?]+\.js)\?moit_build=([a-f0-9]{16})"[^>]*\bintegrity="sha256-([^"]+)"/g)];
  assert(scripts.length>=4,'verified scripts missing '+name);
  for(const [,asset,g,digest] of scripts){assert(expected.includes(asset));assert.equal(g,id);assert.equal(digest,sri(bytes(asset)),name+' '+asset);}
  assert(!html.includes(old.id),'stale generation '+name);
 }
 const manifest={id,files:Object.fromEntries(expected.map(n=>[n,sha(bytes(n))]))};
 for(const [n,b] of Object.entries(outputs))fs.writeFileSync(path.join(dir,n),b);
 fs.writeFileSync(path.join(dir,'moit-build.json'),JSON.stringify(manifest)+'\n');
 for(const [n,h] of Object.entries(manifest.files))assert.equal(sha(read(n)),h,'final asset mismatch '+n);
 console.log('V33_HOSTING_CANDIDATE '+old.id+' -> '+id+'; direct GAS; legacy primary gate retained');
 return manifest;
}
module.exports={build};
if(require.main===module)build(process.argv[2]||'hosting-dist');
