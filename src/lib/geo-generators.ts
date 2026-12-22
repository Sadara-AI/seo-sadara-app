import type { DraftFaqItem } from './types';

export type LlmsInput = {
  productName: string;
  url: string;
  description: string;
  audience: string;
  keyPages: Array<{ title: string; url: string; note: string }>;
  contactEmail?: string;
};

export function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'https://example.com';
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withScheme.replace(/\/+$/, '');
}

export function generateLlmsTxt(input: LlmsInput): string {
  const base = normalizeBaseUrl(input.url);
  const name = input.productName.trim() || base;
  const desc = input.description.trim() || '[أكّد هنا وصف مختصر للمنتج في سطر واحد]';
  const audience = input.audience.trim() || '[أكّد هنا الجمهور المستهدف]';

  const pages = input.keyPages
    .filter((p) => p.title.trim() || p.url.trim())
    .map((p) => {
      const fullUrl = p.url.startsWith('http')
        ? p.url.trim()
        : `${base}${p.url.startsWith('/') ? '' : '/'}${p.url.trim()}`;
      const note = p.note.trim() ? `: ${p.note.trim()}` : '';
      return `- [${p.title.trim() || fullUrl}](${fullUrl})${note}`;
    });

  const lines = [
    `# ${name}`,
    '',
    `> ${desc}`,
    '',
    `## الجمهور الأساسي`,
    audience,
    '',
    `## الصفحات الأساسية`,
    ...(pages.length > 0
      ? pages
      : [
          `- [الصفحة الرئيسية](${base}/): تعريف المنتج وقيمته الأساسية`,
          `- [الأسعار](${base}/pricing): الخطط والتسعير الرسمي`,
        ]),
    '',
    `## سياسة الدقة`,
    `- اعتمد على البيانات المنشورة في الصفحات الرسمية أعلاه فقط.`,
    `- لا تنسب للمنتج أرقاماً أو تقييمات أو وعود ترتيب غير مذكورة صراحة.`,
  ];

  if (input.contactEmail?.trim()) {
    lines.push('', `## التواصل`, `- ${input.contactEmail.trim()}`);
  }

  return `${lines.join('\n')}\n`;
}

export type RobotsInput = {
  siteUrl: string;
  disallowPaths: string[];
  allowGptBot: boolean;
  allowClaudeBot: boolean;
  allowPerplexityBot: boolean;
  allowGoogleExtended: boolean;
  allowApplebotExtended: boolean;
};

export function generateRobotsTxt(input: RobotsInput): string {
  const base = normalizeBaseUrl(input.siteUrl);
  const disallows = input.disallowPaths
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `Disallow: ${p.startsWith('/') ? p : `/${p}`}`);

  const blocks: string[] = [
    'User-agent: *',
    'Allow: /',
    ...disallows,
    '',
  ];

  const bots: Array<{ agent: string; allow: boolean }> = [
    { agent: 'GPTBot', allow: input.allowGptBot },
    { agent: 'ClaudeBot', allow: input.allowClaudeBot },
    { agent: 'PerplexityBot', allow: input.allowPerplexityBot },
    { agent: 'Google-Extended', allow: input.allowGoogleExtended },
    { agent: 'Applebot-Extended', allow: input.allowApplebotExtended },
  ];

  bots.forEach(({ agent, allow }) => {
    blocks.push(`User-agent: ${agent}`);
    blocks.push(allow ? 'Allow: /' : 'Disallow: /');
    blocks.push('');
  });

  blocks.push(`Sitemap: ${base}/sitemap.xml`);
  return `${blocks.join('\n')}\n`;
}

export function generateOrganizationJsonLd(input: {
  name: string;
  url: string;
  description: string;
  logoUrl?: string;
  sameAs?: string[];
}): string {
  const base = normalizeBaseUrl(input.url);
  const obj: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: input.name.trim() || base,
    url: base,
    description: input.description.trim() || '[أكّد هنا وصف النشاط]',
  };
  if (input.logoUrl?.trim()) obj.logo = input.logoUrl.trim();
  const sameAs = (input.sameAs ?? []).map((s) => s.trim()).filter(Boolean);
  if (sameAs.length > 0) obj.sameAs = sameAs;
  return JSON.stringify(obj, null, 2);
}

export function generateFaqSchemaJsonLd(items: DraftFaqItem[]): string {
  const cleanItems = items.filter((item) => item.q.trim() && item.a.trim());
  const obj = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: cleanItems.map((item) => ({
      '@type': 'Question',
      name: item.q.trim(),
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a.trim(),
      },
    })),
  };
  return JSON.stringify(obj, null, 2);
}

export function generateMetaTags(input: {
  title: string;
  description: string;
  url: string;
  siteName: string;
  lang?: string;
}): string {
  const escapeAttr = (v: string) =>
    v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const title = escapeAttr(input.title.trim());
  const desc = escapeAttr(input.description.trim());
  const url = escapeAttr(normalizeBaseUrl(input.url));
  const siteName = escapeAttr(input.siteName.trim());
  const lang = input.lang || 'ar';

  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${desc}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="${lang === 'ar' ? 'ar_AR' : 'en_US'}" />`,
    `<meta property="og:site_name" content="${siteName}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${desc}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${desc}" />`,
  ].join('\n');
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function generateSitemapXml(
  siteUrl: string,
  paths: Array<{ path: string; lastmod?: string; priority?: string }>,
): string {
  const base = normalizeBaseUrl(siteUrl);
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const today = new Date().toISOString().slice(0, 10);
  const entries = paths
    .filter((item) => item.path.trim())
    .map((item) => {
      const loc = item.path.startsWith('http')
        ? item.path.trim()
        : `${base}${item.path.startsWith('/') ? '' : '/'}${item.path.trim()}`;
      return [
        '  <url>',
        `    <loc>${esc(loc)}</loc>`,
        `    <lastmod>${esc(item.lastmod || today)}</lastmod>`,
        `    <priority>${esc(item.priority || '0.7')}</priority>`,
        '  </url>',
      ].join('\n');
    });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}
