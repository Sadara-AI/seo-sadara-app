import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../components/Shell';
import ScoreRing from '../components/ScoreRing';
import {
  buildAutopilotQueue,
  buildDraftContent,
  buildPageBlueprints,
  buildUtf8Csv,
  downloadTextFile,
  type AutopilotAction,
  type SiteAutopilotSummary,
} from '../lib/seo-engine';
import { data, type Analysis, type Draft, type Plan, type PlanPage, type Site } from '../lib/provider';

type SiteBundle = {
  site: Site;
  analysis: Analysis | null;
  plans: Plan[];
  pages: PlanPage[];
  drafts: Draft[];
};

const KIND_LABELS: Record<AutopilotAction['kind'], string> = {
  audit: 'فحص',
  fix_tech: 'إصلاح تقني',
  generate_plan: 'خطة',
  create_draft: 'مسودة',
  review_draft: 'موافقة',
  geo_setup: 'GEO',
  export_ready: 'تصدير',
};

const FILTER_OPTIONS: Array<{ value: 'all' | 'p1' | 'draft' | 'review' | 'geo'; label: string }> = [
  { value: 'all', label: 'كل المهام' },
  { value: 'p1', label: 'أولوية قصوى' },
  { value: 'draft', label: 'خطط ومسودات' },
  { value: 'review', label: 'بانتظار موافقتك' },
  { value: 'geo', label: 'ملفات GEO' },
];

