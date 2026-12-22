import type { Draft, PlanPage } from '../types';
import {
  detectBoilerplateTokens,
  jaccardSimilarity,
  sharedTokens,
  tokenizeDistinctive,
} from './arabic-text';

export type LinkNode = {
  id: string;
  title: string;
  slug: string;
  role: 'pillar' | 'cluster';
  source: 'plan' | 'draft';
  inboundCount: number;
  outboundCount: number;
  isOrphan: boolean;
};

export type InternalLinkSuggestion = {
  id: string;
  fromTitle: string;
  fromSlug: string;
  toTitle: string;
  toSlug: string;
  anchorText: string;
  reason: string;
  markdownSnippet: string;
  score: number;
};

export type InternalLinkReport = {
  nodes: LinkNode[];
  suggestions: InternalLinkSuggestion[];
  orphanCount: number;
  pillarCount: number;
};

/**
 * Inspired by pillar-and-spoke internal linking graphs (zoro-seo / SEOJuice / Topical Clusters).
 * Automatically nominates commercial/pricing/guide pages as pillars, matches related spokes,
 * detects orphan pages, and produces copyable Arabic Markdown link snippets.
 */
export function buildInternalLinkGraph(
  pages: PlanPage[],
  drafts: Draft[],
): InternalLinkReport {
  type RawNode = {
    id: string;
    title: string;
    slug: string;
    role: 'pillar' | 'cluster';
    source: 'plan' | 'draft';
    text: string;
    bodyRef?: string;
  };

  const slugFromKeyword = (kw: string) =>
    kw
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 52);

  const draftedPageIds = new Set(drafts.map((d) => d.planPageId).filter(Boolean) as string[]);

  const rawNodes: RawNode[] = [
    ...drafts
      .filter((d) => d.status !== 'rejected')
      .map((d) => ({
        id: `d:${d.id}`,
        title: d.h1 || d.title,
        slug: d.slug,
        role: (d.slug.includes('أسعار') || d.slug.includes('pricing') || d.slug.includes('دليل')
          ? 'pillar'
          : 'cluster') as 'pillar' | 'cluster',
        source: 'draft' as const,
        text: `${d.title} ${d.h1}`,
        bodyRef: d.bodyMd,
      })),
    ...pages
      .filter((p) => !draftedPageIds.has(p.id))
      .map((p) => ({
        id: `p:${p.id}`,
        title: p.keyword,
        slug: slugFromKeyword(p.keyword),
        role: (p.pageType === 'pricing' || p.pageType === 'guide' || p.priority === 1
          ? 'pillar'
          : 'cluster') as 'pillar' | 'cluster',
        source: 'plan' as const,
        text: `${p.keyword} ${p.reason}`,
      })),
  ];

  const boilerplate = detectBoilerplateTokens(rawNodes.map((n) => n.text));
  const tokens = new Map<string, Set<string>>();
  rawNodes.forEach((n) => tokens.set(n.id, tokenizeDistinctive(n.text, boilerplate)));

  const inbound = new Map<string, number>();
  const outbound = new Map<string, number>();
  rawNodes.forEach((n) => {
    inbound.set(n.id, 0);
    outbound.set(n.id, 0);
  });

  // First count actual Markdown links already present in draft bodies.
  for (const from of rawNodes) {
    if (!from.bodyRef) continue;
    for (const to of rawNodes) {
      if (from.id === to.id || !to.slug) continue;
      if (from.bodyRef.includes(`/${to.slug}`)) {
        outbound.set(from.id, (outbound.get(from.id) ?? 0) + 1);
        inbound.set(to.id, (inbound.get(to.id) ?? 0) + 1);
      }
    }
  }

  const suggestions: InternalLinkSuggestion[] = [];
  const seenPairs = new Set<string>();

  for (const from of rawNodes) {
    for (const to of rawNodes) {
      if (from.id === to.id) continue;
      if (from.bodyRef && to.slug && from.bodyRef.includes(`/${to.slug}`)) continue;

      const ta = tokens.get(from.id) ?? new Set();
      const tb = tokens.get(to.id) ?? new Set();
      const sim = jaccardSimilarity(ta, tb);
      const shared = sharedTokens(ta, tb);

      // Always prefer cluster -> pillar links to consolidate topical authority.
      const pillarBoost = from.role === 'cluster' && to.role === 'pillar' ? 0.25 : 0;
      const score = sim + pillarBoost;

      if (score < 0.22 && !(from.role === 'cluster' && to.role === 'pillar')) continue;

      const pairKey = `${from.id}->${to.id}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const anchorText = to.title.length > 48 ? to.title.slice(0, 48).trim() : to.title;
      const reason =
        pillarBoost > 0
          ? shared.length > 0
            ? `ربط صفحة فرعية بالصفحة المحورية (كلمات مشتركة: ${shared.slice(0, 3).join('، ')}).`
            : 'ربط صفحة فرعية بالصفحة المحورية (أسعار/دليل) لتقوية البنية الداخلية.'
          : `تقارب موضوعي (${shared.slice(0, 3).join('، ')}) يرفع تنقّل الزائر وتوزيع السلطة.`;

      suggestions.push({
        id: pairKey,
        fromTitle: from.title,
        fromSlug: from.slug,
        toTitle: to.title,
        toSlug: to.slug,
        anchorText,
        reason,
        markdownSnippet: `[${anchorText}](/${to.slug})`,
        score: Math.round(Math.min(1, score) * 100),
      });
    }
  }

  const topSuggestions = suggestions
    .sort((a, b) => b.score - a.score)
    .slice(0, 24);

  const nodes: LinkNode[] = rawNodes.map((n) => {
    const inCount = inbound.get(n.id) ?? 0;
    const outCount = outbound.get(n.id) ?? 0;
    return {
      id: n.id,
      title: n.title,
      slug: n.slug,
      role: n.role,
      source: n.source,
      inboundCount: inCount,
      outboundCount: outCount,
      isOrphan: inCount === 0,
    };
  });

  return {
    nodes,
    suggestions: topSuggestions,
    orphanCount: nodes.filter((n) => n.isOrphan).length,
    pillarCount: nodes.filter((n) => n.role === 'pillar').length,
  };
}
