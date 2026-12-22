import type { Draft, PlanPage } from '../types';
import {
  detectBoilerplateTokens,
  jaccardSimilarity,
  sharedTokens,
  tokenizeDistinctive,
} from './arabic-text';

export type CannibalizationCandidate = {
  id: string;
  itemA: { id: string; title: string; kind: 'plan_page' | 'draft'; detail: string };
  itemB: { id: string; title: string; kind: 'plan_page' | 'draft'; detail: string };
  similarityPercent: number;
  overlapTerms: string[];
  severity: 'high' | 'medium';
  recommendation: string;
};

type ComparableItem = {
  id: string;
  title: string;
  text: string;
  kind: 'plan_page' | 'draft';
  pageType?: PlanPage['pageType'];
  detail: string;
};

/**
 * Inspired by BenAbitbol/seo-audit & zoro-seo:
 * Detects potential keyword cannibalization using Jaccard overlap after stripping
 * repeated boilerplate tokens. Always presented as "candidates, never a verdict".
 */
export function detectCannibalization(
  pages: PlanPage[],
  drafts: Draft[],
): CannibalizationCandidate[] {
  const items: ComparableItem[] = [
    ...pages.map((p) => ({
      id: `page:${p.id}`,
      title: p.keyword,
      text: p.keyword,
      kind: 'plan_page' as const,
      pageType: p.pageType,
      detail: `صفحة خطة (${p.pageType})`,
    })),
    ...drafts
      .filter((d) => d.status !== 'rejected')
      .map((d) => ({
        id: `draft:${d.id}`,
        title: d.h1 || d.title,
        text: `${d.title} ${d.h1} ${d.slug.replace(/-/g, ' ')}`,
        kind: 'draft' as const,
        detail: `مسودة /${d.slug}`,
      })),
  ];

  // Skip comparing a draft against the exact plan page it was generated from.
  const draftToPageId = new Map<string, string>();
  drafts.forEach((d) => {
    if (d.planPageId) draftToPageId.set(`draft:${d.id}`, `page:${d.planPageId}`);
  });

  const boilerplate = detectBoilerplateTokens(items.map((it) => it.text));
  const tokenMap = new Map<string, Set<string>>();
  items.forEach((it) => tokenMap.set(it.id, tokenizeDistinctive(it.text, boilerplate)));

  const candidates: CannibalizationCandidate[] = [];

  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];

      if (draftToPageId.get(a.id) === b.id || draftToPageId.get(b.id) === a.id) continue;

      const ta = tokenMap.get(a.id) ?? new Set();
      const tb = tokenMap.get(b.id) ?? new Set();
      const sim = jaccardSimilarity(ta, tb);
      const overlap = sharedTokens(ta, tb);

      // Avoid false positives when programmatic pages share only 1 generic token.
      if (sim < 0.42 || overlap.length < 2) continue;

      const pct = Math.round(sim * 100);
      const severity: 'high' | 'medium' = pct >= 68 ? 'high' : 'medium';

      let recommendation = 'وضّح الزاوية المختلفة لكل صفحة (مثال: واحدة للمقارنة السريعة والأخرى لدليل البدء) واربط بينهما داخلياً.';
      if (severity === 'high' && a.kind === 'draft' && b.kind === 'draft') {
        recommendation = 'التشابه مرتفع بين مسودتين؛ يُفضّل دمجهما في صفحة واحدة أقوى أو استخدام canonical لنسخة أساسية واحدة.';
      } else if (a.pageType && b.pageType && a.pageType === b.pageType) {
        recommendation = 'الصفحتان من نفس النوع وتتنافسان على نفس الكلمات؛ أضف شريحة جمهور أو منافس محدد يميز إحداهما.';
      }

      candidates.push({
        id: `${a.id}__${b.id}`,
        itemA: { id: a.id, title: a.title, kind: a.kind, detail: a.detail },
        itemB: { id: b.id, title: b.title, kind: b.kind, detail: b.detail },
        similarityPercent: pct,
        overlapTerms: overlap.slice(0, 6),
        severity,
        recommendation,
      });
    }
  }

  return candidates.sort((a, b) => b.similarityPercent - a.similarityPercent).slice(0, 20);
}
