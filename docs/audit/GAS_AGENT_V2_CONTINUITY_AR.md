# Gas Agent Registry V2 — سجل الاستمرارية ومصفوفة القبول
التاريخ: 2026-12-14  
الحالة: RC_WITH_BLOCKERS — لا دمج أو نشر أو اعتماد بيانات تاريخية.

## المصدر والأدلة
- main عند البدء: b4dd7e210be9506f39e7f1b09d956888da9e66bf.
- الفرع: feature/central-gas-agent-registry-turbocore.
- آخر كود تنفيذي مؤهل عند تحرير الوثيقة: 5160715b6c77db244a1f87d43b33d3c0b04e6806.
- CI run 49258433771: success؛ artifact 16735389942؛ 43 حالة جديدة PASS وقياس واحد، واختبارات الانحدار والبناء وXLSX الحقيقي. سبق فشل runner XLSX لاعتماد cpexcel.js؛ تم إصلاح تجهيز الحزمة وإعادة التشغيل.
- اختبار الكود GAS التراكمي الفعلي بواسطة Node VM ومضاعفات Sheets/Lock/Crypto: 18 PASS. هذا ليس تشغيل Google Apps Script الأصلي. المصدر المدخل هو ملف V1 الذي سبق تسليمه للمستخدم، لا تصدير مستقل للنسخة المنشورة.
- قراءة Sheets الإنتاجية فقط: 147 معرفاً فريداً و147 COMMITTED و72 تقريراً، دون كتابة. المعاينة المجمعة GAS_AGENT_V2_LIVE_PREVIEW.json. لا بيانات شخصية في ملفات التطوير الجديدة.
- قراءة ملفي Excel الأصليين عبر حزمة XLSX المثبتة: صيرة 43 من الترويسة الأولى، المنصورة 104 من الترويسة الثانية، صفر صفوف مستبعدة أو مشاكل parsing في الملفين.
- محاولة Chromium/Playwright المحلية: net::ERR_BLOCKED_BY_ADMINISTRATOR قبل تحميل الصفحات؛ B01–B06 BLOCKED، لا تُحسب نتائج فحص بصري أو تكامل متصفح.
- الدليل الآلي في tests/gas-agent-v2.test.cjs وtests/gas-agent-v2.xlsx.test.cjs، ومع الحزمة الخاصة سجل اختبارات الكود المدمج ونتيجة المحاولة.

