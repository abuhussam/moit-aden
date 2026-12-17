#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
# Release gates: abort before any staging or Firebase deployment if a regression is detected.
node tests/catalog-v54.9.test.cjs
node tests/auto-update-v54.4.1.test.cjs
node tests/reliability-v54.9.3.cjs
node tests/gemini-reliability-v54.9.3.cjs
node tests/report-import-v54.4.test.cjs
node tests/adaptive-pdf-v54.5.test.cjs
node tests/layout-v54.6.test.cjs
node tests/ai-transport-v54.7.test.cjs
node tests/ai-admission-wait-v54.7.test.cjs
node tests/ai-client-v54.7.test.cjs
node tests/gas-agent-v2.test.cjs
node tests/gas-agent-v21-root.test.cjs
node tests/gas-agent-v22-batch.test.cjs
node tests/gas-agent-v23-identity.test.cjs
rm -rf hosting-dist
mkdir -p hosting-dist
cp index.html ops.html \
   analytics-v54.js closure-v54.js hybrid-v54.js auto-update-v54.js ai-client-v54.7.js \
   sw.js manifest.json manifest-ops.json \
   icon-192.png icon-512.png hosting-dist/
# Compile the exact pinned Tailwind version for the district editor only.
# The standalone source retains its CDN path; the verified hosting generation
# contains all utility CSS, covered by the existing index.html manifest hash.
# No additional public asset or worker protocol change is necessary.
tw_tmp=$(mktemp -d)
trap 'rm -rf "$tw_tmp"' EXIT
printf '@tailwind base;\n@tailwind components;\n@tailwind utilities;\n' > "$tw_tmp/input.css"
npm exec --yes --package=tailwindcss@3.4.17 -- tailwindcss -i "$tw_tmp/input.css" -o "$tw_tmp/output.css" --content "$PWD/index.html"
node - "$tw_tmp/output.css" <<'MOIT_CSS'
const fs=require('node:fs'),assert=require('node:assert/strict');
const p='hosting-dist/index.html',tag='<script src="https://cdn.tailwindcss.com/3.4.17"></script>';
const html=fs.readFileSync(p,'utf8'),css=fs.readFileSync(process.argv[2],'utf8');
assert.equal(html.split(tag).length,2,'district Tailwind source marker');
assert(css.length>10000&&css.includes('.hidden')&&css.includes('.flex')&&!/<\/style/i.test(css),'compiled CSS validation');
// Preserve runtime utility cascade after authored head styles.
let output=html.replace(tag,'');
const headEnd=output.indexOf('</head>');assert(headEnd>0);
const utility='<style id="moit-compiled-tailwind" data-version="3.4.17">'+css+'</style>';
output=output.slice(0,headEnd)+utility+'\n'+output.slice(headEnd);
// Prioritize the existing Cairo font, without changing the font selection.
const font='<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet" />';
assert.equal(output.split(font).length,2,'Cairo source marker');
output=output.replace(font,'').replace('<head>',()=>'<head>\n'+
 '<link rel="preconnect" href="https://fonts.googleapis.com">'+
 '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'+
 '<link rel="preload" as="font" type="font/woff2" crossorigin href="https://fonts.gstatic.com/s/cairo/v31/SLXVc1nY6HkvangtZmpQdkhzfH5lkSscRiyS.woff2">'+
 '<link rel="preload" as="font" type="font/woff2" crossorigin href="https://fonts.gstatic.com/s/cairo/v31/SLXVc1nY6HkvangtZmpQdkhzfH5lkSscQyyS4J0.woff2">'+font);
// Embed the original favicon bytes to eliminate a separate cold request.
const icon='<link rel="icon" type="image/png" href="icon-192.png" />';
assert.equal(output.split(icon).length,2,'favicon source marker');
const png=fs.readFileSync('hosting-dist/icon-192.png');
assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
output=output.replace(icon,()=>'<link rel="icon" type="image/png" href="data:image/png;base64,'+png.toString('base64')+'" />');
assert(output.indexOf('id="moit-compiled-tailwind"')>output.indexOf('id="moit-pdf-experience-css"'),'utility cascade must follow authored styles');
fs.writeFileSync(p,output);
MOIT_CSS
# Keep the existing pinned XLSX writer inside the verified generation, lazily decoded.
# The new price importer does not use its legacy parser. No new worker cache protocol.
npm pack --ignore-scripts --silent --pack-destination "$tw_tmp" xlsx-js-style@1.2.0 >/dev/null
tar -xOf "$tw_tmp/xlsx-js-style-1.2.0.tgz" package/dist/xlsx.bundle.js > "$tw_tmp/xlsx.bundle.js"
tar -xOf "$tw_tmp/xlsx-js-style-1.2.0.tgz" package/LICENSE > "$tw_tmp/xlsx-LICENSE"
node - "$tw_tmp/xlsx.bundle.js" "$tw_tmp/xlsx-LICENSE" <<'MOIT_XLSX'
const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const p='hosting-dist/index.html',html=fs.readFileSync(p,'utf8');
const bundle=fs.readFileSync(process.argv[2]),license=fs.readFileSync(process.argv[3],'utf8');
assert(bundle.length>100000&&bundle.length<3000000,'unexpected XLSX writer bundle size');
assert(/Apache License/i.test(license)&&!license.toLowerCase().includes('</script'),'XLSX distribution license');
const marker='  <script>\n  // BEGIN V548_OPTIONAL_LIBRARIES';
assert.equal(html.split(marker).length,2,'optional library loader marker');
const digest=crypto.createHash('sha256').update(bundle).digest('hex');
const payload='<script id="moit-xlsx-writer-verified" type="application/x-moit-library" data-version="1.2.0" data-sha256="'+digest+'">'+bundle.toString('base64')+'</script>\n'+
 '<script id="moit-xlsx-writer-license" type="text/plain">'+license+'</script>\n';
fs.writeFileSync(p,html.replace(marker,()=>payload+marker));
console.log('Verified XLSX writer SHA-256:',digest);
MOIT_XLSX
# Inline the optional local-only V3 compatibility preview into the verified HTML generation.
node <<'MOIT_V3_PREVIEW'
const fs=require('node:fs'),assert=require('node:assert/strict');
const p='hosting-dist/index.html',html=fs.readFileSync(p,'utf8'),marker='<!-- MOIT_V3_STORAGE_PREVIEW_BUNDLE -->';
assert.equal(html.split(marker).length,2,'preview bundle marker');
const js=['v3-draft-store.js','v3-storage-preview.js','v3-primary-store.js'].map(n=>fs.readFileSync(n,'utf8')).join('\n;\n');
assert(!/<\/script/i.test(js),'inline bundle must not terminate script');
fs.writeFileSync(p,html.replace(marker,()=>'<script id="moit-v3-storage-preview-bundle">'+js+'</script>'));
MOIT_V3_PREVIEW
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
# Explicit hosting-shaped V3.3 qualification; existing default remains unchanged.
case "${1:-}" in
  --v33-production) node tools/build-v33-production-hosting.cjs hosting-dist ;;
  '') ;;
  *) echo "Unknown hosting build mode: $1" >&2; exit 2 ;;
esac
echo "Hosting files:"
ls -1 hosting-dist
echo "Total files: $(ls -1 hosting-dist | wc -l)"
