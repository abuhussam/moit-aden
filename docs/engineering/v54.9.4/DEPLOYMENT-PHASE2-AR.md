# تشغيل مرشح المرحلتين — اختبار خاص فقط
لا تلصق المرشح في الإنتاج. لا تغيّر Google Sheets أو المفاتيح أو الخصائص. من جذر فرع التطوير، احفظ السكربت الفعلي الكامل في مجلد خاص خارج المستودع، ثم:

    node tools/v5494/patch-backend-phase2.cjs "C:\\MOIT-private\\Code.gs" "C:\\MOIT-private\\phase2-candidate"
    node tests/backend-phase1-private-v5494.cjs "C:\\MOIT-private\\Code.gs" --phase2

الأداة تحفظ Code.original.gs وCode.phase1.gs وCode.gs وmanifest.json ببصمات SHA-256. ترفض اختلاف المرساة أو غياب تحسين إظهار الرموز. الناتج غير معتمد للنشر. الخاصية V5494_FAIR_SCHEDULER لا تُفعّل إلا في LAB بعد اعتماد سياسة الحصة والخصوصية. المعالجة المحلية التجريبية منفصلة عن الدمج؛ على localhost أو moit-aden-v54-lab.web.app فقط وبتمرير window.__MOIT_V5494_LAB__=true قبل تحميل الصفحة. لا تُغيّر خصائص الإنتاج. لم يُعتمد OCR الصور أو دمج البيانات الجديدة.
