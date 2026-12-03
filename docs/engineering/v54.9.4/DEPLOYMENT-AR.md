# تشغيل مرشح المرحلة الأولى — للاختبار فقط
**لا تلصق هذا المرشح في مشروع الإنتاج. لا تغير الخصائص أو مفاتيح Gemini أو Google Sheets.**

1. احفظ المصدر الحالي الكامل Code.gs في مجلد خاص خارج المستودع، بما فيه v5481RevealDirPin_. لا تستخدم نسخة تاريخية.
2. من جذر فرع التطوير، باستخدام Node 22، نفذ:

    node tools/v5494/patch-backend-phase1.cjs "C:\\MOIT-private\\Code.gs" "C:\\MOIT-private\\phase1-candidate"

يجب أن يكون مجلد الإخراج جديدًا وخارج المستودع. ينشئ الأداة Code.original.gs وCode.gs وmanifest.json بالـ SHA-256، ولا تعدل الأصل. عند عدم تطابق أي مرساة تتوقف الأداة.

3. اختبر المصدر الخاص دون اتصال فعلي بمزود الخدمة:

    node tests/backend-phase1-patch-v5494.cjs "C:\\MOIT-private\\Code.gs"
    node tests/backend-phase1-private-v5494.cjs "C:\\MOIT-private\\Code.gs"

لا ترفع المصدر أو المخرجات أو معرّفات الموارد إلى GitHub. هذه اختبارات Node VM بخدمات وهمية وليست GAS LAB.

الخصائص الجديدة المقترحة للمرحلة الأولى:
- V5494_FREE_APPROVAL: اعتماد إداري موثق ومؤقت مرتبط ببصمة السياسة والحدود المعتمدة، لا يثبت الفوترة من تلقاء نفسه.
- V5494_PUBLIC_PAYLOAD_APPROVALS: قائمة بصمات المحتويات العامة المعتمدة صراحة لنطاق الاختبار فقط، ليست تنقيحًا آليًا.
- V5494_MODEL_LISTING_APPROVED: يسمح بفحص قائمة النماذج الخارجي فقط بعد اعتماد السياسة.
- V5494_DISPATCH_FENCES: حالة داخلية محدودة الحجم يكتبها المحرك قبل الإرسال، لا تعدلها يدويًا.

الدوال الجديدة preflightV5494ReadOnly وdiagnoseV5494QuotaPolicyReadOnly وdiagnoseV5494SchedulerReadOnly وdiagnoseV5494BackendHealthReadOnly لا تستدعي Gemini ولا تعدل الخصائص أو البيانات. التفعيل مؤجل حتى اجتياز الاختبارات والاعتماد. لا حاجة إلى initializeV53.
