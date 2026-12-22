import type { Analysis, Draft, Plan, PlanPage, Site } from '../types';

export type SeoStage = {
  level: 1 | 2 | 3 | 4 | 5;
  label: string;
  description: string;
  progressPercent: number;
};

export type AutopilotActionKind =
  | 'audit'
  | 'fix_tech'
  | 'generate_plan'
  | 'create_draft'
  | 'review_draft'
  | 'geo_setup'
  | 'export_ready';

export type AutopilotAction = {
  id: string;
  siteId: string;
  siteName: string;
  domain: string;
  kind: AutopilotActionKind;
  priority: 1 | 2 | 3;
  title: string;
  reason: string;
  ctaLabel: string;
  to: string;
  planPage?: PlanPage;
};

export type SiteAutopilotSummary = {
  site: Site;
  stage: SeoStage;
  latestScore: number | null;
  pendingDrafts: number;
  approvedDrafts: number;
  plannedPages: number;
  nextAction: AutopilotAction | null;
};

/**
 * Inspired by DispatchSEO's "journey view" & approval-gated autopilot queue:
 * Computes the honest current SEO stage for a site from real stored state only.
 */
export function computeSeoStage(
  analysis: Analysis | null,
  plans: Plan[],
  pages: PlanPage[],
  drafts: Draft[],
): SeoStage {
  const approved = drafts.filter((d) => d.status === 'approved' || d.status === 'exported');
  const pending = drafts.filter((d) => d.status === 'pending');

  if (!analysis || analysis.status === 'failed') {
    return {
      level: 1,
      label: 'المرحلة 1: بانتظار الفحص',
      description: 'ابدأ بفحص تقني أساسي للصفحة الرئيسية وملفات robots/sitemap/llms.',
      progressPercent: 18,
    };
  }

  if (analysis.score !== null && analysis.score < 50 && plans.length === 0) {
    return {
      level: 2,
      label: 'المرحلة 2: إصلاحات أساسية',
      description: 'الفحص أظهر مشاكل حرجة؛ عالج الأساسيات التقنية قبل التوسع في الصفحات.',
      progressPercent: 35,
    };
  }

  if (plans.length === 0 || pages.length === 0) {
    return {
      level: 3,
      label: 'المرحلة 3: بناء خطة الصفحات',
      description: 'الموقع مفحوص وجاهز لخطة صفحات بنية شراء (مقارنات، بدائل، أسعار، أدلة).',
      progressPercent: 52,
    };
  }

  if (drafts.length === 0 || (pending.length > 0 && approved.length === 0)) {
    return {
      level: 4,
      label: 'المرحلة 4: إنتاج ومراجعة المسودات',
      description: 'حوّل صفحات الأولوية إلى مسودات عربية وراجع علامات [أكّد هنا ...] قبل الاعتماد.',
      progressPercent: 74,
    };
  }

  return {
    level: 5,
    label: 'المرحلة 5: جاهز للتصدير والنشر',
    description: `لديك ${approved.length} مسودة معتمدة. صدّرها كـ Markdown أو HTML RTL — ترتيب جوجل يبقى «لسه ما اتقاسش» لحين ربط مصدر قياس.`,
    progressPercent: 92,
  };
}

