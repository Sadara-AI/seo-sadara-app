import type { Draft } from '../types';
import { jaccardSimilarity, tokenizeDistinctive } from './arabic-text';

export type SamenessWarning = {
  id: string;
  draftAId: string;
  draftATitle: string;
  draftBId: string;
  draftBTitle: string;
  similarityPercent: number;
  advice: string;
};

/**
 * Inspired by DispatchSEO's "sameness reviewer":
 * Checks drafts within the same site so page #12 does not read like a clone of page #3.
 */
export function reviewDraftSameness(drafts: Draft[]): SamenessWarning[] {
  const active = drafts.filter((d) => d.status !== 'rejected');
  if (active.length < 2) return [];

  const stripPlaceholders = (text: string) => text.replace(/\[أكّد هنا[^\]]*\]/g, ' ');
  const tokens = active.map((d) => tokenizeDistinctive(stripPlaceholders(d.bodyMd)));
  const warnings: SamenessWarning[] = [];

  for (let i = 0; i < active.length; i += 1) {
    for (let j = i + 1; j < active.length; j += 1) {
      const sim = jaccardSimilarity(tokens[i], tokens[j]);
      const pct = Math.round(sim * 100);
      if (pct < 55) continue;

      warnings.push({
        id: `${active[i].id}__${active[j].id}`,
        draftAId: active[i].id,
        draftATitle: active[i].title,
        draftBId: active[j].id,
        draftBTitle: active[j].title,
        similarityPercent: pct,
        advice:
          pct >= 75
            ? 'تشابه عالٍ جداً — خصص لكل مسودة أمثلة وحقائق وحالات استخدام مختلفة قبل الاعتماد.'
            : 'تشابه ملحوظ في الصياغة — أضف زاوية مقارنة أو أسئلة خاصة بكل صفحة لتمييزها.',
      });
    }
  }

  return warnings.sort((a, b) => b.similarityPercent - a.similarityPercent).slice(0, 12);
}
