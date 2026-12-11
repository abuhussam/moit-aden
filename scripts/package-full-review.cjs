'use strict';
// A review ZIP is NOT a hosting deployment. Never modify verified hosting-dist.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const dist=path.resolve('hosting-dist'),portable=path.resolve('directorate-local-preview'),out=path.resolve(process.argv[2]||'full-review-preview');
assert(out!==dist&&!out.startsWith(dist+path.sep)&&out!==portable);
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(fs.readFileSync(path.join(dist,'moit-build.json'),'utf8'));
for(const [name,digest] of Object.entries(manifest.files)){assert.equal(path.basename(name),name);assert.equal(sha(fs.readFileSync(path.join(dist,name))),digest);}
fs.mkdirSync(out,{recursive:true});
const index=fs.readFileSync(path.join(portable,'index.html'));
const proof=JSON.parse(fs.readFileSync(path.join(portable,'preview-build.json'),'utf8'));
assert.equal(sha(index),proof.portableIndexSha256);
fs.writeFileSync(path.join(out,'index.html'),index);
let ops=fs.readFileSync(path.join(dist,'ops.html'),'utf8');
const core=['auto-update-v54.js','ai-client-v54.7.js','analytics-v54.js','hybrid-v54.js','closure-v54.js'],embedded=[];
ops=ops.replace(/<script src="\.\/([^"?]+\.js)\?moit_build=([a-f0-9]{16})" integrity="sha256-([^"]+)"><\/script>/g,(tag,name,id,sri)=>{
 assert(core.includes(name));assert.equal(id,manifest.id);assert(!embedded.includes(name));
 const bytes=fs.readFileSync(path.join(dist,name));assert.equal(crypto.createHash('sha256').update(bytes).digest('base64'),sri);
 const code=bytes.toString('utf8');assert(!/<\/script/i.test(code));new Function(code);embedded.push(name);
 return '<script data-moit-preview-core="'+name+'">\n'+code+'\n</script>';
});
assert.deepEqual(embedded,core);
const replace=(a,b)=>{assert.equal(ops.split(a).length,2,a);ops=ops.replace(a,()=>b);};
const css=fs.readFileSync(process.argv[3],'utf8');assert(css.length>10000&&css.includes('.hidden')&&!/<\/style/i.test(css));
replace('<script src="https://cdn.tailwindcss.com/3.4.17"></script>','');
ops=ops.replace('</head>',()=>'<style id="gx-review-tailwind">'+css+'</style>\n<meta name="moit-preview-mode" content="portable-file">\n</head>');
const libs=[
 ['https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js','xlsx-js-style/dist/xlsx.bundle.js'],
 ['https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js','chart.js/dist/chart.umd.js'],
 ['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js','html2canvas/dist/html2canvas.min.js'],
 ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js','jspdf/dist/jspdf.umd.min.js'],
 ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js','pdfjs-dist/build/pdf.min.js'],
 ['https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js','qrcode-generator/qrcode.js']
];
for(const [url,rel] of libs){
 const code=fs.readFileSync(path.resolve('node_modules',rel),'utf8');
 assert(code.length>1000&&!/<\/script/i.test(code),'unsafe library '+rel);new Function(code);
 replace('<script src="'+url+'"></script>','<script data-gx-review-library="'+rel+'">\n'+code+'\n</script>');
}
// Preserve the authentication contract. Explicit local-mode note, never a local PIN bypass.
replace('const entryErr = document.getElementById(\'opsEntryPinErr\');',`const entryErr = document.getElementById('opsEntryPinErr');
      if(location.protocol==='file:'){
        const tip=document.createElement('p');tip.style.cssText='color:#92400e;background:#fffbeb;padding:10px;border-radius:8px;font-size:12px;line-height:1.7';
        tip.textContent='معاينة محلية: تسجيل الدخول الحقيقي يتطلب اتصالاً بالخادم. إذا منع المتصفح الاتصال من الملف المحلي، شغّل START_REVIEW.cmd بعد فك الضغط وافتح لوحة التحكم من الرابط المحلي. لا تستخدم بيانات تجريبية في السحابة.';
        entryErr?.insertAdjacentElement('afterend',tip);
      }`);
fs.writeFileSync(path.join(out,'ops.html'),ops);
for(const name of ['icon-192.png','icon-512.png'])fs.copyFileSync(path.join(dist,name),path.join(out,name));
// No service worker, hosting manifest or deployment config in the review package.
fs.writeFileSync(path.join(out,'README_AR.txt'),'نسخة معاينة كاملة — ليست للنشر\r\nفك الضغط إلى مجلد كامل أولاً.\r\nindex.html مستقل: جميع حقول المديريات تعمل مباشرة دون اتصال.\r\nops.html مستقل: واجهة غرفة العمليات؛ لا تجاوز لكلمة المرور ولا مصادقة محلية.\r\nلتجربة الدخول عبر HTTP محلي شغّل START_REVIEW.cmd (يتطلب Python 3).\r\nتسجيل الدخول يحتاج اتصالاً بالخادم؛ لا ترسل بيانات اختبار إلى الإنتاج.\r\nوظائف PDF الخارجية والخطوط قد تحتاج اتصالاً.\r\n');
fs.writeFileSync(path.join(out,'START_REVIEW.cmd'),'@echo off\r\ncd /d "%~dp0"\r\nwhere py >nul 2>nul\r\nif not errorlevel 1 (\r\n  start "" http://127.0.0.1:8765/ops.html\r\n  py -3 -m http.server 8765 --bind 127.0.0.1\r\n  goto done\r\n)\r\nwhere python >nul 2>nul\r\nif not errorlevel 1 (\r\n  start "" http://127.0.0.1:8765/ops.html\r\n  python -m http.server 8765 --bind 127.0.0.1\r\n  goto done\r\n)\r\necho Python 3 not found. Open index.html or ops.html directly.\r\n:done\r\npause\r\n');
const evidence={build:manifest.id,hostedFilesUnchanged:true,reviewFiles:Object.fromEntries(fs.readdirSync(out).sort().map(n=>[n,sha(fs.readFileSync(path.join(out,n)))])),coreEmbedded:embedded,productionAuthenticationUnchanged:true,reviewOnly:true};
for(const [name,digest] of Object.entries(manifest.files))assert.equal(sha(fs.readFileSync(path.join(dist,name))),digest);
fs.writeFileSync(path.join(out,'REVIEW_MANIFEST.json'),JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify(evidence));