export function buildAutopilotQueue(
  entries: Array<{
    site: Site;
    analysis: Analysis | null;
    plans: Plan[];
    pages: PlanPage[];
    drafts: Draft[];
  }>,
): {
  actions: AutopilotAction[];
  summaries: SiteAutopilotSummary[];
} {
  const actions: AutopilotAction[] = [];
  const summaries: SiteAutopilotSummary[] = [];

  for (const entry of entries) {
    const { site, analysis, plans, pages, drafts } = entry;
    const siteName = site.productName || site.domain;
    const stage = computeSeoStage(analysis, plans, pages, drafts);
    const pendingDrafts = drafts.filter((d) => d.status === 'pending');
    const approvedDrafts = drafts.filter((d) => d.status === 'approved' || d.status === 'exported');
    const draftedPageIds = new Set(drafts.map((d) => d.planPageId).filter(Boolean) as string[]);
    const plannedUnwritten = pages
      .filter((p) => p.status === 'planned' && !draftedPageIds.has(p.id))
      .sort((a, b) => a.priority - b.priority || a.position - b.position);

    const siteActions: AutopilotAction[] = [];

    if (!analysis || analysis.status === 'failed') {
      siteActions.push({
        id: `audit-${site.id}`,
        siteId: site.id,
        siteName,
        domain: site.domain,
        kind: 'audit',
        priority: 1,
        title: `فحص موقع ${siteName}`,
        reason: 'الموقع لم يُفحص بعد أو فشل آخر فحص — الخطوة الأولى لأي أتمتة سليمة.',
        ctaLabel: 'شغّل الفحص',
        to: `/app/sites/${site.id}?tab=analysis`,
      });
    } else if (analysis.score !== null && analysis.score < 60) {
      siteActions.push({
        id: `fix-${site.id}`,
        siteId: site.id,
        siteName,
        domain: site.domain,
        kind: 'fix_tech',
        priority: 1,
        title: `معالجة ملاحظات ${siteName} (${analysis.score}/100)`,
        reason: `يوجد ${analysis.issues.length} ملاحظة في آخر فحص؛ إصلاح الحرجة منها يرفع جاهزية الأرشفة.`,
        ctaLabel: 'عرض الحلول',
        to: `/app/sites/${site.id}?tab=analysis`,
      });
    }

    if (analysis && analysis.metrics.hasLlms === false) {
      siteActions.push({
        id: `geo-${site.id}`,
        siteId: site.id,
        siteName,
        domain: site.domain,
        kind: 'geo_setup',
        priority: 2,
        title: `تجهيز llms.txt لـ ${siteName}`,
        reason: 'الملف غير موجود حالياً — إضافته اختيارية ومنخفضة التكلفة لتوضيح بنية الموقع لوكلاء AI.',
        ctaLabel: 'توليد الملف',
        to: `/app/sites/${site.id}?tab=geo`,
      });
    }

    if (plans.length === 0) {
      siteActions.push({
        id: `plan-${site.id}`,
        siteId: site.id,
        siteName,
        domain: site.domain,
        kind: 'generate_plan',
        priority: 1,
        title: `توليد خطة صفحات لـ ${siteName}`,
        reason: 'لا توجد خطة صفحات بنية شراء مسجلة لهذا الموقع بعد.',
        ctaLabel: 'ولّد الخطة',
        to: `/app/sites/${site.id}?tab=plan`,
      });
    } else if (plannedUnwritten.length > 0) {
      const nextPage = plannedUnwritten[0];
      siteActions.push({
        id: `draft-${nextPage.id}`,
        siteId: site.id,
        siteName,
        domain: site.domain,
        kind: 'create_draft',
        priority: nextPage.priority === 1 ? 1 : 2,
        title: `توليد مسودة: ${nextPage.keyword}`,
        reason: nextPage.reason,
        ctaLabel: 'توليد المسودة',
        to: `/app/sites/${site.id}?tab=plan`,
        planPage: nextPage,
      });
    }

    if (pendingDrafts.length > 0) {
      siteActions.push({
        id: `review-${site.id}`,
        siteId: site.id,
        siteName,
        domain: site.domain,
        kind: 'review_draft',
        priority: 1,
        title: `مراجعة ${pendingDrafts.length} مسودة بانتظار موافقتك`,
        reason: 'لا يُصدَّر أو يُنشر أي محتوى تلقائياً قبل اعتمادك اليدوي.',
        ctaLabel: 'فتح الموافقات',
        to: `/app/sites/${site.id}?tab=approvals`,
      });
    } else if (approvedDrafts.length > 0) {
      siteActions.push({
        id: `export-${site.id}`,
        siteId: site.id,
        siteName,
        domain: site.domain,
        kind: 'export_ready',
        priority: 3,
        title: `تصدير ${approvedDrafts.length} مسودة معتمدة`,
        reason: 'جاهزة للتنزيل بصيغة Markdown أو HTML RTL مع بيانات JSON-LD.',
        ctaLabel: 'عرض المسودات',
        to: `/app/sites/${site.id}?tab=drafts`,
      });
    }

    siteActions.sort((a, b) => a.priority - b.priority);
    actions.push(...siteActions);

    summaries.push({
      site,
      stage,
      latestScore: analysis?.score ?? null,
      pendingDrafts: pendingDrafts.length,
      approvedDrafts: approvedDrafts.length,
      plannedPages: plannedUnwritten.length,
      nextAction: siteActions[0] ?? null,
    });
  }

  actions.sort((a, b) => a.priority - b.priority);
  return { actions, summaries };
}
