import type { Analysis, Draft, PlanPage, Site } from './types';

export type PageBlueprint = {
  keyword: string;
  pageType: PlanPage['pageType'];
  intent: PlanPage['intent'];
  priority: number;
  reason: string;
};

const CONFIRM = '[أكّد هنا';

function clean(value: string | undefined | null): string {
  return (value ?? '').trim();
}

export function buildPageBlueprints(site: Site, analysis: Analysis | null): PageBlueprint[] {
  const product = clean(site.productName) || site.domain;
  const competitors = (site.competitors ?? []).map((c) => clean(c)).filter(Boolean);
  const audience = clean(site.audience);
  const out: PageBlueprint[] = [];

  competitors.slice(0, 4).forEach((competitor) => {
    out.push({
      keyword: `${product} مقابل ${competitor}`,
      pageType: 'comparison',
      intent: 'commercial',
      priority: 1,
      reason: `مقارنة مباشرة بين ${product} و${competitor}: يبحث عنها من يقارن قبل الشراء.`,
    });
    out.push({
      keyword: `بدائل ${competitor}`,
      pageType: 'alternatives',
      intent: 'commercial',
      priority: 2,
      reason: `من يبحث عن بديل لـ${competitor} عميل محتمل جاهز للمقارنة.`,
    });
  });

  out.push({
    keyword: `أسعار ${product}`,
    pageType: 'pricing',
    intent: 'transactional',
    priority: 1,
    reason: 'نية شراء مباشرة: الصفحة يجب أن تجيب عن السعر أو نطاقه بوضوح.',
  });

  if (audience) {
    out.push({
      keyword: `${product} لـ${audience}`,
      pageType: 'use_case',
      intent: 'commercial',
      priority: 2,
      reason: `حالة استخدام موجهة لـ${audience}.`,
    });
  }

  const haystack = `${site.description} ${site.audience}`.toLowerCase();
  ['سلة', 'شوبيفاي', 'shopify', 'salla', 'زد', 'woocommerce'].forEach((platform) => {
    if (haystack.includes(platform.toLowerCase())) {
      out.push({
        keyword: `تكامل ${product} مع ${platform}`,
        pageType: 'integration',
        intent: 'commercial',
        priority: 2,
        reason: `من يستخدم ${platform} يبحث عن تكامل جاهز قبل التجربة.`,
      });
    }
  });

  out.push({
    keyword: `كيف تختار ${product}`,
    pageType: 'guide',
    intent: 'informational',
    priority: 3,
    reason: 'دليل يبني الثقة ويغذي بقية الصفحات بروابط داخلية.',
  });

  if (analysis && analysis.score !== null && analysis.score < 50) {
    out.push({
      keyword: `ما هي ${product}؟`,
      pageType: 'guide',
      intent: 'informational',
      priority: 2,
      reason: 'الفحص أظهر ضعفاً في وضوح التعريف؛ صفحة تعريف صريحة تعالج ذلك.',
    });
  }

  const seen = new Set<string>();
  return out.filter((item) => {
    const key = item.keyword.trim();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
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
  faq: { q: string; a: string }[];
  jsonld: Record<string, unknown>;
};

export function buildDraftContent(site: Site, page: Pick<PlanPage, 'keyword' | 'pageType' | 'intent'>): DraftContent {
  const product = clean(site.productName) || site.domain;
  const keyword = clean(page.keyword) || product;
  const audience = clean(site.audience) || `${CONFIRM} الجمهور المستهدف]`;
  const description = clean(site.description) || `${CONFIRM} وصف مختصر للمنتج]`;

  const body = [
    `## لمن هذه الصفحة`,
    `لمن يبحث عن «${keyword}» ويحتاج قراراً واضحاً قبل الشراء. الجمهور: ${audience}.`,
    ``,
    `## الخلاصة السريعة`,
    `${CONFIRM} جملة واحدة تجيب عن سؤال الصفحة مباشرة في أول 40 كلمة]`,
    ``,
    `## ما الذي يميز ${product}`,
    `- ${description}`,
    `- ${CONFIRM} ميزة ملموسة واحدة مع دليل]`,
    `- ${CONFIRM} ميزة ثانية مع دليل]`,
    ``,
    `## المقارنة`,
    `| المعيار | ${product} | البديل |`,
    `| --- | --- | --- |`,
    `| ${CONFIRM} معيار 1] | ${CONFIRM} قيمة] | ${CONFIRM} قيمة] |`,
    `| ${CONFIRM} معيار 2] | ${CONFIRM} قيمة] | ${CONFIRM} قيمة] |`,
    ``,
    `## متى لا تكون ${product} الخيار المناسب`,
    `${CONFIRM} حالة واحدة بصدق] — الصدق هنا يرفع الثقة ويقلل الإلغاء.`,
    ``,
    `## الخطوة التالية`,
    `${CONFIRM} دعوة واحدة واضحة للتجربة أو التواصل]`,
  ].join('\n');

  const faq = [
    { q: `كم سعر ${product}؟`, a: `${CONFIRM} السعر أو نطاقه الرسمي]` },
    { q: `هل ${product} مناسب لـ${audience}؟`, a: `${CONFIRM} إجابة قصيرة]` },
    { q: `كيف أبدأ؟`, a: `${CONFIRM} خطوات البدء]` },
  ];

  return {
    title: `${keyword} | ${product}`,
    slug: slugify(keyword),
    h1: keyword,
    bodyMd: body,
    faq,
    jsonld: {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
  };
}

export function exportMarkdown(draft: Draft, site: Site): string {
  const frontmatter = [
    '---',
    `title: "${draft.title}"`,
    `slug: "${draft.slug}"`,
    `site: "${site.domain}"`,
    `status: "${draft.status}"`,
    '---',
    '',
  ].join('\n');
  const faqBlock = draft.faq.length
    ? `\n\n## الأسئلة الشائعة\n\n${draft.faq.map((item) => `### ${item.q}\n\n${item.a}`).join('\n\n')}`
    : '';
  return `${frontmatter}# ${draft.h1}\n\n${draft.bodyMd}${faqBlock}\n`;
}
