import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Shell from '../components/Shell';
import ScoreRing from '../components/ScoreRing';
import DraftEditorCard from '../components/DraftWorkspace';
import {
  buildDraftContent,
  buildInternalLinkGraph,
  buildPageBlueprints,
  buildUtf8Csv,
  detectCannibalization,
  downloadTextFile,
  generateLlmsTxt,
  generateOrganizationJsonLd,
  generateRobotsTxt,
  generateSitemapXml,
  reviewDraftSameness,
  validateLlmsTxt,
} from '../lib/seo-engine';
import {
  data,
  type Analysis,
  type Draft,
  type Plan,
  type PlanPage,
  type Site,
} from '../lib/provider';

type TabKey = 'analysis' | 'plan' | 'drafts' | 'approvals' | 'intelligence' | 'geo' | 'settings';

const TAB_ITEMS: Array<{ key: TabKey; label: string }> = [
  { key: 'analysis', label: 'تحليل الموقع' },
  { key: 'plan', label: 'الخطة' },
  { key: 'drafts', label: 'المسودات' },
  { key: 'approvals', label: 'الموافقات' },
  { key: 'intelligence', label: 'ذكاء الروابط والتداخل' },
  { key: 'geo', label: 'أدوات GEO' },
  { key: 'settings', label: 'النشاط والإعدادات' },
];

const PAGE_TYPE_LABELS: Record<PlanPage['pageType'], string> = {
  comparison: 'مقارنة',
  alternatives: 'بدائل',
  use_case: 'حالة استخدام',
  integration: 'تكامل',
  pricing: 'أسعار',
  guide: 'دليل',
};

