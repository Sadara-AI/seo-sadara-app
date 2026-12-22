import type { Analysis, Draft, DraftFaqItem, PlanPage, Site } from './types';

export type PageBlueprint = {
  keyword: string;
  pageType: PlanPage['pageType'];
  intent: PlanPage['intent'];
  priority: number;
  reason: string;
  scheduledFor: string;
};

export const CONFIRM_MARKER = '[أكّد هنا';
const PLACEHOLDER_REGEX = /\[أكّد هنا[^\]]*\]/g;

function clean(value: string | undefined | null): string {
  return (value ?? '').trim();
}

export function suggestScheduleDate(index: number, baseDate = new Date()): string {
  const daysOffset = 2 + Math.floor(index / 2) * 4 + (index % 2) * 2;
  const target = new Date(baseDate.getTime());
  target.setDate(target.getDate() + daysOffset);
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, '0');
  const day = String(target.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildPageBlueprints(site: Site, analysis: Analysis | null): PageBlueprint[] {
  const product = clean(site.productName) || site.domain;
  const competitors = (site.competitors ?? []).map((c) => clean(c)).filter(Boolean);
  const audience = clean(site.audience);
  const raw: Array<Omit<PageBlueprint, 'scheduledFor'>> = [];

  competitors.slice(0, 5).forEach((competitor) => {
    raw.push({
      keyword: `${product} مقابل ${competitor}`,
      pageType: 'comparison',
      intent: 'commercial',
      priority: 1,
      reason: `مقارنة مباشرة بين ${product} و${competitor}: يبحث عنها من يوازن بين خيارين قبل قرار الشراء.`,
    });
    raw.push({
      keyword: `بدائل ${competitor}`,
      pageType: 'alternatives',
      intent: 'commercial',
      priority: 2,
      reason: `من يبحث عن بديل لـ${competitor} لديه نية واضحة لاستكشاف خيارات أخرى مناسبة.`,
    });
  });

  raw.push({
    keyword: `أسعار ${product}`,
    pageType: 'pricing',
    intent: 'transactional',
    priority: 1,
    reason: 'نية شراء مباشرة: صفحة واضحة للخطط أو نطاق السعر تمنع خروج الزائر وهو محتار.',
  });

  raw.push({
    keyword: `هل يستحق ${product} التجربة؟`,
    pageType: 'pricing',
    intent: 'commercial',
    priority: 2,
    reason: 'تجيب عن سؤال القيمة مقابل التكلفة بصدق ومن دون مبالغة أو وعود غير مثبتة.',
  });

  if (audience) {
    raw.push({
      keyword: `${product} لـ${audience}`,
      pageType: 'use_case',
      intent: 'commercial',
      priority: 1,
      reason: `صفحة حالة استخدام مخصصة مباشرة لـ${audience} تشرح كيف يحل المنتج مشكلتهم.`,
    });
    raw.push({
      keyword: `كيف يستفيد ${audience} من ${product}`,
      pageType: 'use_case',
      intent: 'informational',
      priority: 3,
      reason: 'تبني ثقة قبل التجربة وتغذّي صفحة الأسعار والمقارنات بروابط داخلية.',
    });
  }

  const haystack = `${site.description} ${site.audience} ${site.productName}`.toLowerCase();
  const platforms: Array<{ token: string; label: string }> = [
    { token: 'سلة', label: 'سلة' },
    { token: 'salla', label: 'سلة' },
    { token: 'زد', label: 'زد' },
    { token: 'zid', label: 'زد' },
    { token: 'شوبيفاي', label: 'Shopify' },
    { token: 'shopify', label: 'Shopify' },
    { token: 'woocommerce', label: 'WooCommerce' },
    { token: 'ووكومرس', label: 'WooCommerce' },
    { token: 'ووردبريس', label: 'WordPress' },
    { token: 'wordpress', label: 'WordPress' },
    { token: 'تمارا', label: 'تمارا' },
    { token: 'تابي', label: 'تابي' },
    { token: 'ميسر', label: 'ميسر' },
    { token: 'stripe', label: 'Stripe' },
  ];
  const seenPlatforms = new Set<string>();
  platforms.forEach(({ token, label }) => {
    if (haystack.includes(token) && !seenPlatforms.has(label)) {
      seenPlatforms.add(label);
      raw.push({
        keyword: `تكامل ${product} مع ${label}`,
        pageType: 'integration',
        intent: 'commercial',
        priority: 2,
        reason: `عملاء ${label} يبحثون عن توافق واضح قبل الاشتراك أو التثبيت.`,
      });
    }
  });

  raw.push({
    keyword: `كيف تختار ${product} المناسب لك`,
    pageType: 'guide',
    intent: 'informational',
    priority: 3,
    reason: 'دليل شراء يرفع الفهم ويبني سلطة موضوعية مع روابط داخلية إلى صفحات القرار.',
  });

  raw.push({
    keyword: `الأسئلة الشائعة حول ${product}`,
    pageType: 'guide',
    intent: 'informational',
    priority: 2,
    reason: 'صفحة مركزة بأسئلة صريحة ومنظمة بصيغة FAQPage ليسهل فهمها في البحث وإجابات AI.',
  });

  if (analysis) {
    if (analysis.score !== null && analysis.score < 60) {
      raw.push({
        keyword: `ما هو ${product} وكيف يعمل؟`,
        pageType: 'guide',
        intent: 'informational',
        priority: 1,
        reason: 'الفحص أظهر ضعفاً في وضوح التعريف؛ صفحة تعريف مباشرة تعالج ذلك.',
      });
    }
    if (analysis.metrics.hasSchema === false) {
      raw.push({
        keyword: `مراجعة سريعة لمزايا وحدود ${product}`,
        pageType: 'use_case',
        intent: 'commercial',
        priority: 2,
        reason: 'غياب البيانات المنظمة (Schema) يعني فرصة لصفحة منظمة بعناصر FAQPage واضحة.',
      });
    }
    if (analysis.metrics.hasLlms === false) {
      raw.push({
        keyword: `دليل البدء السريع مع ${product}`,
        pageType: 'guide',
        intent: 'informational',
        priority: 2,
        reason: 'مع غياب llms.txt، وجود صفحة بداية مختصرة يسهل تلخيص المنتج لمحركات الإجابة.',
      });
    }
  }

  const seen = new Set<string>();
  const unique = raw.filter((item) => {
    const key = item.keyword.trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return unique
    .sort((a, b) => a.priority - b.priority)
    .map((item, idx) => ({
      ...item,
      scheduledFor: suggestScheduleDate(idx),
    }));
}

export function slugify(keyword: string): string {
  return keyword
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export type DraftContent = {
  title: string;
  slug: string;
  h1: string;
  bodyMd: string;
  faq: DraftFaqItem[];
  jsonld: Record<string, unknown>;
};

export function buildFaqJsonLd(faq: DraftFaqItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

function buildBodyByType(
  pageType: PlanPage['pageType'],
  product: string,
  keyword: string,
  audience: string,
  description: string,
): string {
  switch (pageType) {
    case 'comparison':
      return [
        `## لمن هذه المقارنة`,
        `لمن يبحث عن «${keyword}» ويريد مقارنة هادئة وشفافة قبل اختيار الحل الأنسب. الجمهور الأساسي: ${audience}.`,
        '',
        `## الخلاصة السريعة`,
        `${CONFIRM_MARKER} اكتب جملة واحدة صادقة توضح متى يناسب ${product} ومتى يناسب البديل في أول 40 كلمة]`,
        '',
        `## جدول المقارنة السريع`,
        `| المعيار | ${product} | البديل |`,
        `| --- | --- | --- |`,
        `| الفئة المستهدفة | ${audience} | ${CONFIRM_MARKER} جمهور البديل الموثق] |`,
        `| نقطة القوة الأساسية | ${description} | ${CONFIRM_MARKER} ميزة موثقة من موقع البديل] |`,
        `| التسعير | ${CONFIRM_MARKER} السعر أو نطاقه الرسمي] | ${CONFIRM_MARKER} سعر البديل الرسمي وتاريخ التحقق] |`,
        `| دعم اللغة العربية | ${CONFIRM_MARKER} مستوى الدعم الفعلي] | ${CONFIRM_MARKER} مستوى الدعم لدى البديل] |`,
        `| سهولة البدء | ${CONFIRM_MARKER} خطوات التفعيل الفعلية] | ${CONFIRM_MARKER} خطوات البدء لدى البديل] |`,
        '',
        `## متى تختار ${product}`,
        `- ${CONFIRM_MARKER} حالة عملية أولى يبرز فيها المنتج مع دليل]`,
        `- ${CONFIRM_MARKER} حالة عملية ثانية مع دليل أو رابط لتجربة]`,
        '',
        `## متى لا يكون ${product} الخيار المناسب`,
        `${CONFIRM_MARKER} اذكر حالة واحدة بصدق يناسب فيها خيار آخر] — الصدق في هذه الفقرة يرفع الثقة ويقلل الإلغاء.`,
        '',
        `## الخطوة التالية`,
        `${CONFIRM_MARKER} دعوة واحدة واضحة للتجربة أو طلب عرض توضيحي]`,
      ].join('\n');

    case 'alternatives':
      return [
        `## لماذا يبحث البعض عن بديل`,
        `هذه الصفحة تساعد من يبحث عن «${keyword}» على تقييم الخيارات بناءً على معايير واضحة بدل الوعود العامة.`,
        '',
        `## أهم معايير اختيار البديل`,
        `- التوافق مع احتياج: ${audience}`,
        `- وضوح التسعير وشروط الإلغاء قبل الاشتراك`,
        `- ${CONFIRM_MARKER} معيار فني أو تشغيلي مهم في مجالك]`,
        '',
        `## لماذا يُعد ${product} ضمن الخيارات`,
        `${description}`,
        `- ${CONFIRM_MARKER} ميزة ملموسة واحدة مع دليل]`,
        `- ${CONFIRM_MARKER} نقطة تميّز في تجربة الاستخدام أو الدعم العربي]`,
        '',
        `## مقارنة مختصرة قبل الانتقال`,
        `| الخيار | مناسب لـ | نقطة تحتاج تحقق |`,
        `| --- | --- | --- |`,
        `| ${product} | ${audience} | ${CONFIRM_MARKER} شرط أو قيد يجب معرفته مسبقاً] |`,
        `| خيارات أخرى | ${CONFIRM_MARKER} شريحة مختلفة] | ${CONFIRM_MARKER} تحقق من السعر والمزايا الرسمية] |`,
        '',
        `## خطوات الانتقال بدون تعطيل`,
        `1. ${CONFIRM_MARKER} خطوة تجهيز البيانات أو الإعدادات الحالية]`,
        `2. ${CONFIRM_MARKER} خطوة التجربة الأولية قبل الاعتماد الكامل]`,
        `3. ${CONFIRM_MARKER} معيار الحكم على نجاح الانتقال]`,
      ].join('\n');

    case 'pricing':
      return [
        `## نظرة واضحة على التسعير`,
        `لمن يبحث عن «${keyword}» ويريد معرفة ما يحصل عليه مقابل كل خطة من دون مفاجآت. الجمهور: ${audience}.`,
        '',
        `## ملخص الخطط المتاحة`,
        `| الخطة | مناسبة لـ | السعر | أبرز ما تشمله |`,
        `| --- | --- | --- | --- |`,
        `| البداية | ${CONFIRM_MARKER} شريحة الخطة الأولى] | ${CONFIRM_MARKER} السعر الرسمي أو مجاني] | ${CONFIRM_MARKER} أهم ميزة وحد استخدام] |`,
        `| النمو | ${CONFIRM_MARKER} شريحة الخطة المتوسطة] | ${CONFIRM_MARKER} السعر الرسمي] | ${CONFIRM_MARKER} أهم مزايا إضافية] |`,
        `| الأعمال | ${CONFIRM_MARKER} شريحة الفرق أو الشركات] | ${CONFIRM_MARKER} السعر أو حسب الاتفاق] | ${CONFIRM_MARKER} ما يميز خطة الأعمال] |`,
        '',
        `## ما الذي يؤثر على التكلفة؟`,
        `- ${CONFIRM_MARKER} عامل أول: عدد المستخدمين أو الطلبات أو الصفحات]`,
        `- ${CONFIRM_MARKER} عامل ثانٍ: الخصم السنوي إن وجد]`,
        '',
        `## متى تكون الخطط المدفوعة غير ضرورية؟`,
        `${CONFIRM_MARKER} اذكر بصدق متى تكفي الخطة المجانية أو لا يحتاج الزائر للاشتراك الآن].`,
        '',
        `## ابدأ بخطوة واضحة`,
        `${CONFIRM_MARKER} رابط أو دعوة واحدة للتجربة أو التواصل للاستشارة].`,
      ].join('\n');

    case 'integration':
      return [
        `## نظرة عامة على التكامل`,
        `دليل عملي لكل من يبحث عن «${keyword}» ليرى كيف يعمل الربط فعلياً قبل تفعيله. المنتج: ${product}.`,
        '',
        `## المتطلبات قبل البدء`,
        `- حساب فعّال على ${product}`,
        `- ${CONFIRM_MARKER} نوع الصلاحية أو الخطة المطلوبة للربط]`,
        `- ${CONFIRM_MARKER} أي إعداد مسبق يجب التأكد منه]`,
        '',
        `## خطوات الربط بالتسلسل`,
        `1. ${CONFIRM_MARKER} الخطوة الأولى من لوحة التحكم]`,
        `2. ${CONFIRM_MARKER} الخطوة الثانية لنسخ المفتاح أو ربط الحساب]`,
        `3. ${CONFIRM_MARKER} الخطوة الثالثة لاختبار أن الربط يعمل فعلاً]`,
        '',
        `## ماذا يحدث بعد نجاح التكامل؟`,
        `- ${description}`,
        `- ${CONFIRM_MARKER} أثر تشغيلي حقيقي بدون أرقام مختلقة]`,
        '',
        `## حدود التكامل وملاحظات مهمة`,
        `${CONFIRM_MARKER} اذكر أي قيد أو ميزة غير مدعومة في هذا التكامل حالياً].`,
      ].join('\n');

    case 'use_case':
      return [
        `## التحدي الذي تواجهه هذه الفئة`,
        `إذا كنت ضمن ${audience} وتبحث عن «${keyword}»، فالمشكلة عادة تبدأ من: ${CONFIRM_MARKER} وصف المشكلة اليومية في جملتين].`,
        '',
        `## كيف يساعد ${product} عملياً`,
        `${description}`,
        `- ${CONFIRM_MARKER} خطوة أو ميزة تحل جزءاً محدداً من المشكلة]`,
        `- ${CONFIRM_MARKER} كيف يظهر الفرق في العمل اليومي دون وعود مبالغ فيها]`,
        '',
        `## خطوات التطبيق من البداية`,
        `1. ${CONFIRM_MARKER} نقطة البداية والأولوية الأولى]`,
        `2. ${CONFIRM_MARKER} الإعداد الأساسي]`,
        `3. ${CONFIRM_MARKER} طريقة مراجعة النتيجة على أرض الواقع]`,
        '',
        `## هل يناسبك هذا الحل؟`,
        `- **يناسبك إذا:** ${CONFIRM_MARKER} شرط 1 واضح]`,
        `- **قد لا يناسبك إذا:** ${CONFIRM_MARKER} شرط 2 واضح بصدق]`,
      ].join('\n');

    case 'guide':
    default:
      return [
        `## لمن هذا الدليل`,
        `لمن يبحث عن «${keyword}» ويحتاج إطاراً واضحاً يبني عليه قراره. الجمهور: ${audience}.`,
        '',
        `## الإجابة المختصرة`,
        `${CONFIRM_MARKER} لخّص الإجابة الأساسية في 40 كلمة مباشرة تسهّل الفهم والاقتباس]`,
        '',
        `## أهم النقاط التي يجب التحقق منها`,
        `- ${description}`,
        `- ${CONFIRM_MARKER} نقطة عملية أولى مع مثال]`,
        `- ${CONFIRM_MARKER} نقطة عملية ثانية مع معيار تحقق]`,
        `- ${CONFIRM_MARKER} خطأ شائع يجب تجنّبه]`,
        '',
        `## خطة عمل سريعة`,
        `1. ${CONFIRM_MARKER} الخطوة الأولى اليوم]`,
        `2. ${CONFIRM_MARKER} الخطوة الثانية بعد المراجعة]`,
        `3. ${CONFIRM_MARKER} الخطوة الثالثة للقياس الفعلي من مصدر حقيقي]`,
        '',
        `## الخطوة التالية`,
        `${CONFIRM_MARKER} دعوة واحدة هادئة للتجربة أو قراءة صفحة المقارنة أو الأسعار].`,
      ].join('\n');
  }
}

export function buildDraftContent(
  site: Site,
  page: Pick<PlanPage, 'keyword' | 'pageType' | 'intent'>,
): DraftContent {
  const product = clean(site.productName) || site.domain;
  const keyword = clean(page.keyword) || product;
  const audience = clean(site.audience) || `${CONFIRM_MARKER} الجمهور المستهدف]`;
  const description = clean(site.description) || `${CONFIRM_MARKER} وصف مختصر للمنتج]`;

  const bodyMd = buildBodyByType(page.pageType, product, keyword, audience, description);

  const faq: DraftFaqItem[] = [
    { q: `كم سعر ${product}؟`, a: `${CONFIRM_MARKER} السعر الرسمي أو نطاقه الحالي]` },
    { q: `هل ${product} مناسب لـ${audience}؟`, a: `${CONFIRM_MARKER} إجابة مختصرة وصادقة]` },
    { q: `كيف أبدأ تجربة ${product}؟`, a: `${CONFIRM_MARKER} خطوات البدء الفعلية ومدة التجربة إن وجدت]` },
  ];

  return {
    title: `${keyword} | ${product}`,
    slug: slugify(keyword),
    h1: keyword,
    bodyMd,
    faq,
    jsonld: buildFaqJsonLd(faq),
  };
}

export type DraftReadinessCheck = {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
};

export type DraftReadiness = {
  score: number;
  unfilledCount: number;
  unfilledMatches: string[];
  wordCount: number;
  headingCount: number;
  faqCount: number;
  checks: DraftReadinessCheck[];
};

export function extractUnfilledPlaceholders(text: string): string[] {
  const matches = text.match(PLACEHOLDER_REGEX);
  return matches ? [...matches] : [];
}

export function analyzeDraftReadiness(
  draft: Pick<Draft, 'title' | 'slug' | 'h1' | 'bodyMd' | 'faq' | 'jsonld'>,
): DraftReadiness {
  const faqText = draft.faq.map((item) => `${item.q} ${item.a}`).join(' ');
  const combined = `${draft.title}\n${draft.h1}\n${draft.bodyMd}\n${faqText}`;
  const unfilledMatches = extractUnfilledPlaceholders(combined);
  const unfilledCount = unfilledMatches.length;

  const cleanedText = draft.bodyMd.replace(PLACEHOLDER_REGEX, ' ');
  const wordCount = cleanedText
    .replace(/[#|`*_>-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const headingCount = (draft.bodyMd.match(/^##\s+/gm) ?? []).length;
  const faqCount = draft.faq.filter((item) => item.q.trim() && item.a.trim()).length;
  const hasJsonLd = Boolean(draft.jsonld && Object.keys(draft.jsonld).length > 0);
  const titleLen = draft.title.trim().length;
  const titleOk = titleLen >= 20 && titleLen <= 68;
  const slugOk = draft.slug.trim().length >= 3;

  const checks: DraftReadinessCheck[] = [
    {
      id: 'placeholders',
      label: 'اكتمال علامات [أكّد هنا ...]',
      passed: unfilledCount === 0,
      detail:
        unfilledCount === 0
          ? 'مفيش أي علامات فاضية — المسودة خالية من البيانات المعلّقة.'
          : `لسه فيه ${unfilledCount} علامة محتاجة تأكيد منك قبل النشر.`,
    },
    {
      id: 'words',
      label: 'طول المحتوى (150+ كلمة بدون العلامات)',
      passed: wordCount >= 150,
      detail: `عدد الكلمات الفعلية: ${wordCount} كلمة.`,
    },
    {
      id: 'headings',
      label: 'هيكلة العناوين الفرعية (H2)',
      passed: headingCount >= 3,
      detail: `عدد العناوين الفرعية: ${headingCount}.`,
    },
    {
      id: 'faq',
      label: 'الأسئلة الشائعة (FAQ)',
      passed: faqCount >= 2,
      detail: `عدد الأسئلة الجاهزة: ${faqCount}.`,
    },
    {
      id: 'title',
      label: 'طول عنوان SEO (20–68 حرف)',
      passed: titleOk,
      detail: `طول العنوان الحالي: ${titleLen} حرف.`,
    },
    {
      id: 'schema',
      label: 'بيانات JSON-LD المنظمة',
      passed: hasJsonLd,
      detail: hasJsonLd ? 'مرفقة بصيغة FAQPage جاهزة للتضمين.' : 'غير مرفقة بعد.',
    },
    {
      id: 'slug',
      label: 'رابط الصفحة (Slug)',
      passed: slugOk,
      detail: slugOk ? `/${draft.slug}` : 'الرابط قصير جداً أو غير مكتمل.',
    },
  ];

  const weights: Record<string, number> = {
    placeholders: 30,
    words: 20,
    headings: 12,
    faq: 12,
    title: 10,
    schema: 10,
    slug: 6,
  };
  let score = 0;
  for (const check of checks) {
    if (check.passed) score += weights[check.id] ?? 0;
  }
  if (unfilledCount > 0) {
    const partial = Math.max(0, 20 - unfilledCount * 3);
    score += Math.min(partial, 15);
  }

  return {
    score: Math.min(100, Math.round(score)),
    unfilledCount,
    unfilledMatches,
    wordCount,
    headingCount,
    faqCount,
    checks,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInlineMarkdown(escaped: string): string {
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(
      /(\[أكّد هنا[^\]]*\])/g,
      '<mark class="sadara-confirm">$1</mark>',
    );
}

/** Safe Markdown-to-HTML renderer for Arabic editorial drafts (escapes all raw HTML). */
export function renderMarkdownToSafeHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const html: string[] = [];
  let inUl = false;
  let inOl = false;
  let inTable = false;
  let tableHeaderDone = false;

  const closeLists = () => {
    if (inUl) {
      html.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      html.push('</ol>');
      inOl = false;
    }
  };

  const closeTable = () => {
    if (inTable) {
      html.push('</tbody></table></div>');
      inTable = false;
      tableHeaderDone = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeLists();
      closeTable();
      continue;
    }

    if (line.startsWith('|') && line.endsWith('|')) {
      closeLists();
      const cells = line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim());
      if (cells.every((cell) => /^:?-{2,}:?$/.test(cell))) {
        tableHeaderDone = true;
        continue;
      }
      if (!inTable) {
        html.push('<div class="md-table-wrap"><table><thead><tr>');
        cells.forEach((cell) => {
          html.push(`<th>${formatInlineMarkdown(escapeHtml(cell))}</th>`);
        });
        html.push('</tr></thead><tbody>');
        inTable = true;
        tableHeaderDone = false;
      } else {
        if (!tableHeaderDone) tableHeaderDone = true;
        html.push('<tr>');
        cells.forEach((cell) => {
          html.push(`<td>${formatInlineMarkdown(escapeHtml(cell))}</td>`);
        });
        html.push('</tr>');
      }
      continue;
    }

    closeTable();

    if (line.startsWith('### ')) {
      closeLists();
      html.push(`<h3>${formatInlineMarkdown(escapeHtml(line.slice(4)))}</h3>`);
      continue;
    }
    if (line.startsWith('## ')) {
      closeLists();
      html.push(`<h2>${formatInlineMarkdown(escapeHtml(line.slice(3)))}</h2>`);
      continue;
    }
    if (line.startsWith('# ')) {
      closeLists();
      html.push(`<h1>${formatInlineMarkdown(escapeHtml(line.slice(2)))}</h1>`);
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      if (inOl) {
        html.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        html.push('<ul>');
        inUl = true;
      }
      html.push(`<li>${formatInlineMarkdown(escapeHtml(line.replace(/^[-*]\s+/, '')))}</li>`);
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      if (inUl) {
        html.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        html.push('<ol>');
        inOl = true;
      }
      html.push(`<li>${formatInlineMarkdown(escapeHtml(line.replace(/^\d+\.\s+/, '')))}</li>`);
      continue;
    }

    closeLists();
    html.push(`<p>${formatInlineMarkdown(escapeHtml(line))}</p>`);
  }

  closeLists();
  closeTable();
  return html.join('\n');
}

export function exportMarkdown(draft: Draft, site: Site): string {
  const frontmatter = [
    '---',
    `title: "${draft.title.replace(/"/g, '\\"')}"`,
    `slug: "${draft.slug}"`,
    `site: "${site.domain}"`,
    `status: "${draft.status}"`,
    `updated_at: "${draft.updatedAt}"`,
    '---',
    '',
  ].join('\n');
  const faqBlock = draft.faq.length
    ? `\n\n## الأسئلة الشائعة\n\n${draft.faq.map((item) => `### ${item.q}\n\n${item.a}`).join('\n\n')}`
    : '';
  return `${frontmatter}# ${draft.h1}\n\n${draft.bodyMd}${faqBlock}\n`;
}

export function exportHtml(draft: Draft, site: Site): string {
  const safeTitle = escapeHtml(draft.title);
  const safeH1 = escapeHtml(draft.h1);
  const safeDomain = escapeHtml(site.domain);
  const description = `${draft.h1} — دليل من ${site.productName || site.domain}`;
  const safeDescription = escapeHtml(description);
  const bodyHtml = renderMarkdownToSafeHtml(draft.bodyMd);
  const faqHtml = draft.faq.length
    ? `<section class="faq"><h2>الأسئلة الشائعة</h2>${draft.faq
        .map(
          (item) =>
            `<details open><summary>${escapeHtml(item.q)}</summary><p>${formatInlineMarkdown(escapeHtml(item.a))}</p></details>`,
        )
        .join('')}</section>`
    : '';
  const jsonLdSource =
    draft.jsonld && Object.keys(draft.jsonld).length > 0
      ? draft.jsonld
      : draft.faq.length > 0
        ? buildFaqJsonLd(draft.faq)
        : null;
  const jsonLdTag = jsonLdSource
    ? `<script type="application/ld+json">${JSON.stringify(jsonLdSource, null, 2).replace(/</g, '\\u003c')}</script>`
    : '';

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${safeTitle}</title>
  <meta name="description" content="${safeDescription}" />
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="${safeDescription}" />
  <meta property="og:type" content="article" />
  ${jsonLdTag}
  <style>
    body { margin: 0; font-family: 'IBM Plex Sans Arabic', 'Segoe UI', system-ui, sans-serif; background: #faf9f7; color: #292724; line-height: 1.8; }
    main { max-width: 780px; margin: 40px auto; padding: 36px 28px; background: #fff; border: 1px solid #eae7e2; border-radius: 12px; }
    .meta { color: #78726a; font-size: 14px; margin-bottom: 12px; }
    h1 { font-size: 32px; line-height: 1.3; margin: 0 0 18px; }
    h2 { font-size: 22px; margin: 28px 0 10px; border-bottom: 1px solid #eae7e2; padding-bottom: 6px; }
    h3 { font-size: 18px; margin: 18px 0 6px; }
    p, li { color: #4a4640; font-size: 16.5px; }
    .md-table-wrap { overflow-x: auto; margin: 16px 0; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #eae7e2; padding: 10px 12px; text-align: right; font-size: 15px; }
    th { background: #f5f3ef; color: #292724; }
    mark.sadara-confirm { background: #f8efe2; color: #8f3520; padding: 1px 6px; border-radius: 4px; }
    .faq details { border: 1px solid #eae7e2; border-radius: 8px; padding: 12px 14px; margin: 10px 0; background: #faf9f7; }
    .faq summary { font-weight: 700; cursor: pointer; color: #292724; }
    footer { margin-top: 32px; padding-top: 16px; border-top: 1px solid #eae7e2; color: #78726a; font-size: 13.5px; }
  </style>
</head>
<body>
  <main>
    <article>
      <div class="meta">${safeDomain} · حالة المسودة: ${escapeHtml(draft.status)}</div>
      <h1>${safeH1}</h1>
      ${bodyHtml}
      ${faqHtml}
      <footer>مُصدَّرة عبر SEO Sadara — راجع أي علامات صفراء قبل النشر النهائي.</footer>
    </article>
  </main>
</body>
</html>
`;
}
