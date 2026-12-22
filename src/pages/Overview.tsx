import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../components/Shell';
import ScoreRing from '../components/ScoreRing';
import { ensureStudioClient } from '../lib/studio-client';
import {
  data,
  useSession,
  type Analysis,
  type Draft,
  type Profile,
  type Site,
} from '../lib/provider';

type SiteSummary = {
  site: Site;
  analysis: Analysis | null;
};

function formatShortDate(iso: string | null): string {
  if (!iso) return 'لسه ما اتفحصش';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);
}

export default function Overview() {
  const { user } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [siteRows, setSiteRows] = useState<SiteSummary[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [meProfile, siteList, allDrafts] = await Promise.all([
        data.profile.get().catch(() => null),
        data.sites.list(),
        data.drafts.list(),
      ]);
      const latestAnalyses = await Promise.all(
        siteList.map((site) => data.analyses.latest(site.id).catch(() => null)),
      );
      setProfile(meProfile);
      setSiteRows(siteList.map((site, i) => ({ site, analysis: latestAnalyses[i] })));
      setDrafts(allDrafts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات لوحة التحكم.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const metrics = useMemo(() => {
    const scored = siteRows
      .map((r) => r.analysis?.score)
      .filter((s): s is number => typeof s === 'number');
    const avgScore = scored.length > 0 ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;
    const healthyCount = scored.filter((s) => s >= 80).length;
    const warningCount = scored.filter((s) => s >= 50 && s < 80).length;
    const criticalCount = scored.filter((s) => s < 50).length;
    const pendingDrafts = drafts.filter((d) => d.status === 'pending');
    const approvedDrafts = drafts.filter((d) => d.status === 'approved' || d.status === 'exported');
    return {
      totalSites: siteRows.length,
      auditedCount: scored.length,
      avgScore,
      healthyCount,
      warningCount,
      criticalCount,
      pendingDrafts,
      approvedCount: approvedDrafts.length,
    };
  }, [siteRows, drafts]);

  const sitesNeedingAttention = useMemo(() => {
    return [...siteRows]
      .sort((a, b) => {
        const sa = a.analysis?.score ?? -1;
        const sb = b.analysis?.score ?? -1;
        return sa - sb;
      })
      .slice(0, 5);
  }, [siteRows]);

  const activityItems = useMemo(() => {
    const events: Array<{ id: string; title: string; meta: string; at: string; to: string }> = [];
    siteRows.forEach(({ site, analysis }) => {
      if (analysis) {
        events.push({
          id: `an-${analysis.id}`,
          title: `تحليل ${site.productName || site.domain}`,
          meta: analysis.score !== null ? `الدرجة: ${analysis.score}/100` : 'فشل الفحص',
          at: analysis.fetchedAt,
          to: `/app/sites/${site.id}`,
        });
      }
    });
    drafts.forEach((draft) => {
      const site = siteRows.find((r) => r.site.id === draft.siteId)?.site;
      events.push({
        id: `dr-${draft.id}`,
        title: `مسودة: ${draft.title}`,
        meta:
          draft.status === 'pending'
            ? 'بانتظار الموافقة'
            : draft.status === 'approved'
              ? 'معتمدة'
              : draft.status === 'rejected'
                ? 'مرفوضة'
                : 'اتصدّرت',
        at: draft.updatedAt,
        to: `/app/sites/${draft.siteId}?tab=drafts`,
      });
      if (!site) return;
    });
    return events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 6);
  }, [siteRows, drafts]);

  async function handleQuickDecide(draft: Draft, decision: 'approved' | 'rejected') {
    setBusyId(draft.id);
    setNotice('');
    try {
      const updated = await data.drafts.decide(draft.id, decision);
      setDrafts((prev) => prev.map((d) => (d.id === draft.id ? updated : d)));
      setNotice(decision === 'approved' ? 'اتعتمدت المسودة وبقت جاهزة للتصدير.' : 'اترفضت المسودة.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ القرار.');
    } finally {
      setBusyId('');
    }
  }

  async function handleAddStudio() {
    setBusyId('studio');
    setError('');
    try {
      const { site, created } = await ensureStudioClient();
      setNotice(created ? `اتضاف ${site.productName} بنجاح.` : `${site.productName} موجود بالفعل.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إضافة Sadara Studio.');
    } finally {
      setBusyId('');
    }
  }

  const displayName = profile?.name ?? user?.name ?? 'صديق صدارة';
  const credits = profile?.credits ?? user?.credits ?? 0;

  return (
    <Shell variant="app" title="نظرة عامة">
      <div className="s10-page">
        <header className="s10-hero-bar">
          <div>
            <h1>أهلاً، {displayName}</h1>
            <p>
              ملخص حي لحالة مواقعك التقنية، المسودات التي تنتظر اعتمادك، والخطوات التالية لرفع جاهزية الظهور.
            </p>
          </div>
          <div className="gx-actions">
            <Link to="/audit" className="btn btn-primary">
              فحص موقع مباشر
            </Link>
            <Link to="/app/plans" className="btn btn-ghost">
              ولّد خطة صفحات
            </Link>
            <Link to="/tools" className="btn btn-ghost">
              أدوات GEO مجانية
            </Link>
          </div>
        </header>

        <div className="s10-honesty-strip" role="note">
          <span className="status-pill status-warning">لسه ما اتقاسش</span>
          <p>
            ترتيب جوجل والظهور في إجابات الذكاء الاصطناعي تبقى «لسه ما اتقاسش» لحين ربط مصدر قياس حقيقي مثل Google Search Console.
            الأرقام بالأسفل مبنية على تحليلات مواقعك ومسوداتك الفعلية داخل الحساب فقط.
          </p>
        </div>

        {error ? <p className="gx-alert gx-alert-error" role="alert">{error}</p> : null}
        {notice ? <p className="gx-alert gx-alert-success" role="status">{notice}</p> : null}

        {loading ? (
          <section className="panel-card s10-loading-box" role="status">
            <span className="guard-spinner" aria-hidden="true" />
            <p>جارٍ تجميع ملخص مواقعك...</p>
          </section>
        ) : (
          <>
            <section className="s10-kpi-grid" aria-label="المؤشرات الرئيسية">
              <article className="s10-kpi-card">
                <span className="kpi-label">المواقع المسجلة</span>
                <strong className="s10-kpi-num">{metrics.totalSites}</strong>
                <span className="gx-muted">{metrics.auditedCount} موقع مفحوص</span>
              </article>
              <article className="s10-kpi-card s10-kpi-ring-card">
                <div className="s10-kpi-ring-copy">
                  <span className="kpi-label">متوسط صحة المواقع</span>
                  <strong className="s10-kpi-num" dir="ltr">
                    {metrics.avgScore === null ? '—' : `${metrics.avgScore}/100`}
                  </strong>
                  <span className="gx-muted">سليم: {metrics.healthyCount} · تحذير: {metrics.warningCount}</span>
                </div>
                <ScoreRing score={metrics.avgScore} size={56} strokeWidth={5} />
              </article>
              <article className="s10-kpi-card">
                <span className="kpi-label">بانتظار الموافقة</span>
                <strong className="s10-kpi-num s10-kpi-clay">{metrics.pendingDrafts.length}</strong>
                <span className="gx-muted">{metrics.approvedCount} مسودة معتمدة</span>
              </article>
              <article className="s10-kpi-card">
                <span className="kpi-label">الرصيد المتاح</span>
                <strong className="s10-kpi-num">{credits}</strong>
                <Link to="/app/billing" className="panel-link">
                  عرض السجل والخطة
                </Link>
              </article>
            </section>

            {metrics.totalSites === 0 ? (
              <section className="panel-card gx-empty">
                <h2>ابدأ بإضافة أول موقع</h2>
                <p>
                  ضيف موقعك من صفحة المواقع عشان تبدأ الفحص وتبني خطة صفحات نية الشراء، أو ابدأ مباشرة بإضافة عميل جاهز للتجربة.
                </p>
                <div className="gx-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busyId === 'studio'}
                    onClick={() => void handleAddStudio()}
                  >
                    {busyId === 'studio' ? 'جارٍ الإضافة...' : 'ضيف Sadara Studio كعميل أول'}
                  </button>
                  <Link to="/app/sites" className="btn btn-ghost">
                    إضافة موقع يدوياً
                  </Link>
                </div>
              </section>
            ) : (
              <div className="s10-overview-grid">
                <section className="panel-card">
                  <div className="panel-card-head">
                    <h2>مواقع تحتاج أولوية في التحسين</h2>
                    <Link to="/app/sites" className="panel-link">
                      كل المواقع ({metrics.totalSites})
                    </Link>
                  </div>

                  {metrics.auditedCount > 0 ? (
                    <div className="s10-dist-bar" aria-label="توزيع حالة صحة المواقع">
                      {metrics.healthyCount > 0 ? (
                        <span
                          className="s10-dist-seg s10-dist-good"
                          style={{ flex: metrics.healthyCount }}
                          title={`سليم: ${metrics.healthyCount}`}
                        />
                      ) : null}
                      {metrics.warningCount > 0 ? (
                        <span
                          className="s10-dist-seg s10-dist-warn"
                          style={{ flex: metrics.warningCount }}
                          title={`يحتاج تحسين: ${metrics.warningCount}`}
                        />
                      ) : null}
                      {metrics.criticalCount > 0 ? (
                        <span
                          className="s10-dist-seg s10-dist-bad"
                          style={{ flex: metrics.criticalCount }}
                          title={`حرج: ${metrics.criticalCount}`}
                        />
                      ) : null}
                    </div>
                  ) : null}

                  <ul className="s10-list">
                    {sitesNeedingAttention.map(({ site, analysis }) => {
                      const score = analysis?.score ?? null;
                      const pillClass =
                        score === null
                          ? 'status-pill status-sand'
                          : score >= 80
                            ? 'status-pill status-success'
                            : score >= 50
                              ? 'status-pill status-warning'
                              : 'status-pill status-error';
                      return (
                        <li key={site.id} className="s10-list-row">
                          <div className="s10-list-main">
                            <Link to={`/app/sites/${site.id}`} className="s10-site-link">
                              {site.productName || site.domain}
                            </Link>
                            <span className="cell-mono gx-muted" dir="ltr">
                              {site.domain}
                            </span>
                          </div>
                          <div className="s10-list-meta">
                            <span className={pillClass} dir="ltr">
                              {score === null ? '—' : `${score}/100`}
                            </span>
                            <Link to={`/app/sites/${site.id}`} className="btn btn-ghost btn-sm">
                              افتح الملف
                            </Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>

                <section className="panel-card">
                  <div className="panel-card-head">
                    <h2>طابور الموافقات السريع</h2>
                    <Link to="/app/approvals" className="panel-link">
                      عرض الكل ({metrics.pendingDrafts.length})
                    </Link>
                  </div>
                  {metrics.pendingDrafts.length === 0 ? (
                    <div className="s10-soft-empty">
                      <p>مفيش مسودات مستنية موافقتك دلوقتي.</p>
                      <Link to="/app/plans" className="btn btn-ghost btn-sm">
                        ولّد مسودة جديدة من الخطة
                      </Link>
                    </div>
                  ) : (
                    <ul className="s10-list">
                      {metrics.pendingDrafts.slice(0, 4).map((draft) => (
                        <li key={draft.id} className="s10-list-row">
                          <div className="s10-list-main">
                            <Link to={`/app/sites/${draft.siteId}?tab=approvals`} className="s10-site-link">
                              {draft.title}
                            </Link>
                            <span className="gx-muted" dir="ltr">/{draft.slug}</span>
                          </div>
                          <div className="gx-actions">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={busyId === draft.id}
                              onClick={() => void handleQuickDecide(draft, 'approved')}
                            >
                              اعتماد
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              disabled={busyId === draft.id}
                              onClick={() => void handleQuickDecide(draft, 'rejected')}
                            >
                              رفض
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            )}

            <section className="panel-card">
              <div className="panel-card-head">
                <h2>آخر النشاطات المسجلة</h2>
                <Link to="/app/growth" className="panel-link">
                  مركز النمو
                </Link>
              </div>
              {activityItems.length === 0 ? (
                <p className="gx-muted">لا يوجد نشاط مسجل بعد. ابدأ بفحص موقع أو توليد خطة.</p>
              ) : (
                <ul className="s10-timeline">
                  {activityItems.map((item) => (
                    <li key={item.id} className="s10-timeline-item">
                      <span className="s10-timeline-dot" aria-hidden="true" />
                      <div className="s10-timeline-content">
                        <Link to={item.to} className="s10-site-link">
                          {item.title}
                        </Link>
                        <span className="gx-muted">
                          {item.meta} · <span dir="ltr">{formatShortDate(item.at)}</span>
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </Shell>
  );
}
