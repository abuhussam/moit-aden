'use strict';
// Portable, locally opened directorate preview. Never modify hosting-dist,
// the verified hosted release, service worker, or its manifest.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const dist=path.resolve(process.argv[2]||'hosting-dist'),out=path.resolve(process.argv[3]||'directorate-local-preview');
assert.notEqual(dist,out,'output must be separate from verified hosting');
assert(!out.startsWith(dist+path.sep),'preview must not be staged in hosting');
const manifest=JSON.parse(fs.readFileSync(path.join(dist,'moit-build.json'),'utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
assert.match(manifest.id,/^[a-f0-9]{16}$/);
for(const [name,digest] of Object.entries(manifest.files)){assert.equal(path.basename(name),name);assert.equal(sha(fs.readFileSync(path.join(dist,name))),digest,'verified hosting asset '+name);}
const original=fs.readFileSync(path.join(dist,'index.html'),'utf8');
assert(original.includes('id="moit-compiled-tailwind"'),'compiled UI CSS');
const core=['auto-update-v54.js','ai-client-v54.7.js','closure-v54.js','analytics-v54.js'],embedded=[];
let html=original.replace(/<script src="\.\/([^"?]+\.js)\?moit_build=([a-f0-9]{16})" integrity="sha256-([^"]+)"><\/script>/g,(tag,name,id,sri)=>{
 if(!core.includes(name))return tag;
 assert.equal(id,manifest.id);assert(!embedded.includes(name));
 const bytes=fs.readFileSync(path.join(dist,name));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('base64'),sri);
 const code=bytes.toString('utf8');assert(!/<\/script/i.test(code),'inline script terminator');
 new Function(code);
 embedded.push(name);
 return '<script data-moit-preview-core="'+name+'" data-sha256="'+sha(bytes)+'">\n'+code+'\n</script>';
});
assert.deepEqual(embedded,core,'all startup dependencies embedded, original order');
assert(!/<script\b[^>]*\bsrc="\.\/[^"]+\.js/.test(html),'no separate core script required');
html=html.replace('</head>','<meta name="moit-preview-mode" content="portable-file">\n</head>');
const endpoint=/<meta name="moit-v54-production-endpoint" content="([^"]+)" \/>/;
assert.equal(html.match(endpoint)?.[1],original.match(endpoint)?.[1],'production endpoint unchanged');
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'index.html'),html);
fs.writeFileSync(path.join(out,'README.txt'),'MOIT Aden v56.7 - Directorate portable preview\n\nافتح index.html مباشرة بمتصفح Chrome أو Edge أو Firefox بعد فك الضغط.\nالملف يحتوي محركات JavaScript الأصلية وCSS، ولا يحتاج ملفات برمجية مجاورة لعرض النموذج وإدخال البيانات.\nالربط السحابي الأصلي محفوظ. قد يقيّد المتصفح الاتصال من file://؛ للاختبار السحابي الكامل استخدم رابط المعاينة HTTPS.\nلا يستخدم الملف المحلي Service Worker أو تحديثات الاستضافة. لا ترسل بيانات تجريبية إلى الإنتاج.\nهذا الملف للمعاينة فقط، وليس ملف نشر Firebase.\n');
const proof={build:manifest.id,hostedIndexSha256:manifest.files['index.html'],portableIndexSha256:sha(Buffer.from(html)),embedded:embedded.map(name=>({name,sha256:manifest.files[name]})),hostedUnchanged:sha(fs.readFileSync(path.join(dist,'index.html')))===manifest.files['index.html']};
assert(proof.hostedUnchanged);fs.writeFileSync(path.join(out,'preview-build.json'),JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(proof));