## المصفوفة
PASS هنا يعني تحقق المعيار ضمن البيئة المذكورة فقط، وليس اعتماداً إنتاجياً. BLOCKED يعني عدم اكتمال المعيار الأصلي حتى عند نجاح اختبار فرعي. المرجع المشترك لجميع الصفوف: SHA التنفيذي أعلاه؛ تشغيل suite الجديد والانحدار في CI، أو اختبار قراءة/Node VM كما هو مبين.
| ID | المتوقع | الحالة | البيئة / الفعلي والدليل |
|---|---|---|---|
| A01 | مصدر وفرع وخط أساس | PASS | GitHub + Sheets قراءة؛ SHA و147/147 مثبتة |
| A02 | عدم تغيير التقارير والمسارات الأخرى | PASS | قراءة فقط؛ regression gates؛ لا نشر |
| A03 | حفظ هويات وحقول السابقين | PASS | 147 هوية فريدة في الخط الأساس؛ mock stable-rename؛ إعادة إثبات بعد الاستيراد واجبة |
| A04 | حفظ التاريخ والأوراق | PASS | 147 COMMITTED في القراءة؛ actual-merged/history-preservation؛ لا كتابة إنتاجية |
| A05 | ترويسات وJSON صحيح | PASS | unit header-json وduplicate-report-quarantine؛ 72 تقريراً، صفر JSON تالف |
| A06 | عدم إنشاء وكيل من صف غير صالح | PASS | unit invalid-row؛ 94 صفاً مستبعداً |
| A07 | تصنيف وكيل/معرض/غامض | PASS | unit type-coverage؛ 3 مرشحي معارض |
| A08 | مصدر وتاريخ لكل مرشح | PASS | unit evidence |
| A09 | strict identity بلا ازدواج | PASS | unit strict-identity |
| A10 | تشابه الاسم لا يدمج تلقائياً | PASS | unit loose-and-typo |
| A11 | عدم دمج مديريتين | PASS | unit scoped-name |
| A12 | هاتف مشترك لا يدمج | PASS | unit shared-phone |
| A13 | عدم تخمين الهاتف | PASS | unit phone وactual-merged/short-phone |
| A14 | استكمال مفقود بدليل وحيد | PASS | unit enrich |
| A15 | تعارض الهاتف/العنوان للمراجعة | PASS | unit conflict |
| A16 | الحالة التاريخية لا تعتمد آلياً | PASS | unit status |
| A17 | ثبات الهوية عند تعديل الاسم | PASS | unit rename-id وactual-merged/stable-rename |
| A18 | منع اصطدام الاسم | PASS | unit name-collision |
| A19 | Excel صيرة | PASS | unit sira-alias وملف أصلي 43 |
| A20 | Excel المنصورة بترويسة ثانية | PASS | unit mansoura-title وملف أصلي 104 |
| A21 | مديرية افتراضية ومتعددة | PASS | unit multidistrict؛ تحقق UI ميداني لاحق |
| A22 | رفض مديرية غير معتمدة | PASS | unit unknown-scope |
| A23 | الفراغ لا يمحو | PASS | unit blank-secondary |
| A24 | الجزئي لا يحذف الغائبين | PASS | unit partial-file |
| A25 | إعادة رفع بلا تكرار | PASS | unit reupload؛ إعادة العملية الفعلية بعد الاعتماد لاحقاً |
| A26 | تكرار متعارض للمراجعة | PASS | unit duplicates |
| A27 | الجوالان نص | PASS | unit text-export وXLSX binary roundtrip |
| A28 | قبل/بعد وأعداد الخطة | PASS | unit counts وlive preview |
| A29 | اعتماد آمن لا يضم التعارض | PASS | mock approval/new-status وactual-merged/signed-plan |
| A30 | عزل المديريات | PASS | mock deny/cross-scope/foreign manual وactual-merged/status-scope؛ الجلسة الحقيقية لاحقاً |
| A31 | إدارة دون PIN المديرية | PASS | mock admin-plan/apply وactual-merged/admin-add |
| A32 | منع غير المصرح والمنتهي | BLOCKED | mock feature-disabled/scope ناجح؛ انتهاء الجلسة GAS الأصلية غير مختبر |
| A33 | منع formula injection وXSS | BLOCKED | formula/merge والتوقيع المعدل نجحت؛ فحص XSS متصفح فعلي محجوب |
| A34 | operationId مطابق يرجع الإيصال | PASS | actual-merged/replay وhistoric-replay |
| A35 | اختلاف حمولة operationId يرفض | PASS | actual-merged/payload-mismatch |
| A36 | revision أقدم لا يكتب | PASS | actual-merged/stale-revision |
| A37 | استئناف PREPARED | PASS | actual-merged/failure-before-write,block-other-pending,recover-prepared |
| A38 | ضياع الرد لا يكرر | PASS | actual-merged/lost-receipt |
| A39 | استئناف بعد إعادة فتح المتصفح | BLOCKED | static-outbox PASS؛ IndexedDB فعلي غير مختبر |
| A40 | عدم نجاح محلي زائف | BLOCKED | local-write-removed PASS؛ النقر الحقيقي غير مختبر |
| A41 | ترحيل من جهازين بلا فقد | BLOCKED | actual-merged/legacy-offer-replay PASS؛ جهازان غير مختبرين |
| A42 | منع ترحيل خارج نطاق الجلسة | BLOCKED | mock legacy forbidden PASS؛ جلسات فعلية غير مختبرة |
| A43 | تحديث غرفة العمليات | BLOCKED | تنفيذ polling؛ اختبار متصفح/GAS أصلي مطلوب |
| A44 | تحديث المديرية بعد Excel | BLOCKED | تنفيذ polling؛ اختبار ميداني مطلوب |
| A45 | SLA جهاز ثانٍ دون reload | BLOCKED | interval 45s هدف لا قياس؛ جهازان مطلوبان |
| A46 | حفظ مسودة الغاز المفتوحة | BLOCKED | inline-syntax والانحدار PASS؛ اختبار مسودة متصفح محجوب |
| A47 | سجل قبل/بعد/actor/source | PASS | actual-merged/before-after؛ actor دور/مديرية وليس هوية موظف فردية |
| A48 | استعادة نسخة معزولة | BLOCKED | لا LAB Sheets مؤهل للاستعادة؛ feature disable لا يتراجع عن البيانات |
| A49 | أداء 147/500/1000 قراءة/كتابة | BLOCKED | CI pure plan1000=16ms، لا يشمل IO أو كتابة GAS أو UI |
| A50 | CI والانحدار والتكامل | PASS | CI 49258433771؛ بوابات آلية فقط، الميداني مستقل |
| A51 | فحص بصري هاتف/حاسوب | BLOCKED | Chromium منع navigation قبل تحميل الصفحات |
| A52 | صفر Gemini/نشر/PII في التطوير | PASS | no-provider test، branch-only CI، معاينة إحصائية بلا أسماء/هواتف |

