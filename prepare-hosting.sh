#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Release gates: abort before any staging or Firebase deployment if a regression is detected.
node tests/auto-update-v54.4.1.test.cjs
node tests/report-import-v54.4.test.cjs
node tests/adaptive-pdf-v54.5.test.cjs
node tests/layout-v54.6.test.cjs
node tests/ai-transport-v54.7.test.cjs
node tests/ai-admission-wait-v54.7.test.cjs
node tests/ai-client-v54.7.test.cjs
rm -rf hosting-dist
mkdir -p hosting-dist
cp index.html ops.html \
   analytics-v54.js closure-v54.js hybrid-v54.js auto-update-v54.js ai-client-v54.7.js \
   sw.js manifest.json manifest-ops.json \
   icon-192.png icon-512.png hosting-dist/
node <<'MOIT_BUILD'
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const dir='hosting-dist',names=fs.readdirSync(dir).sort();
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const fingerprint=[...names.map(n=>n+':'+sha(fs.readFileSync(path.join(dir,n)))),...['prepare-hosting.sh','firebase.json'].map(n=>n+':'+sha(fs.readFileSync(n)))];
const id=sha(fingerprint.join('\n')).slice(0,16);
for(const name of ['index.html','ops.html']){
 const p=path.join(dir,name);let text=fs.readFileSync(p,'utf8');
 if(!text.includes('__MOIT_BUILD_ID__'))throw Error('Missing build marker: '+name);
 text=text.replaceAll('__MOIT_BUILD_ID__',id);
 if(name.endsWith('.html'))text=text.replace(/(<script\b[^>]*\bsrc="\.\/((?:analytics-v54|closure-v54|hybrid-v54|auto-update-v54|ai-client-v54\.7)\.js))(")/g,(_,prefix,file,quote)=>prefix+'?moit_build='+id+quote+' integrity="sha256-'+crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,file))).digest('base64')+'"');
 fs.writeFileSync(p,text);
}
if(!fs.readFileSync(path.join(dir,'sw.js')).equals(fs.readFileSync('sw.js')))throw Error('Worker bytes must remain stable across app builds');
const files=Object.fromEntries(names.filter(n=>n!=='sw.js').map(n=>[n,sha(fs.readFileSync(path.join(dir,n)))]));
fs.writeFileSync(path.join(dir,'moit-build.json'),JSON.stringify({id,files})+'\n');
console.log('MOIT verified build:',id);
MOIT_BUILD
echo "Hosting files:"
ls -1 hosting-dist
echo "Total files: $(ls -1 hosting-dist | wc -l)"
