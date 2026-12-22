# بحث مشاريع AI SEO و Autopilot وخارطة التطوير

هذا الملف يوثّق المشاريع مفتوحة المصدر ومنصات الأتمتة التي تم البحث عنها ومراجعتها (ديسمبر 2026)، وما تم أخذه وتنفيذه فعلياً داخل **صدارة SEO** بدون أرقام مختلقة وبدون الاعتماد على مفاتيح مدفوعة.

---

## 1. المشاريع والأدوات التي تمت دراستها

| المشروع / المصدر | المجال | أبرز ما يقدمه |
| --- | --- | --- |
| **NeoZi12/dispatchseo** (AGPL) | SEO Autopilot | طابور أفكار بموافقة المستخدم، مراجع تشابه (Sameness Reviewer) حتى لا تتكرر المسودات، وعرض مراحل الرحلة (Journey View)، وفتح PRs مجدولة. |
| **akhemraj/seo-autopilot** | Weekly PR Automation | أتمتة أسبوعية مقيدة بقواعد أمان صارمة ولا يُدمج أي تغيير بدون مراجعة بشرية. |
| **every-app/open-seo** (MIT) | Open-Source Semrush/Ahrefs | تدفقات متكاملة للفحص، تتبع الظهور، وتحليل المنافسين (يحتاج مفتاح بيانات خارجي مثل DataForSEO للبحث المدفوع). |
| **IamRamgarhia/BlogPilot** (MIT) | AI SEO Content Studio | استوديو محتوى بـ 39 وحدة ومنهجية، تصدير الملفات ونسخ احتياطية موثقة. |
| **Auriti-Labs/geo-optimizer-skill** | GEO / AEO Engine | فحص جاهزية الظهور في محركات الإجابة، درجة قابلة للاقتباس، وفحص `llms.txt` و`robots.txt`. |
| **BenAbitbol/seo-audit** | Technical & Graph Audit | كشف تداخل الكلمات (Cannibalization) بمعامل Jaccard بعد حذف الكلمات المتكررة (Boilerplate) — «مرشّحات وليست حكماً نهائياً»، وبناء مخطط الروابط الداخلية. |
| **zoro-seo** | Pillar & Cluster Panel | تمييز الصفحات المحورية (Pillar) والفرعية (Cluster)، كشف الصفحات اليتيمة، وتصدير `sitemap.xml` وCSV بترميز UTF-8 BOM. |
| **aldegad/awesome-geo** و **LLM Pulse** | GEO Reference | التوضيح الأمين بأن `llms.txt` مقترح اختياري منخفض التكلفة وليس عامل ترتيب مضموناً في جوجل. |
| **LibreCrawl / SEOnaut / SerpBear** | Crawling & Rank Tracking | بدائل مفتوحة المصدر لـ Screaming Frog وتتبع الترتيب (تتطلب خادم زحف أو مزود SERP). |

---

## 2. ما تم تنظيمه وبناؤه فعلياً في `src/lib/seo-engine/`

1. **`arabic-text.ts`**: تطبيع عربي ذكي (إزالة التشكيل، توحيد الألف والتاء المربوطة والياء، حذف كلمات الربط الشائعة وكلمات القالب المتكررة >40%) وحساب معامل Jaccard.
2. **`autopilot.ts`** + صفحة **`/app/autopilot`**:
   - تقييم **مرحلة السيو الحقيقية** لكل موقع (المراحل 1 إلى 5) من البيانات الفعلية فقط.
   - طابور مهام مرتّب بالأولوية مع **تشغيل دفعة آمنة** تولّد خططاً أو مسودات بحالة `pending` (لا يُنشر شيء تلقائياً).
3. **`cannibalization.ts`**: كاشف مرشّحات تداخل الكلمات المفتاحية بين صفحات الخطة والمسودات مع توصيات عملية (دمج / تمايز الزاوية / `canonical`).
4. **`internal-links.ts`**: مصفوفة **صفحة محورية / فرعية (Pillar & Cluster)**، كشف الصفحات اليتيمة، وتوليد روابط Markdown عربية جاهزة للنسخ.
5. **`sameness.ts`**: مراجع التشابه بين مسودات الموقع الواحد (فكرة DispatchSEO) لمنع تكرار النصوص.
6. **`llms-validator.ts`**: فاحص `llms.txt` من 9 معايير بدرجة 0–100، مع توضيح أمين بأنه تحسين اختياري وليس ضمان ترتيب.
7. **`csv-export.ts`**: تصدير CSV بترميز UTF-8 BOM متوافق مع Excel للغة العربية.
8. **`sitemap.xml` في `geo-generators.ts`**: توليد خريطة موقع XML جاهزة من صفحات الموقع والمسودات المعتمدة.

---

## 3. هيكل الكود المنظّم

```text
src/
  components/       # Shell, ScoreRing, DraftWorkspace
  lib/
    seo-engine/     # arabic-text, autopilot, cannibalization, internal-links,
                    # sameness, llms-validator, csv-export, index barrel
    plan-engine.ts  # قوالب الصفحات والمسودات + جاهزية النشر + تصدير MD/HTML
    geo-generators.ts # llms.txt, robots.txt, sitemap.xml, JSON-LD, Meta
    provider.ts     # الواجهة الموحّدة بين mock و supabase
  pages/            # Landing, Audit, Tools, Pricing, Auth,
                    # Overview, Autopilot, Sites, SiteDetail,
                    # Plans, DraftsHub, Growth, Billing, Settings, Admin
docs/
  RESEARCH-AND-ROADMAP.md
```

---

## 4. خارطة المراحل القادمة (عند ربط خدمات خارجية)

- **المرحلة A (بيانات حقيقية 100%):** ربط Google Search Console OAuth لاستبدال وسم «لسه ما اتقاسش» بالانطباعات والنقرات ومتوسط الترتيب الفعلي.
- **المرحلة B (زحف متعدد الصفحات):** توسيع `functions/api/analyze.ts` أو إضافة Worker مخصص لفحص حتى 20–50 صفحة من `sitemap.xml` وكشف الروابط المكسورة 404.
- **المرحلة C (نشر بموافقة على GitHub / WordPress):** تحويل أي مسودة معتمدة إلى Pull Request جاهز على مستودع الموقع أو مسودة في WordPress (أسلوب DispatchSEO).
- **المرحلة D (وضع الوكالات وتقارير العملاء):** مساحات عمل متعددة وتقرير عميل قابل للمشاركة برابط ثابت.