const INTENT_LABELS: Record<PlanPage['intent'], string> = {
  transactional: 'نية شراء',
  commercial: 'نية مقارنة',
  informational: 'نية معرفة',
};

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export default function SiteDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as TabKey | null;
  const activeTab: TabKey = TAB_ITEMS.some((t) => t.key === rawTab) ? (rawTab as TabKey) : 'analysis';

  const [site, setSite] = useState<Site | null>(null);
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [planId, setPlanId] = useState('');
  const [pages, setPages] = useState<PlanPage[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [planBrief, setPlanBrief] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | PlanPage['pageType']>('all');

  // Edit site form state
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAudience, setEditAudience] = useState('');
  const [editCompetitors, setEditCompetitors] = useState('');

  // GEO bot toggles
  const [allowGptBot, setAllowGptBot] = useState(true);
  const [allowClaudeBot, setAllowClaudeBot] = useState(true);
  const [allowPerplexityBot, setAllowPerplexityBot] = useState(true);
  const [allowGoogleExtended, setAllowGoogleExtended] = useState(true);

  const loadSite = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [siteRow, analysisList, planList, draftList] = await Promise.all([
        data.sites.get(id),
        data.analyses.list(id),
        data.plans.list(id),
        data.drafts.list(id),
      ]);
      setSite(siteRow);
      setEditName(siteRow.productName);
      setEditDesc(siteRow.description);
      setEditAudience(siteRow.audience);
      setEditCompetitors(siteRow.competitors.join(', '));
      setAnalyses(analysisList);
      setPlans(planList);
      setDrafts(draftList);
      const firstPlan = planList[0] ?? null;
      setPlanId(firstPlan?.id ?? '');
      setPages(firstPlan ? await data.plans.pages(firstPlan.id) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات الموقع.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadSite();
  }, [loadSite]);

  function setTab(next: TabKey) {
    setSearchParams({ tab: next }, { replace: true });
    setNotice('');
  }

  const latest = analyses[0] ?? null;
  const previous = analyses[1] ?? null;
  const scoreDelta =
    latest?.score !== null && latest?.score !== undefined && previous?.score !== null && previous?.score !== undefined
      ? latest.score - previous.score
      : null;

  const filteredPages = useMemo(() => {
    const base = [...pages].sort((a, b) => a.priority - b.priority || a.position - b.position);
    if (planFilter === 'all') return base;
    return base.filter((p) => p.pageType === planFilter);
  }, [pages, planFilter]);

  const pendingDrafts = useMemo(() => drafts.filter((d) => d.status === 'pending'), [drafts]);

  const llmsTxt = useMemo(() => {
    if (!site) return '';
    return generateLlmsTxt({
      productName: site.productName || site.domain,
      url: site.url,
      description: site.description,
      audience: site.audience,
      keyPages: [
        { title: 'الصفحة الرئيسية', url: '/', note: site.description || 'تعريف المنتج' },
        { title: 'الأسعار', url: '/pricing', note: 'الخطط والتسعير' },
        ...drafts
          .filter((d) => d.status === 'approved')
          .slice(0, 6)
          .map((d) => ({ title: d.h1, url: `/${d.slug}`, note: d.title })),
      ],
    });
  }, [site, drafts]);

  const robotsTxt = useMemo(() => {
    if (!site) return '';
    return generateRobotsTxt({
      siteUrl: site.url,
      disallowPaths: ['/admin', '/app', '/api/'],
      allowGptBot,
      allowClaudeBot,
      allowPerplexityBot,
      allowGoogleExtended,
      allowApplebotExtended: true,
    });
  }, [site, allowGptBot, allowClaudeBot, allowPerplexityBot, allowGoogleExtended]);

  const orgJsonLd = useMemo(() => {
    if (!site) return '';
    return generateOrganizationJsonLd({
      name: site.productName || site.domain,
      url: site.url,
      description: site.description,
    });
  }, [site]);

  const llmsValidation = useMemo(() => validateLlmsTxt(llmsTxt), [llmsTxt]);

  const sitemapXml = useMemo(() => {
    if (!site) return '';
    const urls = [
      { path: '/', priority: '1.0' },
      { path: '/pricing', priority: '0.9' },
      ...drafts
        .filter((d) => d.status === 'approved' || d.status === 'exported')
        .map((d) => ({
          path: `/${d.slug}`,
          lastmod: d.updatedAt.slice(0, 10),
          priority: '0.8',
        })),
    ];
    return generateSitemapXml(site.url, urls);
  }, [site, drafts]);

  const linkReport = useMemo(() => buildInternalLinkGraph(pages, drafts), [pages, drafts]);
  const cannibalization = useMemo(() => detectCannibalization(pages, drafts), [pages, drafts]);
  const samenessWarnings = useMemo(() => reviewDraftSameness(drafts), [drafts]);

  const activity = useMemo(() => {
    const rows: Array<{ id: string; text: string; at: string }> = [];
    analyses.forEach((an) => {
      rows.push({
        id: `an-${an.id}`,
        text: an.score !== null ? `تشغيل فحص موقع — الدرجة ${an.score}/100` : 'تشغيل فحص موقع — فشل الفحص',
        at: an.fetchedAt,
      });
    });
    plans.forEach((pl) => {
      rows.push({
        id: `pl-${pl.id}`,
        text: `إنشاء خطة صفحات: ${pl.brief || 'خطة بدون عنوان'}`,
        at: pl.createdAt,
      });
    });
    drafts.forEach((dr) => {
      rows.push({
        id: `dr-${dr.id}`,
        text: `مسودة «${dr.title}» — الحالة: ${dr.status}`,
        at: dr.updatedAt,
      });
    });
    return rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  }, [analyses, plans, drafts]);

  async function handleRunAudit() {
    if (!site) return;
    setBusy('audit');
    setError('');
    setNotice('');
    try {
      const next = await data.analyses.run(site.id);
      setAnalyses((prev) => [next, ...prev]);
      setNotice(`اتحدث تحليل الموقع (الدرجة: ${next.score ?? '—'}/100).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إعادة فحص الموقع.');
    } finally {
      setBusy('');
    }
  }

  async function handleGeneratePlan() {
    if (!site) return;
    setBusy('plan');
    setError('');
    setNotice('');
    try {
      const blueprints = buildPageBlueprints(site, latest);
      const plan = await data.plans.create(
        site.id,
        planBrief.trim() || `خطة صفحات نية الشراء لـ${site.productName || site.domain}`,
      );
      const createdPages = await data.plans.addPages(
        plan.id,
        site.id,
        blueprints.map(({ keyword, pageType, intent, priority, reason }) => ({
          keyword,
          pageType,
          intent,
          priority,
          reason,
        })),
      );
      setPlans((prev) => [plan, ...prev]);
      setPlanId(plan.id);
      setPages(createdPages);
      setPlanBrief('');
      setNotice(`اتعملت خطة فيها ${createdPages.length} صفحة بنية شراء.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر توليد الخطة.');
    } finally {
      setBusy('');
    }
  }

  async function handleChangePlan(nextPlanId: string) {
    setPlanId(nextPlanId);
    try {
      setPages(nextPlanId ? await data.plans.pages(nextPlanId) : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل صفحات الخطة.');
    }
  }

  async function handleCreateDraft(page: PlanPage) {
    if (!site) return;
    setBusy(`draft-${page.id}`);
    setError('');
    setNotice('');
    try {
      const content = buildDraftContent(site, page);
      const created = await data.drafts.create({
        siteId: site.id,
        planPageId: page.id,
        ...content,
      });
      await data.plans.updatePage(page.id, { status: 'drafted' }).catch(() => null);
      setPages((prev) => prev.map((p) => (p.id === page.id ? { ...p, status: 'drafted' } : p)));
      setDrafts((prev) => [created, ...prev]);
      setNotice('اتعملت مسودة جديدة. افتح تبويب المسودات للمراجعة والتحرير.');
      setTab('drafts');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إنشاء المسودة.');
    } finally {
      setBusy('');
    }
  }

  async function handleSaveDraft(draftId: string, patch: { title: string; h1: string; bodyMd: string }) {
    const updated = await data.drafts.update(draftId, patch);
    setDrafts((prev) => prev.map((d) => (d.id === draftId ? updated : d)));
    setNotice('اتحفظت تعديلات المسودة.');
  }

  async function handleDecideDraft(draft: Draft, decision: 'approved' | 'rejected') {
    setBusy(`decide-${draft.id}`);
    setError('');
    try {
      const updated = await data.drafts.decide(draft.id, decision);
      setDrafts((prev) => prev.map((d) => (d.id === draft.id ? updated : d)));
      if (decision === 'approved' && draft.planPageId) {
        await data.plans.updatePage(draft.planPageId, { status: 'approved' }).catch(() => null);
        setPages((prev) => prev.map((p) => (p.id === draft.planPageId ? { ...p, status: 'approved' } : p)));
      }
      setNotice(decision === 'approved' ? 'اتعتمدت المسودة وتقدر تصدّرها Markdown أو HTML.' : 'اترفضت المسودة.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ القرار.');
    } finally {
      setBusy('');
    }
  }

  async function handleDeleteDraft(draft: Draft) {
    setBusy(`del-${draft.id}`);
    try {
      await data.drafts.remove(draft.id);
      setDrafts((prev) => prev.filter((d) => d.id !== draft.id));
      setNotice('اتحذفت المسودة.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف المسودة.');
    } finally {
      setBusy('');
    }
  }

  async function handleSaveSite(event: FormEvent) {
    event.preventDefault();
    if (!site) return;
    setBusy('save-site');
    setError('');
    setNotice('');
    try {
      const updated = await data.sites.update(site.id, {
        productName: editName.trim() || site.productName,
        description: editDesc.trim(),
        audience: editAudience.trim(),
        competitors: editCompetitors
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
      });
      setSite(updated);
      setNotice('اتحفظت بيانات الموقع بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث بيانات الموقع.');
    } finally {
      setBusy('');
    }
  }

  async function handleDeleteSite() {
    if (!site) return;
    const confirmed = window.confirm(`متأكد من حذف موقع «${site.productName || site.domain}»؟`);
    if (!confirmed) return;
    setBusy('delete-site');
    try {
      await data.sites.remove(site.id);
      navigate('/app/sites', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف الموقع.');
      setBusy('');
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`اتنسخ ${label} للحافظة.`);
    } catch {
      setNotice('تعذر النسخ التلقائي — استخدم زر التحميل.');
    }
  }

  return (
    <Shell variant="app" title={site ? site.productName || site.domain : 'ملف الموقع'}>
      <div className="s10-page">
        <div className="s10-breadcrumb">
          <Link to="/app/sites" className="panel-link">
            ← كل المواقع
          </Link>
        </div>

        {loading ? (
          <section className="panel-card s10-loading-box" role="status">
            <span className="guard-spinner" aria-hidden="true" />
            <p>جارٍ تحميل ملف الموقع...</p>
          </section>
        ) : !site ? (
          <section className="panel-card gx-empty">
            <h1>الموقع غير موجود</h1>
            <p>{error || 'ممكن يكون اتحذف أو الرابط غير صحيح.'}</p>
            <Link to="/app/sites" className="btn btn-primary">
              العودة للمواقع
            </Link>
          </section>
        ) : (
          <>
            <header className="panel-card s10-site-header">
              <div className="s10-site-header-main">
                <ScoreRing score={latest?.score ?? null} size={82} label="صحة" strokeWidth={7} />
                <div>
                  <div className="gx-row-tags">
                    <span className="status-pill status-sand" dir="ltr">
                      {site.domain}
                    </span>
                    <span className="status-pill status-warning">ترتيب جوجل: لسه ما اتقاسش</span>
                    {scoreDelta !== null && scoreDelta !== 0 ? (
                      <span
                        className={
                          scoreDelta > 0 ? 'status-pill status-success' : 'status-pill status-error'
                        }
                        dir="ltr"
                      >
                        {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta}
                      </span>
                    ) : null}
                  </div>
                  <h1>{site.productName || site.domain}</h1>
                  <p>{site.description || 'أضف وصفاً مختصراً للمنتج من تبويب الإعدادات لتحسين خطط الصفحات.'}</p>
                </div>
              </div>
              <div className="gx-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy === 'audit'}
                  onClick={() => void handleRunAudit()}
                >
                  {busy === 'audit' ? 'جارٍ الفحص...' : 'إعادة فحص'}
                </button>
                <a
                  href={site.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-ghost"
                >
                  زيارة الموقع
                </a>
              </div>
            </header>

            {error ? <p className="gx-alert gx-alert-error" role="alert">{error}</p> : null}
            {notice ? <p className="gx-alert gx-alert-success" role="status">{notice}</p> : null}

            <nav className="s10-tabbar" role="tablist" aria-label="أقسام الموقع">
              {TAB_ITEMS.map((tab) => {
                const count =
                  tab.key === 'drafts'
                    ? drafts.length
                    : tab.key === 'approvals'
                      ? pendingDrafts.length
                      : tab.key === 'plan'
                        ? pages.length
                        : null;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.key}
                    className={activeTab === tab.key ? 's10-tab s10-tab-active' : 's10-tab'}
                    onClick={() => setTab(tab.key)}
                  >
                    <span>{tab.label}</span>
                    {count !== null && count > 0 ? <span className="s10-tab-count">{count}</span> : null}
                  </button>
                );
              })}
            </nav>

            {activeTab === 'analysis' ? (
              <div className="s10-stack">
                {!latest ? (
                  <section className="panel-card gx-empty">
                    <h2>لسه ما اتفحصش الموقع ده</h2>
                    <p>دوس «إعادة فحص» أو استخدم الفاحص المباشر لرؤية حالة الملفات والملاحظات.</p>
                    <button type="button" className="btn btn-primary" onClick={() => void handleRunAudit()}>
                      شغّل الفحص الآن
                    </button>
                  </section>
                ) : (
                  <>
                    <section className="s10-metrics-grid" aria-label="مؤشرات الفحص">
                      <article className="s10-metric-card">
                        <span className="kpi-label">طول العنوان</span>
                        <strong>{latest.metrics.titleLength ?? '—'}</strong>
                      </article>
                      <article className="s10-metric-card">
                        <span className="kpi-label">عدد الكلمات</span>
                        <strong>{latest.metrics.wordCount ?? '—'}</strong>
                      </article>
                      <article className="s10-metric-card">
                        <span className="kpi-label">الروابط الداخلية</span>
                        <strong>{latest.metrics.internalLinks ?? '—'}</strong>
                      </article>
                      <article className="s10-metric-card">
                        <span className="kpi-label">robots.txt</span>
                        <strong>{latest.metrics.hasRobots ? 'موجود' : 'ناقص'}</strong>
                      </article>
                      <article className="s10-metric-card">
                        <span className="kpi-label">sitemap.xml</span>
                        <strong>{latest.metrics.hasSitemap ? 'موجود' : 'ناقص'}</strong>
                      </article>
                      <article className="s10-metric-card">
                        <span className="kpi-label">llms.txt</span>
                        <strong>{latest.metrics.hasLlms ? 'موجود' : 'ناقص'}</strong>
                      </article>
                      <article className="s10-metric-card">
                        <span className="kpi-label">Schema (JSON-LD)</span>
                        <strong>{latest.metrics.hasSchema ? 'موجود' : 'ناقص'}</strong>
                      </article>
                      <article className="s10-metric-card">
                        <span className="kpi-label">المنافسون المسجلون</span>
                        <strong>{site.competitors.length}</strong>
                      </article>
                    </section>

                    <section className="panel-card">
                      <div className="panel-card-head">
                        <h2>الملاحظات والحلول المقترحة ({latest.issues.length})</h2>
                        <span className="gx-muted" dir="ltr">
                          {formatDateTime(latest.fetchedAt)}
                        </span>
                      </div>
                      {latest.issues.length === 0 ? (
                        <p className="gx-muted">ممتاز! مفيش ملاحظات حرجة مسجلة في آخر فحص.</p>
                      ) : (
                        <ul className="s10-issues-list">
                          {latest.issues.map((issue, idx) => (
                            <li key={`${latest.id}-i-${idx}`} className="s10-issue-row">
                              <div className="gx-row-tags">
                                <span
                                  className={
                                    issue.level === 'critical'
                                      ? 'status-pill status-error'
                                      : issue.level === 'warning'
                                        ? 'status-pill status-warning'
                                        : 'status-pill status-sand'
                                  }
                                >
                                  {issue.level === 'critical'
                                    ? 'حرج'
                                    : issue.level === 'warning'
                                      ? 'تحذير'
                                      : 'معلومة'}
                                </span>
                                <strong>{issue.message}</strong>
                              </div>
                              <p>{issue.fix}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>

                    {analyses.length > 1 ? (
                      <section className="panel-card">
                        <h2>سجل الفحوصات السابقة ({analyses.length})</h2>
                        <ul className="s10-list">
                          {analyses.map((run) => (
                            <li key={run.id} className="s10-list-row">
                              <span dir="ltr" className="cell-mono">
                                {formatDateTime(run.fetchedAt)}
                              </span>
                              <span className="status-pill status-sand" dir="ltr">
                                {run.score === null ? 'فشل' : `${run.score}/100`}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}

            {activeTab === 'plan' ? (
              <div className="s10-stack">
                <section className="panel-card">
                  <h2>توليد خطة صفحات بنية شراء</h2>
                  <div className="gx-form-grid">
                    <label className="gx-field">
                      <span>هدف الخطة (اختياري)</span>
                      <input
                        value={planBrief}
                        onChange={(e) => setPlanBrief(e.target.value)}
                        placeholder="مثال: صفحات مقارنات وبدائل تستهدف التجار"
                      />
                    </label>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy === 'plan'}
                      onClick={() => void handleGeneratePlan()}
                    >
                      {busy === 'plan' ? 'جارٍ التوليد...' : 'ولّد خطة جديدة'}
                    </button>
                  </div>
                  {plans.length > 1 ? (
                    <label className="gx-field gx-field-wide">
                      <span>اختر الخطة المعروضة</span>
                      <select value={planId} onChange={(e) => void handleChangePlan(e.target.value)}>
                        {plans.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.brief || 'خطة بدون عنوان'} — {formatDateTime(p.createdAt)}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                </section>

                <section className="panel-card">
                  <div className="panel-card-head">
                    <h2>صفحات الخطة ({filteredPages.length})</h2>
                    <div className="s10-filter-pills">
                      <button
                        type="button"
                        className={planFilter === 'all' ? 's10-chip s10-chip-active' : 's10-chip'}
                        onClick={() => setPlanFilter('all')}
                      >
                        الكل
                      </button>
                      {(Object.keys(PAGE_TYPE_LABELS) as PlanPage['pageType'][]).map((type) => (
                        <button
                          key={type}
                          type="button"
                          className={planFilter === type ? 's10-chip s10-chip-active' : 's10-chip'}
                          onClick={() => setPlanFilter(type)}
                        >
                          {PAGE_TYPE_LABELS[type]}
                        </button>
                      ))}
                    </div>
                  </div>
                  {filteredPages.length === 0 ? (
                    <p className="gx-muted">مفيش صفحات في الفلتر ده. ولّد خطة أو غيّر التصنيف.</p>
                  ) : (
                    <div className="gx-card-list">
                      {filteredPages.map((page) => (
                        <article key={page.id} className="gx-row-card">
                          <div className="gx-row-main">
                            <div className="gx-row-tags">
                              <span className="status-pill status-sand">{PAGE_TYPE_LABELS[page.pageType]}</span>
                              <span className="status-pill status-sand">{INTENT_LABELS[page.intent]}</span>
                              <span className="status-pill status-warning">أولوية {page.priority}</span>
                              {page.status !== 'planned' ? (
                                <span className="status-pill status-success">
                                  {page.status === 'approved' ? 'معتمدة' : 'اتعملت مسودة'}
                                </span>
                              ) : null}
                            </div>
                            <h3>{page.keyword}</h3>
                            <p>{page.reason}</p>
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busy === `draft-${page.id}`}
                            onClick={() => void handleCreateDraft(page)}
                          >
                            {busy === `draft-${page.id}` ? 'جارٍ الإنشاء...' : 'اعمل مسودة'}
                          </button>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ) : null}

            {activeTab === 'drafts' || activeTab === 'approvals' ? (
              <div className="s10-stack">
                {(() => {
                  const list = activeTab === 'approvals' ? pendingDrafts : drafts;
                  if (list.length === 0) {
                    return (
                      <section className="panel-card gx-empty">
                        <h2>
                          {activeTab === 'approvals'
                            ? 'مفيش مسودات مستنية موافقتك'
                            : 'لسه ما اتعملتش مسودات للموقع ده'}
                        </h2>
                        <p>روح لتبويب «الخطة» وحوّل أي صفحة لمسودة عربية منظمة بعلامات [أكّد هنا ...].</p>
                        <button type="button" className="btn btn-primary" onClick={() => setTab('plan')}>
                          افتح خطة الموقع
                        </button>
                      </section>
                    );
                  }
                  return list.map((draft, i) => (
                    <DraftEditorCard
                      key={draft.id}
                      draft={draft}
                      site={site}
                      defaultOpen={i === 0}
                      busy={busy.startsWith('decide-') || busy.startsWith('del-')}
                      onSave={handleSaveDraft}
                      onDecide={handleDecideDraft}
                      onDelete={handleDeleteDraft}
                      onNotify={setNotice}
                    />
                  ));
                })()}
              </div>
            ) : null}

            {activeTab === 'intelligence' ? (
              <div className="s10-stack">
                <section className="s10-kpi-grid" aria-label="ملخص ذكاء المحتوى والروابط">
                  <article className="s10-kpi-card">
                    <span className="kpi-label">الصفحات المحورية (Pillars)</span>
                    <strong className="s10-kpi-num">{linkReport.pillarCount}</strong>
                    <span className="gx-muted">من خطة الموقع والمسودات</span>
                  </article>
                  <article className="s10-kpi-card">
                    <span className="kpi-label">صفحات يتيمة (بدون روابط داخلة)</span>
                    <strong className="s10-kpi-num s10-kpi-clay">{linkReport.orphanCount}</strong>
                    <span className="gx-muted">تحتاج ربطاً من صفحات ذات صلة</span>
                  </article>
                  <article className="s10-kpi-card">
                    <span className="kpi-label">مرشّحات تداخل الكلمات</span>
                    <strong className="s10-kpi-num">{cannibalization.length}</strong>
                    <span className="gx-muted">مرشّحات للمراجعة وليست حكماً نهائياً</span>
                  </article>
                  <article className="s10-kpi-card">
                    <span className="kpi-label">تنبيهات تشابه المسودات</span>
                    <strong className="s10-kpi-num">{samenessWarnings.length}</strong>
                    <span className="gx-muted">مراجعة منع التكرار (Sameness)</span>
                  </article>
                </section>

                <section className="panel-card">
                  <div className="panel-card-head">
                    <div>
                      <h2>مصفوفة الروابط الداخلية المقترحة ({linkReport.suggestions.length})</h2>
                      <p className="gx-muted">تربط الصفحات الفرعية (Clusters) بالصفحات المحورية (Pillars) بصيغة Markdown جاهزة للصق.</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={linkReport.suggestions.length === 0}
                      onClick={() => {
                        const csv = buildUtf8Csv(
                          ['من الصفحة', 'إلى الصفحة', 'نص الرابط', 'كود Markdown', 'درجة الترابط', 'السبب'],
                          linkReport.suggestions.map((s) => [
                            s.fromTitle,
                            s.toTitle,
                            s.anchorText,
                            s.markdownSnippet,
                            s.score,
                            s.reason,
                          ]),
                        );
                        downloadTextFile(`${site.domain}-internal-links.csv`, csv, 'text/csv;charset=utf-8');
                        setNotice('تم تنزيل مصفوفة الروابط الداخلية بصيغة CSV.');
                      }}
                    >
                      تصدير CSV
                    </button>
                  </div>
                  {linkReport.suggestions.length === 0 ? (
                    <p className="gx-muted">ولّد خطة صفحات أو مسودتين على الأقل ليبدأ بناء شبكة الروابط الداخلية تلقائياً.</p>
                  ) : (
                    <div className="gx-card-list">
                      {linkReport.suggestions.slice(0, 12).map((sug) => (
                        <article key={sug.id} className="gx-row-card">
                          <div className="gx-row-main">
                            <div className="gx-row-tags">
                              <span className="status-pill status-sand">ترابط {sug.score}%</span>
                              <span className="gx-muted">من: {sug.fromTitle}</span>
                            </div>
                            <h3>إلى: {sug.toTitle}</h3>
                            <p>{sug.reason}</p>
                            <code className="s10-inline-code" dir="rtl">{sug.markdownSnippet}</code>
                          </div>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => void copyText(sug.markdownSnippet, 'رابط Markdown')}
                          >
                            نسخ الرابط
                          </button>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                <section className="panel-card">
                  <div className="panel-card-head">
                    <div>
                      <h2>كاشف تداخل الكلمات المفتاحية (Cannibalization)</h2>
                      <p className="gx-muted">تحليل Jaccard بعد استبعاد الكلمات الشائعة — يُعرض كمرشّحات للمراجعة وليست حكماً نهائياً.</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={cannibalization.length === 0}
                      onClick={() => {
                        const csv = buildUtf8Csv(
                          ['الصفحة أ', 'الصفحة ب', 'التشابه %', 'الكلمات المشتركة', 'التوصية'],
                          cannibalization.map((c) => [
                            c.itemA.title,
                            c.itemB.title,
                            c.similarityPercent,
                            c.overlapTerms.join(' | '),
                            c.recommendation,
                          ]),
                        );
                        downloadTextFile(`${site.domain}-cannibalization.csv`, csv, 'text/csv;charset=utf-8');
                        setNotice('تم تنزيل تقرير تداخل الكلمات بصيغة CSV.');
                      }}
                    >
                      تصدير CSV
                    </button>
                  </div>
                  {cannibalization.length === 0 ? (
                    <p className="gx-alert gx-alert-success">مفيش تداخل كلمات قوي مكتشف بين صفحات الخطة والمسودات الحالية.</p>
                  ) : (
                    <div className="gx-card-list">
                      {cannibalization.map((cand) => (
                        <article key={cand.id} className="gx-row-card">
                          <div className="gx-row-main">
                            <div className="gx-row-tags">
                              <span className={cand.severity === 'high' ? 'status-pill status-error' : 'status-pill status-warning'}>
                                تشابه {cand.similarityPercent}%
                              </span>
                              <span className="status-pill status-sand">
                                كلمات مشتركة: {cand.overlapTerms.join('، ')}
                              </span>
                            </div>
                            <h3>{cand.itemA.title} ↔ {cand.itemB.title}</h3>
                            <p>{cand.recommendation}</p>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                <section className="panel-card">
                  <h2>مراجع التشابه بين المسودات (Sameness Reviewer)</h2>
                  <p className="gx-muted">مستوحى من DispatchSEO حتى لا تبدو المسودة رقم 10 كنسخة مكررة من المسودة رقم 2.</p>
                  {samenessWarnings.length === 0 ? (
                    <p className="gx-muted">لا توجد تحذيرات تشابه مرتفع بين مسودات هذا الموقع.</p>
                  ) : (
                    <div className="gx-card-list">
                      {samenessWarnings.map((warn) => (
                        <article key={warn.id} className="gx-row-card">
                          <div className="gx-row-main">
                            <div className="gx-row-tags">
                              <span className="status-pill status-warning">تشابه نصي {warn.similarityPercent}%</span>
                            </div>
                            <h3>{warn.draftATitle} ↔ {warn.draftBTitle}</h3>
                            <p>{warn.advice}</p>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            ) : null}

            {activeTab === 'geo' ? (
              <div className="s10-stack">
                <div className="s10-honesty-strip" role="note">
                  <span className="status-pill status-sand">ملاحظة صدق</span>
                  <p>
                    ملف <strong>llms.txt</strong> مقترح اختياري منخفض التكلفة لتسهيل قراءة موقعك من وكلاء الذكاء الاصطناعي، وليس عامل ترتيب مضموناً في جوجل.
                  </p>
                </div>

                <section className="panel-card">
                  <div className="panel-card-head">
                    <div>
                      <h2>ملف llms.txt الجاهز للموقع</h2>
                      <p className="gx-muted">درجة الفحص من 9 معايير: <strong>{llmsValidation.score}/100</strong>. ارفعه على المسار <span dir="ltr">/llms.txt</span>.</p>
                    </div>
                    <div className="gx-actions">
                      <span
                        className={
                          llmsValidation.band === 'strong'
                            ? 'status-pill status-success'
                            : llmsValidation.band === 'good'
                              ? 'status-pill status-warning'
                              : 'status-pill status-error'
                        }
                        dir="ltr"
                      >
                        {llmsValidation.score}/100
                      </span>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copyText(llmsTxt, 'llms.txt')}>
                        نسخ
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => downloadTextFile('llms.txt', llmsTxt)}
                      >
                        تحميل llms.txt
                      </button>
                    </div>
                  </div>
                  <pre className="s10-code-box" dir="ltr">{llmsTxt}</pre>
                </section>

                <section className="panel-card">
                  <div className="panel-card-head">
                    <div>
                      <h2>خريطة الموقع sitemap.xml</h2>
                      <p className="gx-muted">تتضمن الصفحة الرئيسية والأسعار وكل المسودات المعتمدة تلقائياً.</p>
                    </div>
                    <div className="gx-actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copyText(sitemapXml, 'sitemap.xml')}>
                        نسخ
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => downloadTextFile('sitemap.xml', sitemapXml, 'application/xml;charset=utf-8')}
                      >
                        تحميل sitemap.xml
                      </button>
                    </div>
                  </div>
                  <pre className="s10-code-box" dir="ltr">{sitemapXml}</pre>
                </section>

                <section className="panel-card">
                  <div className="panel-card-head">
                    <div>
                      <h2>ملف robots.txt مع التحكم في زواحف AI</h2>
                      <p className="gx-muted">حدد الزواحف المسموح بها وحمّل الملف مباشرة.</p>
                    </div>
                    <div className="gx-actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copyText(robotsTxt, 'robots.txt')}>
                        نسخ
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => downloadTextFile('robots.txt', robotsTxt)}
                      >
                        تحميل robots.txt
                      </button>
                    </div>
                  </div>
                  <div className="s10-toggle-row">
                    <label className="s10-check-label">
                      <input type="checkbox" checked={allowGptBot} onChange={(e) => setAllowGptBot(e.target.checked)} />
                      <span dir="ltr">GPTBot</span>
                    </label>
                    <label className="s10-check-label">
                      <input type="checkbox" checked={allowClaudeBot} onChange={(e) => setAllowClaudeBot(e.target.checked)} />
                      <span dir="ltr">ClaudeBot</span>
                    </label>
                    <label className="s10-check-label">
                      <input type="checkbox" checked={allowPerplexityBot} onChange={(e) => setAllowPerplexityBot(e.target.checked)} />
                      <span dir="ltr">PerplexityBot</span>
                    </label>
                    <label className="s10-check-label">
                      <input type="checkbox" checked={allowGoogleExtended} onChange={(e) => setAllowGoogleExtended(e.target.checked)} />
                      <span dir="ltr">Google-Extended</span>
                    </label>
                  </div>
                  <pre className="s10-code-box" dir="ltr">{robotsTxt}</pre>
                </section>

                <section className="panel-card">
                  <div className="panel-card-head">
                    <div>
                      <h2>بيانات Organization (JSON-LD)</h2>
                      <p className="gx-muted">أضفها داخل وسم <span dir="ltr">&lt;script type=&quot;application/ld+json&quot;&gt;</span> في الصفحة الرئيسية.</p>
                    </div>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copyText(orgJsonLd, 'JSON-LD')}>
                      نسخ الكود
                    </button>
                  </div>
                  <pre className="s10-code-box" dir="ltr">{orgJsonLd}</pre>
                </section>
              </div>
            ) : null}

            {activeTab === 'settings' ? (
              <div className="s10-overview-grid">
                <section className="panel-card">
                  <h2>تعديل بيانات الموقع</h2>
                  <form className="s10-stack" onSubmit={(e) => void handleSaveSite(e)}>
                    <label className="gx-field">
                      <span>اسم المنتج / الموقع</span>
                      <input value={editName} onChange={(e) => setEditName(e.target.value)} required />
                    </label>
                    <label className="gx-field">
                      <span>وصف مختصر للمنتج</span>
                      <textarea
                        rows={3}
                        className="s10-textarea"
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                      />
                    </label>
                    <label className="gx-field">
                      <span>الجمهور المستهدف</span>
                      <input value={editAudience} onChange={(e) => setEditAudience(e.target.value)} />
                    </label>
                    <label className="gx-field">
                      <span>المنافسون (افصل بين كل منافس بفاصلة)</span>
                      <input
                        value={editCompetitors}
                        onChange={(e) => setEditCompetitors(e.target.value)}
                        placeholder="منافس 1, منافس 2"
                      />
                    </label>
                    <div className="gx-actions">
                      <button type="submit" className="btn btn-primary" disabled={busy === 'save-site'}>
                        {busy === 'save-site' ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost s10-btn-danger"
                        disabled={busy === 'delete-site'}
                        onClick={() => void handleDeleteSite()}
                      >
                        حذف الموقع
                      </button>
                    </div>
                  </form>
                </section>

                <section className="panel-card">
                  <h2>سجل نشاط الموقع ({activity.length})</h2>
                  {activity.length === 0 ? (
                    <p className="gx-muted">لا توجد أحداث مسجلة بعد.</p>
                  ) : (
                    <ul className="s10-timeline">
                      {activity.map((item) => (
                        <li key={item.id} className="s10-timeline-item">
                          <span className="s10-timeline-dot" aria-hidden="true" />
                          <div className="s10-timeline-content">
                            <strong>{item.text}</strong>
                            <span className="gx-muted" dir="ltr">
                              {formatDateTime(item.at)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            ) : null}
          </>
        )}
      </div>
    </Shell>
  );
}