export default function Autopilot() {
  const [bundles, setBundles] = useState<SiteBundle[]>([]);
  const [filter, setFilter] = useState<'all' | 'p1' | 'draft' | 'review' | 'geo'>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const sites = await data.sites.list();
      const loaded = await Promise.all(
        sites.map(async (site): Promise<SiteBundle> => {
          const [analysis, plans, drafts] = await Promise.all([
            data.analyses.latest(site.id).catch(() => null),
            data.plans.list(site.id).catch(() => []),
            data.drafts.list(site.id).catch(() => []),
          ]);
          const pageLists = await Promise.all(
            plans.map((p) => data.plans.pages(p.id).catch(() => [])),
          );
          return {
            site,
            analysis,
            plans,
            pages: pageLists.flat(),
            drafts,
          };
        }),
      );
      setBundles(loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل طابور الطيار الآلي.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const { actions, summaries } = useMemo(() => buildAutopilotQueue(bundles), [bundles]);

  const filteredActions = useMemo(() => {
    return actions.filter((action) => {
      if (filter === 'p1') return action.priority === 1;
      if (filter === 'draft') return action.kind === 'generate_plan' || action.kind === 'create_draft';
      if (filter === 'review') return action.kind === 'review_draft';
      if (filter === 'geo') return action.kind === 'geo_setup';
      return true;
    });
  }, [actions, filter]);

  const stageCounts = useMemo(() => {
    const p1 = actions.filter((a) => a.priority === 1).length;
    const readyDrafts = actions.filter((a) => a.kind === 'create_draft').length;
    const pendingReviews = actions.filter((a) => a.kind === 'review_draft').length;
    const avgStage =
      summaries.length > 0
        ? Math.round(summaries.reduce((s, item) => s + item.stage.progressPercent, 0) / summaries.length)
        : 0;
    return { p1, readyDrafts, pendingReviews, avgStage };
  }, [actions, summaries]);

  async function executeAction(action: AutopilotAction) {
    const bundle = bundles.find((b) => b.site.id === action.siteId);
    if (!bundle) return;
    setBusyId(action.id);
    setError('');
    setNotice('');
    try {
      if (action.kind === 'audit') {
        const result = await data.analyses.run(bundle.site.id);
        setNotice(`اتنفذ فحص «${action.siteName}» — الدرجة: ${result.score ?? '—'}/100.`);
        await loadAll();
        return;
      }
      if (action.kind === 'generate_plan') {
        const blueprints = buildPageBlueprints(bundle.site, bundle.analysis);
        const plan = await data.plans.create(
          bundle.site.id,
          `خطة تلقائية من الطيار الآلي لـ ${action.siteName}`,
        );
        await data.plans.addPages(
          plan.id,
          bundle.site.id,
          blueprints.map(({ keyword, pageType, intent, priority, reason }) => ({
            keyword,
            pageType,
            intent,
            priority,
            reason,
          })),
        );
        setNotice(`اتولدت خطة فيها ${blueprints.length} صفحة لـ «${action.siteName}».`);
        await loadAll();
        return;
      }
      if (action.kind === 'create_draft' && action.planPage) {
        const content = buildDraftContent(bundle.site, action.planPage);
        await data.drafts.create({
          siteId: bundle.site.id,
          planPageId: action.planPage.id,
          ...content,
        });
        await data.plans.updatePage(action.planPage.id, { status: 'drafted' }).catch(() => null);
        setNotice(`اتولدت مسودة «${action.planPage.keyword}» ودخلت طابور موافقتك (pending).`);
        await loadAll();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تنفيذ الإجراء.');
    } finally {
      setBusyId('');
    }
  }

  async function runNextBatch() {
    const draftQueue = actions.filter((a) => a.kind === 'create_draft' && a.planPage).slice(0, 3);
    const planQueue = draftQueue.length === 0
      ? actions.filter((a) => a.kind === 'generate_plan').slice(0, 2)
      : [];

    if (draftQueue.length === 0 && planQueue.length === 0) {
      setNotice('كل الخطط والمسودات المتاحة جاهزة حالياً — راجع طابور الموافقات أو أضف موقعاً جديداً.');
      return;
    }

    setBusyId('batch');
    setError('');
    setNotice('');
    try {
      let count = 0;
      for (const action of draftQueue) {
        const bundle = bundles.find((b) => b.site.id === action.siteId);
        if (!bundle || !action.planPage) continue;
        const content = buildDraftContent(bundle.site, action.planPage);
        await data.drafts.create({
          siteId: bundle.site.id,
          planPageId: action.planPage.id,
          ...content,
        });
        await data.plans.updatePage(action.planPage.id, { status: 'drafted' }).catch(() => null);
        count += 1;
      }
      for (const action of planQueue) {
        const bundle = bundles.find((b) => b.site.id === action.siteId);
        if (!bundle) continue;
        const blueprints = buildPageBlueprints(bundle.site, bundle.analysis);
        const plan = await data.plans.create(
          bundle.site.id,
          `خطة تلقائية من الطيار الآلي لـ ${action.siteName}`,
        );
        await data.plans.addPages(
          plan.id,
          bundle.site.id,
          blueprints.map(({ keyword, pageType, intent, priority, reason }) => ({
            keyword,
            pageType,
            intent,
            priority,
            reason,
          })),
        );
        count += 1;
      }
      setNotice(
        draftQueue.length > 0
          ? `تم توليد ${count} مسودة عربية ووضعها في طابور «بانتظار الموافقة». لن يُنشر شيء تلقائياً.`
          : `تم توليد ${count} خطة صفحات جديدة — شغّل الدفعة مجدداً لتحويل صفحات الأولوية لمسودات.`,
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تشغيل الدفعة.');
    } finally {
      setBusyId('');
    }
  }

  function exportQueueCsv() {
    const csv = buildUtf8Csv(
      ['الموقع', 'النطاق', 'النوع', 'الأولوية', 'المهمة', 'السبب'],
      filteredActions.map((a) => [
        a.siteName,
        a.domain,
        KIND_LABELS[a.kind],
        a.priority,
        a.title,
        a.reason,
      ]),
    );
    downloadTextFile(
      `sadara-autopilot-queue-${new Date().toISOString().slice(0, 10)}.csv`,
      csv,
      'text/csv;charset=utf-8',
    );
    setNotice('تم تنزيل طابور المهام بصيغة CSV متوافقة مع Excel العربي.');
  }

  return (
    <Shell variant="app" title="طيار السيو الآلي">
      <div className="s10-page">
        <header className="s10-hero-bar">
          <div>
            <div className="gx-row-tags">
              <span className="status-pill status-clay">بموافقتك دائماً</span>
              <span className="status-pill status-sand">مستوحى من DispatchSEO و seo-autopilot</span>
            </div>
            <h1>طيار السيو الآلي (Autopilot)</h1>
            <p>
              يقرأ حالة كل موقع، يحدد مرحلته الحقيقية (1–5)، ويجهّز طابور المهام ذات الأولوية.
              تقدر تشغّل الدفعة بضغطة واحدة، لكن مفيش أي مسودة بتتنشر أو بتتصدّر قبل اعتمادك.
            </p>
          </div>
          <div className="gx-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={busyId !== '' || loading}
              onClick={() => void runNextBatch()}
            >
              {busyId === 'batch' ? 'جارٍ التشغيل...' : 'شغّل الدفعة التالية'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={filteredActions.length === 0}
              onClick={exportQueueCsv}
            >
              تصدير CSV
            </button>
          </div>
        </header>

        <div className="s10-honesty-strip" role="note">
          <span className="status-pill status-warning">قفل الأمان</span>
          <p>
            لا يوجد نشر تلقائي صامت ولا أرقام بحث مختلقة. كل إجراء هنا يبني خططاً أو مسودات بعلامات{' '}
            <strong>[أكّد هنا ...]</strong> تبقى بحالة <strong>بانتظار الموافقة</strong> حتى تعتمدها.
          </p>
        </div>

        {error ? <p className="gx-alert gx-alert-error" role="alert">{error}</p> : null}
        {notice ? <p className="gx-alert gx-alert-success" role="status">{notice}</p> : null}

        {loading ? (
          <section className="panel-card s10-loading-box" role="status">
            <span className="guard-spinner" aria-hidden="true" />
            <p>جارٍ تحليل مراحل المواقع وبناء طابور المهام...</p>
          </section>
        ) : (
          <>
            <section className="s10-kpi-grid" aria-label="ملخص الطيار الآلي">
              <article className="s10-kpi-card s10-kpi-ring-card">
                <div className="s10-kpi-ring-copy">
                  <span className="kpi-label">جاهزية المواقع</span>
                  <strong className="s10-kpi-num" dir="ltr">{stageCounts.avgStage}%</strong>
                  <span className="gx-muted">متوسط رحلة الـ 5 مراحل</span>
                </div>
                <ScoreRing score={stageCounts.avgStage} size={56} strokeWidth={5} />
              </article>
              <article className="s10-kpi-card">
                <span className="kpi-label">مهام أولوية قصوى</span>
                <strong className="s10-kpi-num s10-kpi-clay">{stageCounts.p1}</strong>
                <span className="gx-muted">فحص / خطة / موافقة</span>
              </article>
              <article className="s10-kpi-card">
                <span className="kpi-label">مسودات جاهزة للتوليد</span>
                <strong className="s10-kpi-num">{stageCounts.readyDrafts}</strong>
                <span className="gx-muted">من صفحات خططك المسجلة</span>
              </article>
              <article className="s10-kpi-card">
                <span className="kpi-label">بانتظار اعتمادك</span>
                <strong className="s10-kpi-num">{stageCounts.pendingReviews}</strong>
                <Link to="/app/approvals" className="panel-link">فتح الموافقات</Link>
              </article>
            </section>

            <section className="panel-card">
              <div className="panel-card-head">
                <h2>طابور المهام المقترحة ({filteredActions.length})</h2>
                <div className="s10-filter-pills">
                  {FILTER_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={filter === opt.value ? 's10-chip s10-chip-active' : 's10-chip'}
                      onClick={() => setFilter(opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredActions.length === 0 ? (
                <p className="gx-muted">لا توجد مهام مطابقة لهذا الفلتر حالياً.</p>
              ) : (
                <div className="gx-card-list">
                  {filteredActions.map((action) => {
                    const canRunInline =
                      action.kind === 'audit' ||
                      action.kind === 'generate_plan' ||
                      (action.kind === 'create_draft' && Boolean(action.planPage));
                    return (
                      <article key={action.id} className="gx-row-card">
                        <div className="gx-row-main">
                          <div className="gx-row-tags">
                            <span
                              className={
                                action.priority === 1
                                  ? 'status-pill status-clay'
                                  : action.priority === 2
                                    ? 'status-pill status-warning'
                                    : 'status-pill status-sand'
                              }
                            >
                              أولوية {action.priority}
                            </span>
                            <span className="status-pill status-sand">{KIND_LABELS[action.kind]}</span>
                            <Link to={`/app/sites/${action.siteId}`} className="gx-muted">
                              {action.siteName}
                            </Link>
                          </div>
                          <h3>{action.title}</h3>
                          <p>{action.reason}</p>
                        </div>
                        <div className="gx-actions">
                          {canRunInline ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId !== ''}
                              onClick={() => void executeAction(action)}
                            >
                              {busyId === action.id ? 'جارٍ التنفيذ...' : action.ctaLabel}
                            </button>
                          ) : (
                            <Link to={action.to} className="btn btn-primary btn-sm">
                              {action.ctaLabel}
                            </Link>
                          )}
                          <Link to={`/app/sites/${action.siteId}`} className="btn btn-ghost btn-sm">
                            ملف الموقع
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="panel-card">
              <div className="panel-card-head">
                <h2>رحلة السيو لكل موقع (SEO Journey)</h2>
                <span className="gx-muted">{summaries.length} موقع</span>
              </div>
              <div className="s10-journey-grid">
                {summaries.map((item: SiteAutopilotSummary) => (
                  <article key={item.site.id} className="s10-journey-card">
                    <div className="s10-journey-top">
                      <div>
                        <Link to={`/app/sites/${item.site.id}`} className="s10-site-link">
                          {item.site.productName || item.site.domain}
                        </Link>
                        <div className="cell-mono gx-muted" dir="ltr">
                          {item.site.domain}
                        </div>
                      </div>
                      <span className="status-pill status-sand" dir="ltr">
                        {item.latestScore === null ? '—' : `${item.latestScore}/100`}
                      </span>
                    </div>
                    <div className="s10-stage-label">
                      <strong>{item.stage.label}</strong>
                      <span dir="ltr">{item.stage.progressPercent}%</span>
                    </div>
                    <div className="s10-progress-track" aria-hidden="true">
                      <span
                        className="s10-progress-fill"
                        style={{ width: `${item.stage.progressPercent}%` }}
                      />
                    </div>
                    <p className="gx-muted">{item.stage.description}</p>
                    <div className="gx-row-tags">
                      <span className="status-pill status-sand">مخطط: {item.plannedPages}</span>
                      <span className="status-pill status-clay">معلّق: {item.pendingDrafts}</span>
                      <span className="status-pill status-success">معتمد: {item.approvedDrafts}</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </Shell>
  );
}
