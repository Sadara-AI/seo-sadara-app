// Cloudflare Pages Function: POST /api/analyze (also supports GET /api/analyze?url=...)
// Ports the crawl and audit engine from the Python MVP (seo-sadara/server.py) with zero external dependencies.
// Fetches only the homepage, robots.txt, sitemap.xml, and llms.txt with a 10s timeout and 300KB body cap.

const USER_AGENT =
  'SEO-Sadara/1.0 (+public audit: homepage, robots.txt, sitemap.xml, llms.txt)';
const FETCH_TIMEOUT_MS = 10_000;
const MAX_BYTES = 300_000;
const MAX_AUX_BYTES = 100_000;
const MAX_REDIRECTS = 5;

export type IssueLevel = 'critical' | 'warning' | 'info';

export type AnalysisIssue = {
  level: IssueLevel;
  text: string;
  fix: string;
};

export type AnalysisChecks = {
  https: boolean;
  title: string;
  title_len: number;
  meta_description: string;
  meta_description_len: number;
  h1: string[];
  h1_count: number;
  h2_count: number;
  canonical: string;
  lang: string;
  og_title: string;
  og_description: string;
  word_count: number;
  internal_links: number;
  external_links: number;
  internal_link_samples: string[];
  images: number;
  images_no_alt: number;
  schema_types: string[];
  robots_txt: boolean;
  sitemap: boolean;
  sitemap_url: string;
  sitemap_urls: number;
  llms_txt: boolean;
};

export type AnalysisResult = {
  url: string;
  final_url: string;
  http_status: number | null;
  fetched_at: string;
  error: string;
  score: number;
  checks: AnalysisChecks | Record<string, never>;
  issues: AnalysisIssue[];
};

type FetchResult = {
  status: number | null;
  finalUrl: string;
  body: string;
  error: string;
};

type PagesContext = {
  request: Request;
};

type ParsedPage = {
  title: string;
  meta: Record<string, string>;
  h1: string[];
  h2: string[];
  links: string[];
  canonical: string;
  lang: string;
  schemaTypes: string[];
  images: number;
  imagesNoAlt: number;
  wordCount: number;
};

const PENALTY: Record<IssueLevel, number> = {
  critical: 14,
  warning: 6,
  info: 2,
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '-',
  mdash: '—',
  lsquo: "'",
  rsquo: "'",
  ldquo: '"',
  rdquo: '"',
  hellip: '...',
  laquo: '«',
  raquo: '»',
  copy: '©',
  reg: '®',
  trade: '™',
  lrm: '',
  rlm: '',
};

const RESPONSE_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: RESPONSE_HEADERS,
  });
}

function nowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

function parseIpv4(host: string): number[] | null {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    octets.push(n);
  }
  return octets;
}

function isBlockedIpv4(octets: number[]): boolean {
  const [a, b] = octets;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8
  if (a === 169 && b === 254) return true; // 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a >= 224 && a <= 239) return true; // multicast 224.0.0.0/4
  return false;
}

