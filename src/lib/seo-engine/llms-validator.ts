export type LlmsCheck = {
  id: string;
  label: string;
  passed: boolean;
  required?: boolean;
  weight: number;
  detail: string;
};

export type LlmsValidationResult = {
  score: number;
  band: 'strong' | 'good' | 'needs_work';
  checks: LlmsCheck[];
  linkCount: number;
  lineCount: number;
  charCount: number;
};

const MD_LINK_RE = /\[[^\]]+\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g;
const URL_RE = /https?:\/\/[^\s)]+/g;

/**
 * 9-check llms.txt validator inspired by Auriti-Labs/geo-optimizer-skill
 * and community llms.txt validators. Only H1 is required by the proposal.
 */
export function validateLlmsTxt(raw: string): LlmsValidationResult {
  const text = raw.replace(/\r\n/g, '\n').trim();
  const lines = text ? text.split('\n') : [];
  const hasH1 = /^#\s+\S+/m.test(text);
  const hasBlockquote = /^>\s+\S+/m.test(text);
  const h2Count = (text.match(/^##\s+\S+/gm) ?? []).length;
  const linkMatches = text.match(MD_LINK_RE) ?? [];
  const urls = text.match(URL_RE) ?? [];
  const allHttps = urls.length > 0 && urls.every((u) => u.startsWith('https://'));
  const hasUnfilled = /\[أكّد هنا[^\]]*\]/.test(text);
  const hasPolicyOrAbout =
    /(دقة|سياسة|ملاحظ|تحديث|عن الموقع|accuracy|policy|guidelines|about)/i.test(text);
  const hasContact =
    /(@|تواصل|contact|support|hello|mailto:)/i.test(text);
  const sizeOk = text.length >= 120 && text.length <= 12000;

  const checks: LlmsCheck[] = [
    {
      id: 'h1',
      label: 'عنوان رئيسي H1 (# اسم الموقع)',
      required: true,
      passed: hasH1,
      weight: 22,
      detail: hasH1 ? 'موجود بصيغة صحيحة.' : 'مطلوب: ابدأ الملف بسطر # اسم منتجك أو موقعك.',
    },
    {
      id: 'summary',
      label: 'ملخص تنفيذي بصيغة اقتباس (> وصف)',
      passed: hasBlockquote,
      weight: 14,
      detail: hasBlockquote
        ? 'موجود ويساعد النماذج على فهم الوظيفة الأساسية فوراً.'
        : 'أضف سطراً يبدأ بـ > يشرح ما يقدمه الموقع في جملة واحدة.',
    },
    {
      id: 'sections',
      label: 'أقسام فرعية منظمة (H2)',
      passed: h2Count >= 2,
      weight: 12,
      detail: `عدد الأقسام الفرعية: ${h2Count} (المستحسن 2 أو أكثر).`,
    },
    {
      id: 'links',
      label: 'روابط Markdown واضحة لصفحات مهمة',
      passed: linkMatches.length >= 2,
      weight: 16,
      detail: `عدد الروابط المكتشفة: ${linkMatches.length} (مثل [الأسعار](https://...)).`,
    },
    {
      id: 'https',
      label: 'استخدام روابط HTTPS كاملة وآمنة',
      passed: allHttps,
      weight: 10,
      detail:
        urls.length === 0
          ? 'لا توجد روابط كاملة (https://) بعد.'
          : allHttps
            ? 'كل الروابط تستخدم HTTPS.'
            : 'تأكد من تحويل كل الروابط إلى https://.',
    },
    {
      id: 'size',
      label: 'طول متوازن ومختصر (120–12000 حرف)',
      passed: sizeOk,
      weight: 8,
      detail: `الحجم الحالي: ${text.length} حرفاً.`,
    },
    {
      id: 'no_placeholders',
      label: 'خلو الملف من علامات [أكّد هنا ...]',
      passed: !hasUnfilled && text.length > 0,
      weight: 8,
      detail: hasUnfilled
        ? 'لسه فيه علامات [أكّد هنا ...] لم يتم استبدالها.'
        : 'لا توجد علامات معلّقة.',
    },
    {
      id: 'policy',
      label: 'إرشادات دقة أو مصادر رسمية',
      passed: hasPolicyOrAbout,
      weight: 5,
      detail: hasPolicyOrAbout
        ? 'يتضمن توجيهاً واضحاً حول دقة المعلومة.'
        : 'أضف قسماً يوضح الاعتماد على الصفحات الرسمية فقط.',
    },
    {
      id: 'contact',
      label: 'معلومة تواصل أو تعريف للعلامة',
      passed: hasContact,
      weight: 5,
      detail: hasContact ? 'موجودة.' : 'اختياري: أضف بريداً أو رابط صفحة تواصل رسمية.',
    },
  ];

  const score = checks.reduce((sum, c) => sum + (c.passed ? c.weight : 0), 0);
  const band: LlmsValidationResult['band'] =
    score >= 80 ? 'strong' : score >= 55 ? 'good' : 'needs_work';

  return {
    score,
    band,
    checks,
    linkCount: linkMatches.length,
    lineCount: lines.length,
    charCount: text.length,
  };
}
