'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const source='hosting-dist',out='v3-primary-preview';
fs.mkdirSync(out,{recursive:true});
for(const name of fs.readdirSync(source))fs.copyFileSync(path.join(source,name),path.join(out,name));
for(const file of ['index.html','ops.html']){
 const p=path.join(out,file),html=fs.readFileSync(p,'utf8');
 // Browser-enforced network boundary. No external fetch, XHR, beacon or
 // form submission; only same-origin static reads, blob workers for images.
 // Preview is not a deployable build. Do not reuse production SW generation.
 const guard='<meta http-equiv="Content-Security-Policy" content="connect-src \'self\'; form-action \'none\'; worker-src blob:;">';
 const banner='<div dir="rtl" style="padding:10px;text-align:center;background:#fef3c7;color:#78350f;font-weight:bold">نسخة تجريبية معزولة — اختبار محلي فقط، لا إرسال إلى Google Drive أو الإنتاج</div>';
 assert(html.includes('<head>'));
 let copy=html.replace('<head>','<head>'+guard).replace(/(<body\b[^>]*>)/i,'$1'+banner);
 // Avoid auto-update of the isolated build. Production assets remain untouched.
 copy=copy.replace(/<script\b[^>]*src="[^"]*auto-update-v54\.js[^"]*"[^>]*>\s*<\/script>/gi,'');
 fs.writeFileSync(p,copy);
}
fs.writeFileSync(path.join(out,'START_PREVIEW.bat'),'@echo off\r\ncd /d "%~dp0"\r\nwhere py >nul 2>&1\r\nif not errorlevel 1 (start "MOIT Preview Server" cmd /k "py -3 -m http.server 8765 --bind 127.0.0.1" & goto launch)\r\nwhere python >nul 2>&1\r\nif not errorlevel 1 (start "MOIT Preview Server" cmd /k "python -m http.server 8765 --bind 127.0.0.1" & goto launch)\r\necho Python 3 is required.\r\npause\r\nexit /b 1\r\n:launch\r\ntimeout /t 2 /nobreak >nul\r\nstart "" http://127.0.0.1:8765/index.html?v3Primary=1\r\n');
fs.writeFileSync(path.join(out,'README_AR.txt'),'نسخة V3 RC_WITH_BLOCKERS غير معتمدة للإنتاج. استخدم بيانات اصطناعية فقط. IndexedDB تجريبي؛ لم تعتمد عملية حذف البيانات القديمة. فك الضغط ثم شغّل START_PREVIEW.bat (يتطلب Python 3). افتح http://127.0.0.1:8765/index.html?v3Primary=1. اختر المديرية، تبويب المخالفات، ثم اختر صوراً اصطناعية. التخزين محلي ومنفصل عن موقع الإنتاج. لا تختبر إرسال تقارير حقيقية؛ سياسة CSP تمنع اتصالات Google Apps Script وDrive. لا تنشر هذه الحزمة. لقياس الرفع الحقيقي يلزم بيئة اختبار آمنة منفصلة.');
// Block registration of the production service worker in this isolated package.
const sw=path.join(out,'sw.js');fs.writeFileSync(sw,"self.addEventListener('install',()=>self.skipWaiting()); self.addEventListener('activate',e=>e.waitUntil(self.registration.unregister()));");
fs.writeFileSync(path.join(out,'SOURCE_SHA.txt'),(process.env.GITHUB_SHA||'UNVERIFIED_LOCAL_SOURCE')+'\n');
const ledger=JSON.parse(fs.readFileSync('docs/engineering/smart-agent-sync-unified-storage/acceptance-results.json','utf8'));
fs.writeFileSync(path.join(out,'QUALIFICATION_STATUS.json'),JSON.stringify({status:'RC_WITH_BLOCKERS',productionApproved:false,sourceSha:process.env.GITHUB_SHA||null,ledgerSource:ledger.currentCandidate,counts:ledger.counts,fieldBlockers:ledger.results.filter(x=>x.status==='BLOCKED').map(x=>({id:x.id,blocker:x.blocker})),limitations:['isolated preview only','production auto-update disabled in this ZIP','no real cloud writes','no final cutover certification']},null,2));
fs.writeFileSync(path.join(out,'FIELD_CHECKLIST_AR.txt'),'اختبار ميداني محلي ببيانات اصطناعية فقط.\r\n1. اختر مديرية وتاريخاً وأدخل أسعاراً (فارغ وصفر وعشري) وملاحظات.\r\n2. أضف صورتين تجريبيتين ثم عدل نصاً أثناء الحفظ؛ لا تغلق حتى يظهر تأكيد IndexedDB.\r\n3. أغلق وافتح الرابط نفسه، وقارن الأسعار والصور والنطاق حرفياً.\r\n4. اختبر وضع عدم الاتصال ثم العودة، وراجع المسودات قبل أي تنظيف.\r\n5. احتفظ بنسخة الاسترداد وبلّغ عن أي فقد أو مؤشر نجاح زائف.\r\nلا تختبر إرسالاً حقيقياً أو تعتبر هذه الحزمة إثباتاً للتحديث التلقائي؛ محرك التحديث الإنتاجي معطل عمداً داخل ZIP المعزول.\r\n');
// Include the full ledger and freeze proof; these are historical evidence
// until the source-specific qualification gate is satisfied.
const crypto=require('node:crypto');
fs.copyFileSync('docs/engineering/smart-agent-sync-unified-storage/acceptance-results.json',path.join(out,'ACCEPTANCE_LEDGER.json'));
fs.copyFileSync('docs/engineering/smart-agent-sync-unified-storage/protected-source-lock.json',path.join(out,'PROTECTED_SOURCE_LOCK.json'));
if(fs.existsSync('qualification-evidence/source-freeze.json'))fs.copyFileSync('qualification-evidence/source-freeze.json',path.join(out,'SOURCE_FREEZE_EVIDENCE.json'));
if(fs.existsSync('qualification-evidence/field-gate.json'))fs.copyFileSync('qualification-evidence/field-gate.json',path.join(out,'FIELD_GATE_REPORT.json'));
fs.writeFileSync(path.join(out,'RECOVERY_AR.txt'),'لا تستخدم بيانات فعلية في المعاينة. لا تمسح بيانات المتصفح. قبل التنظيف افتح المسودات ثم تنزيل نسخة احتياطية للمسودات. احتفظ بالملف خارج مجلد الحزمة. افتح المسودة من نفس عنوان loopback ونفس ملف تعريف المتصفح. إذا ظهر مانع حفظ أو ترحيل فلا تكرر حذف البيانات؛ صدّر نسخة الإنقاذ وسجل الحالة. الرجوع إلى إصدار الكود لا يستعيد تلقائياً بيانات IndexedDB الجديدة؛ يلزم مسار الاسترداد المختبر. لا ترفع ملف الاسترداد إلى أي خدمة عامة. هذه ليست نقطة استعادة الإنتاج؛ نقطة الاستعادة بعد تجربة المالك وقبل الدمج.\r\n');
const entries=fs.readdirSync(out).filter(n=>n!=='FILES_SHA256.txt').sort().map(n=>crypto.createHash('sha256').update(fs.readFileSync(path.join(out,n))).digest('hex')+'  '+n);
fs.writeFileSync(path.join(out,'FILES_SHA256.txt'),entries.join('\n')+'\n');
console.log('Created isolated RC preview: '+fs.readdirSync(out).length+' files');