function expandIpv6(raw: string): number[] | null {
  let addr = raw.toLowerCase();
  const zoneIdx = addr.indexOf('%');
  if (zoneIdx !== -1) addr = addr.slice(0, zoneIdx);

  // Handle embedded IPv4 tail, e.g. ::ffff:127.0.0.1
  const lastColon = addr.lastIndexOf(':');
  if (lastColon !== -1 && addr.slice(lastColon + 1).includes('.')) {
    const tail = parseIpv4(addr.slice(lastColon + 1));
    if (!tail) return null;
    const hi = ((tail[0] << 8) | tail[1]).toString(16);
    const lo = ((tail[2] << 8) | tail[3]).toString(16);
    addr = `${addr.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const halves = addr.split('::');
  if (halves.length > 2) return null;

  const parseGroups = (segment: string): number[] | null => {
    if (!segment) return [];
    const parts = segment.split(':');
    const out: number[] = [];
    for (const p of parts) {
      if (!/^[0-9a-f]{1,4}$/.test(p)) return null;
      out.push(parseInt(p, 16));
    }
    return out;
  };

  if (halves.length === 1) {
    const groups = parseGroups(halves[0]);
    return groups && groups.length === 8 ? groups : null;
  }

  const left = parseGroups(halves[0]);
  const right = parseGroups(halves[1]);
  if (!left || !right) return null;
  const missing = 8 - left.length - right.length;
  if (missing < 0) return null;
  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function isBlockedIpv6(raw: string): boolean {
  const groups = expandIpv6(raw);
  if (!groups) return true; // Reject malformed bracketed IPv6 literals.

  const isUnspecified = groups.every((g) => g === 0);
  if (isUnspecified) return true; // ::

  const isLoopback = groups.slice(0, 7).every((g) => g === 0) && groups[7] === 1;
  if (isLoopback) return true; // ::1/128

  const first = groups[0];
  if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 (unique local)
  if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 (link-local)
  if ((first & 0xff00) === 0xff00) return true; // ff00::/8 (multicast)

  // IPv4-mapped ::ffff:a.b.c.d
  const isV4Mapped =
    groups[0] === 0 &&
    groups[1] === 0 &&
    groups[2] === 0 &&
    groups[3] === 0 &&
    groups[4] === 0 &&
    groups[5] === 0xffff;
  if (isV4Mapped) {
    const octets = [
      (groups[6] >> 8) & 0xff,
      groups[6] & 0xff,
      (groups[7] >> 8) & 0xff,
      groups[7] & 0xff,
    ];
    return isBlockedIpv4(octets);
  }

  return false;
}

/**
 * SSRF guard for edge runtimes (no DNS socket API available).
 * Blocks localhost/local hostnames and private, loopback, link-local,
 * unspecified, and multicast IPv4/IPv6 literals.
 */
function isPublicHost(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase().replace(/\.+$/, '');
  if (!clean) return false;
  if (
    clean === 'localhost' ||
    clean.endsWith('.localhost') ||
    clean.endsWith('.local') ||
    clean.endsWith('.internal')
  ) {
    return false;
  }

  // Bracketed or bare IPv6 literal
  if (clean.includes(':')) {
    const unbracketed = clean.replace(/^\[|\]$/g, '');
    return !isBlockedIpv6(unbracketed);
  }

  // Dotted-quad IPv4 literal
  const v4 = parseIpv4(clean);
  if (v4) {
    return !isBlockedIpv4(v4);
  }

  // Reject single-integer / hex / octal IPv4 obfuscations (e.g. 2130706433, 0x7f000001)
  if (/^(?:0x[0-9a-f]+|\d+)$/i.test(clean)) {
    return false;
  }

  return true;
}

function normalizeUrl(raw: string): string {
  let trimmed = (raw || '').trim();
  if (!trimmed) {
    throw new Error('اكتب رابط الموقع الأول');
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('الرابط مش صالح');
  }
  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
    throw new Error('الرابط مش صالح');
  }
  parsed.hash = '';
  return parsed.toString();
}

function getCharset(contentType: string | null): string {
  if (!contentType) return 'utf-8';
  const match = contentType.match(/charset\s*=\s*["']?([^"';\s]+)/i);
  return match ? match[1].toLowerCase() : 'utf-8';
}

function decodeBytes(bytes: Uint8Array, charset: string): string {
  try {
    return new TextDecoder(charset, { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
}

async function readBodyCapped(resp: Response, maxBytes: number): Promise<Uint8Array> {
  if (!resp.body) {
    const buf = new Uint8Array(await resp.arrayBuffer());
    return buf.length > maxBytes ? buf.subarray(0, maxBytes) : buf;
  }

  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const remaining = maxBytes - total;
      if (value.byteLength > remaining) {
        chunks.push(value.subarray(0, remaining));
        total += remaining;
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

async function safeFetch(url: string, maxBytes = MAX_BYTES): Promise<FetchResult> {
  let currentUrl = url;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      let parsed: URL;
      try {
        parsed = new URL(currentUrl);
      } catch {
        return {
          status: null,
          finalUrl: currentUrl,
          body: '',
          error: 'الرابط مش صالح',
        };
      }

      if (
        (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
        !isPublicHost(parsed.hostname)
      ) {
        return {
          status: null,
          finalUrl: currentUrl,
          body: '',
          error: 'الدومين مش بيتحل لعنوان عام (أو محلي/خاص) — التحليل الخارجي مرفوض للأمان',
        };
      }

      const resp = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml,text/plain,application/xml,*/*;q=0.8',
        },
      });

      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get('location');
        if (!location) {
          return {
            status: resp.status,
            finalUrl: currentUrl,
            body: '',
            error: `الموقع رد بـ HTTP ${resp.status}`,
          };
        }
        if (hop === MAX_REDIRECTS) {
          return {
            status: resp.status,
            finalUrl: currentUrl,
            body: '',
            error: 'عدد التحويلات (redirects) أكبر من المسموح',
          };
        }
        await resp.body?.cancel().catch(() => {});
        currentUrl = new URL(location, currentUrl).toString();
        continue;
      }

      const bytes = await readBodyCapped(resp, Math.min(maxBytes, MAX_BYTES));
      const body = decodeBytes(bytes, getCharset(resp.headers.get('content-type')));
      const error = resp.status >= 400 ? `الموقع رد بـ HTTP ${resp.status}` : '';
      return {
        status: resp.status,
        finalUrl: resp.url || currentUrl,
        body,
        error,
      };
    }

    return {
      status: null,
      finalUrl: currentUrl,
      body: '',
      error: 'عدد التحويلات (redirects) أكبر من المسموح',
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const message = isTimeout
      ? 'انتهت مهلة الاتصال (10 ثواني)'
      : `معرفناش نوصل للموقع: ${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}`;
    return {
      status: null,
      finalUrl: currentUrl,
      body: '',
      error: message,
    };
  } finally {
    clearTimeout(timer);
  }
}

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (full, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith('#x')) {
      const cp = parseInt(lower.slice(2), 16);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
    }
    if (lower.startsWith('#')) {
      const cp = parseInt(lower.slice(1), 10);
      return Number.isFinite(cp) && cp >= 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : full;
    }
    return lower in NAMED_ENTITIES ? NAMED_ENTITIES[lower] : full;
  });
}

function parseAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z_:][a-zA-Z0-9_.:-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(attrString)) !== null) {
    const name = match[1].toLowerCase();
    const rawVal = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[name] = decodeHtmlEntities(rawVal).trim();
  }
  return attrs;
}

function stripTagsAndNormalize(fragment: string): string {
  return decodeHtmlEntities(fragment.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSchemaTypes(html: string): string[] {
  const types: string[] = [];
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptRe.exec(html)) !== null) {
    const attrs = parseAttributes(match[1]);
    const typeAttr = (attrs.type || '').toLowerCase();
    if (!typeAttr.includes('ld+json')) continue;

    const rawJson = match[2].trim();
    if (!rawJson) continue;
    try {
      const data: unknown = JSON.parse(rawJson);
      const items = Array.isArray(data) ? data : [data];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const record = item as Record<string, unknown>;
        const graph = Array.isArray(record['@graph']) ? record['@graph'] : [record];
        for (const node of graph) {
          if (!node || typeof node !== 'object') continue;
          const t = (node as Record<string, unknown>)['@type'];
          if (typeof t === 'string' && t.trim()) {
            types.push(t.trim());
          } else if (Array.isArray(t)) {
            for (const entry of t) {
              if (typeof entry === 'string' && entry.trim()) {
                types.push(entry.trim());
              }
            }
          }
        }
      }
    } catch {
      types.push('(JSON-LD غير صالح)');
    }
  }

  return Array.from(new Set(types)).sort();
}

function parseHtml(rawHtml: string): ParsedPage {
  // Remove HTML comments first so commented-out tags never pollute metrics.
  const withoutComments = rawHtml.replace(/<!--[\s\S]*?-->/g, ' ');

  let lang = '';
  const htmlTagMatch = withoutComments.match(/<html\b([^>]*)>/i);
  if (htmlTagMatch) {
    lang = parseAttributes(htmlTagMatch[1]).lang || '';
  }

  let title = '';
  const titleMatch = withoutComments.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  if (titleMatch) {
    title = stripTagsAndNormalize(titleMatch[1]);
  }

  const meta: Record<string, string> = {};
  const metaRe = /<meta\b([^>]*)>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaRe.exec(withoutComments)) !== null) {
    const attrs = parseAttributes(match[1]);
    const key = (attrs.name || attrs.property || '').toLowerCase();
    if (key && attrs.content) {
      meta[key] = attrs.content;
    }
  }

  let canonical = '';
  const linkRe = /<link\b([^>]*)>/gi;
  while ((match = linkRe.exec(withoutComments)) !== null) {
    const attrs = parseAttributes(match[1]);
    const relTokens = (attrs.rel || '').toLowerCase().split(/\s+/);
    if (relTokens.includes('canonical') && attrs.href) {
      canonical = attrs.href;
      break;
    }
  }

  const h1: string[] = [];
  const h1Re = /<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/gi;
  while ((match = h1Re.exec(withoutComments)) !== null) {
    const text = stripTagsAndNormalize(match[1]);
    if (text) h1.push(text);
  }

  const h2: string[] = [];
  const h2Re = /<h2\b[^>]*>([\s\S]*?)<\/h2\s*>/gi;
  while ((match = h2Re.exec(withoutComments)) !== null) {
    const text = stripTagsAndNormalize(match[1]);
    if (text) h2.push(text);
  }

  const links: string[] = [];
  const anchorRe = /<a\b([^>]*)>/gi;
  while ((match = anchorRe.exec(withoutComments)) !== null) {
    const attrs = parseAttributes(match[1]);
    if (attrs.href) {
      links.push(attrs.href);
    }
  }

  let images = 0;
  let imagesNoAlt = 0;
  const imgRe = /<img\b([^>]*)>/gi;
  while ((match = imgRe.exec(withoutComments)) !== null) {
    images += 1;
    const attrs = parseAttributes(match[1]);
    if (!attrs.alt) {
      imagesNoAlt += 1;
    }
  }

  const schemaTypes = extractSchemaTypes(withoutComments);

  // Strip non-visible blocks before counting words.
  const visibleText = decodeHtmlEntities(
    withoutComments
      .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  );
  const wordMatches = visibleText.match(/\S+/g);
  const wordCount = wordMatches ? wordMatches.length : 0;

  return {
    title,
    meta,
    h1,
    h2,
    links,
    canonical,
    lang,
    schemaTypes,
    images,
    imagesNoAlt,
    wordCount,
  };
}

export async function analyzeUrl(rawUrl: string): Promise<AnalysisResult> {
  const url = normalizeUrl(rawUrl);
  const parsedOrigin = new URL(url).origin;

  const home = await safeFetch(url, MAX_BYTES);
  const result: AnalysisResult = {
    url,
    final_url: home.finalUrl,
    http_status: home.status,
    fetched_at: nowIso(),
    error: home.error,
    score: 0,
    checks: {},
    issues: [],
  };

  if (!home.body) {
    result.issues.push({
      level: 'critical',
      text: home.error || 'الصفحة فاضية',
      fix: 'اتأكد إن الموقع شغال ومتاح للعامة، وجرّب تاني.',
    });
    return result;
  }

  const page = parseHtml(home.body);
  const finalParsed = new URL(home.finalUrl);
  const domain = finalParsed.hostname.toLowerCase();
  const origin = finalParsed.origin || parsedOrigin;

  const internal: string[] = [];
  const external: string[] = [];
  for (const href of page.links) {
    if (/^(mailto:|tel:|javascript:|data:)/i.test(href.trim())) {
      continue;
    }
    let resolved: URL;
    try {
      resolved = new URL(href, home.finalUrl);
    } catch {
      continue;
    }
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      continue;
    }
    if (resolved.hostname.toLowerCase() === domain) {
      internal.push(resolved.toString());
    } else {
      external.push(resolved.toString());
    }
  }

  // Fetch robots.txt and llms.txt in parallel, then sitemap.xml (honoring robots.txt Sitemap directive).
  const [robots, llms] = await Promise.all([
    safeFetch(`${origin}/robots.txt`, MAX_AUX_BYTES),
    safeFetch(`${origin}/llms.txt`, MAX_AUX_BYTES),
  ]);

  const hasRobots = robots.status === 200 && robots.body.trim().length > 0;
  let sitemapUrl = `${origin}/sitemap.xml`;
  if (hasRobots) {
    const smMatch = robots.body.match(/^sitemap:\s*(\S+)/im);
    if (smMatch) {
      try {
        const resolved = new URL(smMatch[1], origin);
        if (
          (resolved.protocol === 'http:' || resolved.protocol === 'https:') &&
          isPublicHost(resolved.hostname)
        ) {
          sitemapUrl = resolved.toString();
        }
      } catch {
        // Keep default /sitemap.xml when robots.txt contains a malformed URL.
      }
    }
  }

  const sitemap = await safeFetch(sitemapUrl, MAX_BYTES);
  const hasSitemap =
    sitemap.status === 200 && /<(?:urlset|sitemapindex)\b/i.test(sitemap.body);
  const sitemapUrls = hasSitemap ? (sitemap.body.match(/<loc>/gi) || []).length : 0;

  const hasLlms =
    llms.status === 200 &&
    llms.body.trim().length > 0 &&
    !llms.body.slice(0, 200).toLowerCase().includes('<html');

  const metaDesc = page.meta.description || '';
  const checks: AnalysisChecks = {
    https: home.finalUrl.startsWith('https://'),
    title: page.title,
    title_len: page.title.length,
    meta_description: metaDesc,
    meta_description_len: metaDesc.length,
    h1: page.h1.slice(0, 5),
    h1_count: page.h1.length,
    h2_count: page.h2.length,
    canonical: page.canonical,
    lang: page.lang,
    og_title: page.meta['og:title'] || '',
    og_description: page.meta['og:description'] || '',
    word_count: page.wordCount,
    internal_links: internal.length,
    external_links: external.length,
    internal_link_samples: Array.from(new Set(internal)).sort().slice(0, 15),
    images: page.images,
    images_no_alt: page.imagesNoAlt,
    schema_types: page.schemaTypes,
    robots_txt: hasRobots,
    sitemap: hasSitemap,
    sitemap_url: sitemapUrl,
    sitemap_urls: sitemapUrls,
    llms_txt: hasLlms,
  };
  result.checks = checks;

  const issues: AnalysisIssue[] = [];
  const addIssue = (level: IssueLevel, text: string, fix: string) => {
    issues.push({ level, text, fix });
  };

  if (!checks.https) {
    addIssue('critical', 'الموقع مش HTTPS', 'فعّل شهادة SSL وحوّل كل الروابط لـ https.');
  }
  if (!page.title) {
    addIssue(
      'critical',
      'مفيش عنوان صفحة (title)',
      'اكتب عنوان واضح فيه المنتج والفايدة الأساسية.'
    );
  } else if (page.title.length < 15 || page.title.length > 65) {
    addIssue(
      'warning',
      `طول العنوان ${page.title.length} حرف (المثالي 15–65)`,
      'قصّر أو وضّح العنوان وحط الكلمة الأساسية بدري.'
    );
  }
  if (!metaDesc) {
    addIssue(
      'critical',
      'مفيش meta description',
      'اكتب وصف 140–160 حرف يبيع النقرة من نتائج البحث.'
    );
  } else if (metaDesc.length < 70 || metaDesc.length > 170) {
    addIssue(
      'warning',
      `طول الوصف ${metaDesc.length} حرف (المثالي 140–160)`,
      'ظبط الوصف: مشكلة + حل + دعوة لفعل.'
    );
  }
  if (page.h1.length === 0) {
    addIssue(
      'critical',
      'مفيش H1 في الصفحة الرئيسية',
      'ضيف H1 واحد بيقول المنتج بيعمل إيه ولمين.'
    );
  } else if (page.h1.length > 1) {
    addIssue('warning', `فيه ${page.h1.length} عناصر H1`, 'خلي H1 واحد والباقي H2.');
  }
  if (!page.canonical) {
    addIssue(
      'warning',
      'مفيش canonical',
      'ضيف canonical للرابط الأساسي عشان تمنع التكرار.'
    );
  }
  if (!checks.og_title) {
    addIssue(
      'warning',
      'مفيش Open Graph',
      'ضيف og:title وog:description وog:image للمشاركة والاقتباس.'
    );
  }
  if (page.schemaTypes.length === 0) {
    addIssue(
      'warning',
      'مفيش بيانات منظمة (Schema)',
      'ضيف Organization + SoftwareApplication JSON-LD.'
    );
  }
  if (!hasRobots) {
    addIssue('warning', 'مفيش robots.txt', 'انشئ robots.txt واذكر فيه رابط الـ sitemap.');
  }
  if (!hasSitemap) {
    addIssue(
      'critical',
      'مفيش sitemap.xml شغال',
      'ولّد sitemap واربطه في robots.txt وSearch Console.'
    );
  }
  if (!hasLlms) {
    addIssue(
      'info',
      'مفيش llms.txt',
      'ملف اختياري بيلخص موقعك لوكلاء AI — بنولّدهولك في المسودات، مش عامل ترتيب سحري.'
    );
  }
  if (page.wordCount < 300) {
    addIssue(
      'warning',
      `محتوى الصفحة قليل (${page.wordCount} كلمة)`,
      'زوّد شرح المنتج وحالات الاستخدام والأسئلة الشائعة.'
    );
  }
  if (internal.length < 5) {
    addIssue(
      'warning',
      `روابط داخلية قليلة (${internal.length})`,
      'اربط الرئيسية بصفحات المقارنة وحالات الاستخدام والأسعار.'
    );
  }
  if (page.images > 0 && page.imagesNoAlt > 0) {
    addIssue(
      'info',
      `${page.imagesNoAlt} صورة من غير alt`,
      'اكتب alt وصفي لكل صورة مهمة.'
    );
  }
  if (!page.lang) {
    addIssue(
      'info',
      'مفيش lang على وسم html',
      'حدد لغة الصفحة (ar/en) لمحركات البحث وقارئات الشاشة.'
    );
  }

  const penalty = issues.reduce((sum, issue) => sum + PENALTY[issue.level], 0);
  result.issues = issues;
  result.score = Math.max(5, 100 - penalty);
  return result;
}

async function handleAnalyze(rawUrl: string): Promise<Response> {
  let normalized: string;
  try {
    normalized = normalizeUrl(rawUrl);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'الرابط مش صالح' },
      400
    );
  }

  if (!isPublicHost(new URL(normalized).hostname)) {
    return jsonResponse(
      { error: 'الدومين مش بيتحل لعنوان عام (أو محلي/خاص) — التحليل الخارجي مرفوض للأمان' },
      400
    );
  }

  const result = await analyzeUrl(normalized);
  return jsonResponse(result, 200);
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, {
    status: 204,
    headers: RESPONSE_HEADERS,
  });
}

export async function onRequestGet(context: PagesContext): Promise<Response> {
  const reqUrl = new URL(context.request.url);
  const target = reqUrl.searchParams.get('url') || '';
  return handleAnalyze(target);
}

export async function onRequestPost(context: PagesContext): Promise<Response> {
  let payload: unknown;
  try {
    payload = await context.request.json();
  } catch {
    return jsonResponse({ error: 'طلب غير صالح — أرسل JSON فيه الحقل url.' }, 400);
  }

  const rawUrl =
    payload && typeof payload === 'object' && 'url' in payload
      ? (payload as { url?: unknown }).url
      : '';

  if (typeof rawUrl !== 'string') {
    return jsonResponse({ error: 'اكتب رابط الموقع الأول' }, 400);
  }

  return handleAnalyze(rawUrl);
}
