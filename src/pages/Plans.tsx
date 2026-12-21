import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../components/Shell';
import { ensureStudioClient } from '../lib/studio-client';
import { buildDraftContent, buildPageBlueprints, exportMarkdown } from '../lib/plan-engine';
import {
  data,
  type Draft,
  type Plan,
  type PlanPage,
  type Site,
} from '../lib/provider';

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

const PAGE_STATUS_LABELS: Record<PlanPage['status'], string> = {
  planned: 'مخططة',
  drafted: 'اتعملت مسودة',
  approved: 'معتمدة',
};

const DRAFT_STATUS_META: Record<Draft['status'], { label: string; pill: string }> = {
  pending: { label: 'بانتظار الموافقة', pill: 'status-pill status-clay' },
  approved: { label: 'معتمدة', pill: 'status-pill status-success' },
  rejected: { label: 'مرفوضة', pill: 'status-pill status-error' },
  exported: { label: 'اتصدّرت', pill: 'status-pill status-sand' },
};

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function Plans() {
  const [sites, setSites] = useState<Site[]>([]);
  const [siteId, setSiteId] = useState('');
  const [plans, setPlans] = useState<Plan[]>([]);
  const [planId, setPlanId] = useState('');
  const [pages, setPages] = useState<PlanPage[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [brief, setBrief] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [openDraftId, setOpenDraftId] = useState('');

  const site = useMemo(() => sites.find((item) => item.id === siteId) ?? null, [sites, siteId]);

  const loadSiteData = useCallback(async (nextSiteId: string) => {
    const [sitePlans, siteDrafts] = await Promise.all([
      data.plans.list(nextSiteId),
      data.drafts.list(nextSiteId),
    ]);
    setPlans(sitePlans);
    setDrafts(siteDrafts);
    const firstPlan = sitePlans[0] ?? null;
    setPlanId(firstPlan?.id ?? '');
    setPages(firstPlan ? await data.plans.pages(firstPlan.id) : []);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await data.sites.list();
        if (!active) return;
        setSites(list);
        if (list[0]) {
          setSiteId(list[0].id);
          await loadSiteData(list[0].id);
        }
      } catch (err) {
        if (active) setError(errorMessage(err, 'تعذر تحميل المواقع. جرّب تحديث الصفحة.'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadSiteData]);

  async function changeSite(nextSiteId: string) {
    setSiteId(nextSiteId);
    setError('');
    setNotice('');
    setBusy('load');
    try {
      await loadSiteData(nextSiteId);
    } catch (err) {
      setError(errorMessage(err, 'تعذر تحميل خطة الموقع ده.'));
    } finally {
      setBusy('');
    }
  }

  async function changePlan(nextPlanId: string) {
    setPlanId(nextPlanId);
    setError('');
    setBusy('load');
    try {
      setPages(nextPlanId ? await data.plans.pages(nextPlanId) : []);
    } catch (err) {
      setError(errorMessage(err, 'تعذر تحميل صفحات الخطة.'));
    } finally {
      setBusy('');
    }
  }

  async function generatePlan() {
    if (!site) return;
    setBusy('plan');
    setError('');
    setNotice('');
    try {
      const analysis = await data.analyses.latest(site.id).catch(() => null);
      const blueprints = buildPageBlueprints(site, analysis);
      if (blueprints.length === 0) {
        setError('مش قادرين نبني خطة من بيانات الموقع الحالية. ضيف اسم المنتج والمنافسين والجمهور من صفحة المواقع وجرّب تاني.');
        return;
      }
      const plan = await data.plans.create(site.id, brief.trim() || `خطة صفحات نية الشراء لـ${site.productName || site.domain}`);
      const savedPages = await data.plans.addPages(plan.id, site.id, blueprints);
      setPlans((current) => [plan, ...current]);
      setPlanId(plan.id);
      setPages(savedPages);
      setNotice(`اتعملت خطة جديدة فيها ${savedPages.length} صفحة. اختار أي صفحة واعملها مسودة.`);
    } catch (err) {
      setError(errorMessage(err, 'تعذر توليد الخطة. اتأكد من الاتصال وجرّب تاني.'));
    } finally {
      setBusy('');
    }
  }

  async function generateDraft(page: PlanPage) {
    if (!site) return;
    setBusy(`draft-${page.id}`);
    setError('');
    setNotice('');
    try {
      const content = buildDraftContent(site, page);
      const draft = await data.drafts.create({
        siteId: site.id,
        planPageId: page.id,
        ...content,
      });
      const updatedPage = await data.plans.updatePage(page.id, { status: 'drafted' }).catch(() => null);
      if (updatedPage) {
        setPages((current) => current.map((item) => (item.id === page.id ? updatedPage : item)));
      }
      setDrafts((current) => [draft, ...current]);
      setOpenDraftId(draft.id);
      setNotice('اتعملت المسودة. راجع علامات [أكّد هنا ...] وحط الحقائق الخاصة بمنتجك قبل الاعتماد.');
    } catch (err) {
      setError(errorMessage(err, 'تعذر توليد المسودة. جرّب تاني.'));
    } finally {
      setBusy('');
    }
  }

  async function decideDraft(draft: Draft, decision: 'approved' | 'rejected') {
    setBusy(`decide-${draft.id}`);
    setError('');
    setNotice('');
    try {
      const updated = await data.drafts.decide(draft.id, decision);
      setDrafts((current) => current.map((item) => (item.id === draft.id ? updated : item)));
      if (decision === 'approved' && draft.planPageId) {
        const updatedPage = await data.plans
          .updatePage(draft.planPageId, { status: 'approved' })
          .catch(() => null);
        if (updatedPage) {
          setPages((current) =>
            current.map((item) => (item.id === updatedPage.id ? updatedPage : item)),
          );
        }
      }
      setNotice(decision === 'approved' ? 'اعتمدت المسودة. تقدر تصدّرها Markdown دلوقتي.' : 'اترفضت المسودة ومش هتتنشر.');
    } catch (err) {
      setError(errorMessage(err, 'تعذر حفظ قرارك على المسودة.'));
    } finally {
      setBusy('');
    }
  }

  function exportDraft(draft: Draft) {
    if (!site) return;
    downloadText(`${draft.slug || 'sadara-draft'}.md`, exportMarkdown(draft, site));
    setNotice('نزّل ملف Markdown. راجع علامات [أكّد هنا ...] قبل النشر.');
  }

  const pendingCount = drafts.filter((draft) => draft.status === 'pending').length;
  const approvedCount = drafts.filter((draft) => draft.status === 'approved').length;

  return (
    <Shell variant="app" title="الخطط والمسودات">
      <div className="gx-page">
        <div className="gx-head">
          <div>
            <h1>الخطط والمسودات</h1>
            <p>
              اختار موقع، ولّد خطة صفحات بنية شراء (مقارنات وبدائل وأسعار وحالات استخدام)،
              وحوّل أي صفحة لمسودة عربية تراجعها وتعتمدها قبل التصدير. مفيش حاجة بتتنشر لوحدها.
            </p>
          </div>
          <div className="gx-stats" aria-label="ملخص المسودات">
            <span className="status-pill status-sand">{pages.length} صفحة في الخطة</span>
            <span className="status-pill status-clay">{pendingCount} بانتظار الموافقة</span>
            <span className="status-pill status-success">{approvedCount} معتمدة</span>
          </div>
        </div>

        {error ? <p className="gx-alert gx-alert-error" role="alert">{error}</p> : null}
        {notice ? <p className="gx-alert gx-alert-success" role="status">{notice}</p> : null}

        {loading ? (
          <section className="panel-card"><p>جارٍ تحميل مواقعك...</p></section>
        ) : sites.length === 0 ? (
          <section className="panel-card gx-empty">
            <h2>لسه ما ضفتش موقع</h2>
            <p>ضيف موقعك الأول باسم المنتج والمنافسين والجمهور، وبعدين ارجع هنا تولّد الخطة. أو ابدأ بالعميل الأول الجاهز: Sadara Studio.</p>
            <div className="gx-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy !== ''}
                onClick={() => {
                  setBusy('studio');
                  setError('');
                  ensureStudioClient()
                    .then(async ({ site: studio }) => {
                      setSites([studio]);
                      setSiteId(studio.id);
                      await loadSiteData(studio.id);
                      setNotice('اتضاف Sadara Studio كعميل. دوس «ولّد خطة صفحات جديدة».');
                    })
                    .catch((err: unknown) =>
                      setError(errorMessage(err, 'تعذر إضافة الاستوديو كعميل. ضيفه يدويًا من صفحة المواقع.')),
                    )
                    .finally(() => setBusy(''));
                }}
              >
                {busy === 'studio' ? 'جارٍ الإضافة...' : 'ضيف الاستوديو كعميل'}
              </button>
              <Link to="/app/sites" className="btn btn-ghost">ضيف موقع تاني</Link>
            </div>
          </section>
        ) : (
          <>
            <section className="panel-card">
              <div className="panel-card-head">
                <h2>1. اختار الموقع وولّد الخطة</h2>
                <Link to="/app/sites" className="panel-link">إدارة المواقع</Link>
              </div>
              <div className="gx-form-grid">
                <label className="gx-field">
                  <span>الموقع</span>
                  <select value={siteId} onChange={(event) => void changeSite(event.target.value)}>
                    {sites.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.productName || item.domain} — {item.domain}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="gx-field">
                  <span>هدف الخطة (اختياري)</span>
                  <input
                    value={brief}
                    onChange={(event) => setBrief(event.target.value)}
                    placeholder="مثال: نركز على التجار اللي بيقارنوا قبل الشراء"
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy !== ''}
                  onClick={() => void generatePlan()}
                >
                  {busy === 'plan' ? 'جارٍ توليد الخطة...' : 'ولّد خطة صفحات جديدة'}
                </button>
              </div>
              {plans.length > 0 ? (
                <label className="gx-field gx-field-wide">
                  <span>الخطة المعروضة</span>
                  <select value={planId} onChange={(event) => void changePlan(event.target.value)}>
                    {plans.map((plan) => (
                      <option key={plan.id} value={plan.id}>
                        {plan.brief || 'خطة بدون عنوان'} — {new Date(plan.createdAt).toLocaleDateString('en-GB')}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="gx-muted">الموقع ده لسه ما عندوش خطة. دوس «ولّد خطة صفحات جديدة».</p>
              )}
            </section>

            <section className="panel-card">
              <div className="panel-card-head">
                <h2>2. صفحات الخطة</h2>
                <span className="status-pill status-warning">ترتيب جوجل: لسه ما اتقاسش</span>
              </div>
              {pages.length === 0 ? (
                <p className="gx-muted">مفيش صفحات لسه. ولّد خطة وهتظهر هنا مرتبة بالأولوية.</p>
              ) : (
                <div className="gx-card-list">
                  {[...pages]
                    .sort((a, b) => a.priority - b.priority || a.position - b.position)
                    .map((page) => (
                      <article key={page.id} className="gx-row-card">
                        <div className="gx-row-main">
                          <div className="gx-row-tags">
                            <span className="status-pill status-sand">{PAGE_TYPE_LABELS[page.pageType]}</span>
                            <span className="status-pill status-sand">{INTENT_LABELS[page.intent]}</span>
                            <span className="status-pill status-sand">أولوية {page.priority}</span>
                            <span className="status-pill status-sand">{PAGE_STATUS_LABELS[page.status]}</span>
                          </div>
                          <h3>{page.keyword}</h3>
                          <p>{page.reason}</p>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          disabled={busy !== ''}
                          onClick={() => void generateDraft(page)}
                        >
                          {busy === `draft-${page.id}` ? 'جارٍ التوليد...' : 'اعمل مسودة'}
                        </button>
                      </article>
                    ))}
                </div>
              )}
            </section>

            <section className="panel-card">
              <div className="panel-card-head">
                <h2>3. المسودات والموافقات</h2>
                <span className="gx-muted">التصدير بعد الاعتماد بس</span>
              </div>
              {drafts.length === 0 ? (
                <p className="gx-muted">مفيش مسودات لسه. اختار صفحة من الخطة ودوس «اعمل مسودة».</p>
              ) : (
                <div className="gx-card-list">
                  {drafts.map((draft) => {
                    const meta = DRAFT_STATUS_META[draft.status];
                    const isOpen = openDraftId === draft.id;
                    return (
                      <article key={draft.id} className="gx-row-card gx-draft-card">
                        <div className="gx-row-main">
                          <div className="gx-row-tags">
                            <span className={meta.pill}>{meta.label}</span>
                            <span className="gx-muted" dir="ltr">/{draft.slug}</span>
                          </div>
                          <h3>{draft.title}</h3>
                          <p>{draft.h1}</p>
                          {isOpen ? (
                            <pre className="gx-draft-body" dir="rtl">{draft.bodyMd}</pre>
                          ) : null}
                        </div>
                        <div className="gx-actions">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setOpenDraftId(isOpen ? '' : draft.id)}
                          >
                            {isOpen ? 'اقفل المعاينة' : 'عاين المسودة'}
                          </button>
                          {draft.status === 'pending' ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={busy !== ''}
                                onClick={() => void decideDraft(draft, 'approved')}
                              >
                                اعتماد
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                disabled={busy !== ''}
                                onClick={() => void decideDraft(draft, 'rejected')}
                              >
                                رفض
                              </button>
                            </>
                          ) : null}
                          {draft.status === 'approved' || draft.status === 'exported' ? (
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => exportDraft(draft)}
                            >
                              تصدير Markdown
                            </button>
                          ) : null}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </Shell>
  );
}
