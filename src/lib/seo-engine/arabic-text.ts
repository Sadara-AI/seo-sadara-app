/**
 * Arabic-aware text normalization and similarity helpers.
 * Used by cannibalization detection, internal-link matching, and sameness review.
 */

const TASHKEEL_RE = /[\u064B-\u065F\u0670\u0640]/g;

const ARABIC_STOPWORDS = new Set([
  'في', 'من', 'على', 'إلى', 'الى', 'عن', 'مع', 'هذا', 'هذه', 'ذلك', 'تلك',
  'التي', 'الذي', 'الذين', 'ما', 'لا', 'لم', 'لن', 'هو', 'هي', 'هم', 'نحن',
  'أنت', 'انت', 'ان', 'أن', 'إن', 'أو', 'او', 'ثم', 'بل', 'حتى', 'كل', 'بعض',
  'غير', 'بين', 'بعد', 'قبل', 'عند', 'لدى', 'حول', 'ضد', 'خلال', 'منذ', 'كيف',
  'هل', 'كم', 'لماذا', 'متى', 'أين', 'اين', 'لـ', 'ال', 'و', 'ف', 'ب', 'ك', 'ل',
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'are', 'was',
  'how', 'what', 'why', 'when', 'best', 'guide', 'page', 'vs',
]);

export function normalizeArabic(text: string): string {
  return text
    .toLowerCase()
    .replace(TASHKEEL_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeDistinctive(text: string, extraBoilerplate?: Set<string>): Set<string> {
  const normalized = normalizeArabic(text);
  const tokens = normalized.split(' ').filter(Boolean);
  const out = new Set<string>();
  for (const token of tokens) {
    if (token.length < 2) continue;
    const stripped = token.startsWith('ال') && token.length > 4 ? token.slice(2) : token;
    if (ARABIC_STOPWORDS.has(token) || ARABIC_STOPWORDS.has(stripped)) continue;
    if (extraBoilerplate?.has(token) || extraBoilerplate?.has(stripped)) continue;
    out.add(stripped);
  }
  return out;
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function sharedTokens(a: Set<string>, b: Set<string>): string[] {
  const out: string[] = [];
  for (const token of a) {
    if (b.has(token)) out.push(token);
  }
  return out;
}

/**
 * Finds terms that appear in >40% of items (template boilerplate, brand name)
 * so programmatic comparison/alternatives pages are not falsely flagged as duplicates.
 */
export function detectBoilerplateTokens(texts: string[]): Set<string> {
  if (texts.length < 4) return new Set();
  const counts = new Map<string, number>();
  for (const text of texts) {
    const tokens = tokenizeDistinctive(text);
    for (const token of tokens) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }
  const threshold = texts.length * 0.4;
  const boilerplate = new Set<string>();
  for (const [token, count] of counts.entries()) {
    if (count > threshold) boilerplate.add(token);
  }
  return boilerplate;
}