## G0–G8 وخطوة الاستئناف
G0 قراءة خط الأساس وتثبيت الفرع: IMPLEMENTED/TESTED؛ بصمة المحتوى الأصلية وbackup/restore في LAB معلقة. G1/G2 استخراج ومطابقة: IMPLEMENTED/TESTED. G3/G4/G5 محرك الكتابة، Excel، outbox والترحيل والمزامنة: IMPLEMENTED؛ اختبارات أصلية وميدانية معلقة. G6 اختبارات آلية ناجحة؛ Native GAS/browser/LAB BLOCKED. G7 معاينة فعلية read-only مكتملة؛ اعتماد واستيراد تاريخي غير منفذين. G8 حزمة RC ومصفوفة؛ PR غير مفتوح لأن workflow pull_request الحالي ينشر Firebase preview حتى على PR مستقل، والمستخدم منع النشر. يمكن فتح PR بعد تعطيل/تقييد هذا الأثر بموافقة صريحة.

## الاستعادة التاريخية
354 مرشحاً مجمعاً من 491 صفاً و39 تقرير غاز؛ 94 صفاً مستبعداً. 39 مرشحاً له تطابق اسمي دقيق مع المركز؛ 315 غير مطابقين بدقة. 214 اقتراح ADD (اعتماد الحالة صراحة مطلوب)، 140 مراجعة تعارض، صفر كتابة. من المراجعة 39 مطابقون اسماً و101 غير مطابقين بدقة. التصنيف الحذر أفضل من الدمج التلقائي. لا اعتبار حالة صرف تاريخية اعتماداً حالياً.

## التشغيل في LAB فقط قبل الموافقة
- استخدم نسخة معزولة من Sheets ومشروع GAS معزولاً؛ لا توجّه النسخة إلى الإنتاج. انسخ المصدر الفعلي وحفظ بصمته؛ transformer يرفض غياب anchors. احتفظ بمصدر V1 والأوراق والخصائص وإصدارات النشر.
- شغّل preflightGasAgentV2 للقراءة فقط. سجل البصمة والأعداد والمعلقات. في LAB فقط: GAS_AGENT_V2_SETUP_CONFIRM=YES ثم setupGasAgentV2؛ يهيئ أعمدة التاريخ الإضافية دون مسح ويولد signing secret داخلياً. التفعيل مستقل GAS_AGENT_V2_ENABLED=YES. لا تكشف السر.
- اختبر من مدير الغرفة والمديرية وجهازين وقطع الاتصال؛ استكمل A32/A33/A39–46/A48/A49/A51. اختبر استعادة نسخة مع حفظ التغييرات اللاحقة، لا تستبدل ورقة حية بنسخة قديمة عشوائياً.
- تعطيل disableGasAgentV2 بعد تسوية PREPARED يوقف V2 ولا يعكس COMMITTED. لا يوجد rollback إنتاجي تلقائي معتمد. استرجاع تعديل بيانات بعملية تعويضية مؤرخة يتطلب مراجعة واختباراً.
- بعد موافقة صريحة على النشر ثم اعتماد دفعة تاريخية محددة: إعادة preflight والمعاينة، اعتماد الصفوف الآمنة فقط وتحديد الحالة، مراجعة التعارضات، مقارنة المعرفات والإيصالات والتاريخ بعد التنفيذ وإعادة الخطة. لا تستورد الأسماء مباشرة إلى Sheet.
- لوحة غرفة العمليات: تبويب الغاز ← إدارة واستيراد وتحديث الوكلاء Excel ← استعادة من التقارير/رفع Excel ← تحديد ورقة وترويسات ← معاينة ← اختيار صفوف وحالة ← اعتماد ومتابعة الإيصالات. التصدير والتعديل وسجل التاريخ والمراجعة في النافذة نفسها. في المديرية الحفظ المركزي عند الاتصال، وعند الانقطاع الطلب معلق في outbox لا يعد نجاحاً مركزياً.
- المتصفح الحديث يحتاج IndexedDB وWeb Locks؛ لا ادعاء استرداد جهاز لم يفتح الصفحة أو متصفح حُذفت بياناته. الترحيل الاحتياطي يرفع مرشح مراجعة ولا يعتمد مجهولاً تلقائياً.
