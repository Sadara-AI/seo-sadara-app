import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../components/Shell';
import { data, type Analysis, type AnalysisStatus, type Site } from '../lib/provider';

type SiteRowStatus = AnalysisStatus | 'pending';

type AuditedSiteRow = {
  site: Site;
  analysis: Analysis | null;
  status: SiteRowStatus;
};

type StatusMeta = {
  label: string;
  pillClass: string;
};

const STATUS_META: Record<SiteRowStatus, StatusMeta> = {
  healthy: { label: 'سليم', pillClass: 'status-pill status-success' },
  needs_review: { label: 'يحتاج تحسين', pillClass: 'status-pill status-warning' },
  critical: { label: 'حرج', pillClass: 'status-pill status-error' },
  failed: { label: 'فشل الفحص', pillClass: 'status-pill status-clay' },
  pending: { label: 'بانتظار الفحص', pillClass: 'status-pill status-sand' },
};

const STATUS_FILTER_OPTIONS: Array<{ value: 'all' | SiteRowStatus; label: string }> = [
  { value: 'all', label: 'الكل' },
  { value: 'healthy', label: 'سليم (80+)' },
  { value: 'needs_review', label: 'يحتاج تحسين (50–79)' },
  { value: 'critical', label: 'حرج (أقل من 50)' },
  { value: 'failed', label: 'فشل الفحص' },
  { value: 'pending', label: 'بانتظار الفحص' },
];

function getSiteStatus(analysis: Analysis | null): SiteRowStatus {
  if (!analysis) return 'pending';
  return analysis.status;
}

function getScoreChipTone(score: number | null): 'success' | 'warning' | 'error' | 'empty' {
  if (score === null) return 'empty';
  if (score >= 80) return 'success';
  if (score >= 50) return 'warning';
  return 'error';
}

function formatLastChecked(iso: string | null): string {
  if (!iso) return 'لسه ما اتفحصش';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return iso;
  }
}

function formatSiteCount(count: number): string {
  if (count === 0) return '0 مواقع';
  if (count === 1) return 'موقع واحد';
  if (count === 2) return 'موقعان';
  if (count <= 10) return `${count} مواقع`;
  return `${count} موقعاً`;
}

function summarizeIssues(analysis: Analysis | null): string {
  if (!analysis) return 'لم يُنفَّذ أي فحص بعد';
  if (analysis.status === 'failed') {
    return analysis.error ?? 'تعذر إكمال الفحص الأخير';
  }
  if (analysis.issues.length === 0) {
    return 'لا توجد ملاحظات مسجّلة';
  }

  let critical = 0;
  let warning = 0;
  let info = 0;
  for (const issue of analysis.issues) {
    if (issue.level === 'critical') critical += 1;
    else if (issue.level === 'warning') warning += 1;
    else info += 1;
  }

  const parts: string[] = [];
  if (critical > 0) parts.push(`${critical} حرجة`);
  if (warning > 0) parts.push(`${warning} تحذير`);
  if (info > 0) parts.push(`${info} معلومة`);
  return parts.join(' · ');
}

function IconSearch() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20L16.2 16.2" />
    </svg>
  );
}

function IconClose() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6L18 18" />
      <path d="M18 6L6 18" />
    </svg>
  );
}

function IconPlus() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5V19" />
      <path d="M5 12H19" />
    </svg>
  );
}

function IconRefresh() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 11A8 8 0 0 0 6.3 5.7L4 8" />
      <path d="M4 3V8H9" />
      <path d="M4 13A8 8 0 0 0 17.7 18.3L20 16" />
      <path d="M20 21V16H15" />
    </svg>
  );
}

function IconInfo() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10.5V16" />
      <path d="M12 7.5H12.01" />
    </svg>
  );
}

function IconGlobe() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12H21" />
      <path d="M12 3C14.5 5.6 15.8 8.8 15.8 12C15.8 15.2 14.5 18.4 12 21C9.5 18.4 8.2 15.2 8.2 12C8.2 8.8 9.5 5.6 12 3Z" />
    </svg>
  );
}

function ScoreChip({ score }: { score: number | null }) {
  const tone = getScoreChipTone(score);
  if (score === null) {
    return (
      <span className="score-chip score-chip-empty" aria-label="الدرجة غير متاحة">
        <span className="score-chip-dot" aria-hidden="true" />
        <span>—</span>
      </span>
    );
  }
  return (
    <span className={`score-chip score-chip-${tone}`} aria-label={`درجة التحليل ${score} من 100`}>
      <span className="score-chip-dot" aria-hidden="true" />
      <span dir="ltr">
        <strong>{score}</strong>/100
      </span>
    </span>
  );
}

export default function Sites() {
  const [rows, setRows] = useState<AuditedSiteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | SiteRowStatus>('all');
  const [runningId, setRunningId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadSites = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const siteList = await data.sites.list();
      const analyses = await Promise.all(
        siteList.map((site) => data.analyses.latest(site.id))
      );
      setRows(
        siteList.map((site, index) => {
          const analysis = analyses[index];
          return {
            site,
            analysis,
            status: getSiteStatus(analysis),
          };
        })
      );
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'تعذر تحميل قائمة المواقع من المزوّد المحلي.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSites();
  }, [loadSites]);

  const counts = useMemo(() => {
    let healthy = 0;
    let attention = 0;
    let pending = 0;
    for (const row of rows) {
      if (row.status === 'healthy') healthy += 1;
      else if (row.status === 'pending') pending += 1;
      else attention += 1;
    }
    return { total: rows.length, healthy, attention, pending };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (statusFilter !== 'all' && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.site.productName.toLowerCase().includes(q) ||
        row.site.domain.toLowerCase().includes(q) ||
        row.site.url.toLowerCase().includes(q) ||
        row.site.audience.toLowerCase().includes(q) ||
        row.site.description.toLowerCase().includes(q)
      );
    });
  }, [rows, query, statusFilter]);

  const hasFilters = query.trim().length > 0 || statusFilter !== 'all';

  function resetFilters() {
    setQuery('');
    setStatusFilter('all');
  }

  async function handleRunAudit(site: Site) {
    setRunningId(site.id);
    setToast(null);
    try {
      const updated = await data.analyses.run(site.id);
      setRows((prev) =>
        prev.map((row) =>
          row.site.id === site.id
            ? {
                ...row,
                analysis: updated,
                status: getSiteStatus(updated),
              }
            : row
        )
      );
      setToast(`تم تحديث فحص «${site.productName}» محلياً (الدرجة: ${updated.score ?? '—'}/100).`);
    } catch (err) {
      setToast(
        err instanceof Error ? err.message : 'تعذر تشغيل الفحص التجريبي لهذا الموقع.'
      );
    } finally {
      setRunningId(null);
    }
  }

  return (
    <Shell variant="app" title="المواقع">
      <div className="sites-page">
        <header className="sites-page-head">
          <div className="sites-page-head-copy">
            <h1 className="sites-page-title">المواقع</h1>
            <p className="sites-page-desc">
              جدول المواقع المفحوصة مع درجة التحليل، آخر فحص، وحالة كل موقع. ترتيب جوجل والظهور الذكي:{' '}
              <strong>لسه ما اتقاسش</strong>.
            </p>
          </div>
          <Link to="/audit" className="btn btn-primary sites-new-btn">
            <IconPlus />
            <span>فحص موقع جديد</span>
          </Link>
        </header>

        <div className="sites-notice" role="note">
          <IconInfo />
          <p>
            <strong>وضع المعاينة المحلي:</strong> البيانات المعروضة قادمة من المزوّد التجريبي داخل{' '}
            <span dir="ltr">provider.ts</span> بدون خادم أو قاعدة بيانات. ترتيب جوجل والظهور في إجابات الذكاء الاصطناعي يبقيا{' '}
            <strong>لسه ما اتقاسش</strong>.
          </p>
        </div>

        {toast ? (
          <div className="sites-toast" role="status" aria-live="polite">
            {toast}
          </div>
        ) : null}

        <section className="sites-kpi-grid" aria-label="ملخص حالة المواقع">
          <article className="sites-kpi-card">
            <span className="kpi-label">إجمالي المواقع</span>
            <strong className="sites-kpi-value">{counts.total}</strong>
          </article>
          <article className="sites-kpi-card">
            <span className="kpi-label">سليمة (80+)</span>
            <strong className="sites-kpi-value sites-kpi-success">{counts.healthy}</strong>
          </article>
          <article className="sites-kpi-card">
            <span className="kpi-label">تحتاج متابعة</span>
            <strong className="sites-kpi-value sites-kpi-warning">{counts.attention}</strong>
          </article>
          <article className="sites-kpi-card">
            <span className="kpi-label">بانتظار الفحص</span>
            <strong className="sites-kpi-value">{counts.pending}</strong>
          </article>
        </section>

        <section className="panel-card sites-panel" aria-labelledby="sites-table-heading">
          <h2 id="sites-table-heading" className="sr-only">
            قائمة المواقع المفحوصة
          </h2>

          <div className="sites-toolbar">
            <div className="search-field sites-search">
              <label htmlFor="sites-search-input" className="sr-only">
                ابحث في المواقع بالاسم أو النطاق
              </label>
              <IconSearch />
              <input
                id="sites-search-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث باسم الموقع أو النطاق أو الجمهور..."
              />
              {query.length > 0 ? (
                <button
                  type="button"
                  className="sites-search-clear"
                  onClick={() => setQuery('')}
                  aria-label="مسح نص البحث"
                >
                  <IconClose />
                </button>
              ) : null}
            </div>

            <div className="sites-toolbar-end">
              <div className="filter-group sites-filter-group">
                <label htmlFor="sites-status-filter" className="filter-label">
                  الحالة
                </label>
                <select
                  id="sites-status-filter"
                  className="filter-select sites-filter-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | SiteRowStatus)}
                >
                  {STATUS_FILTER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <span className="status-pill status-sand sites-count-pill" aria-live="polite">
                {hasFilters
                  ? `${filtered.length} من ${rows.length}`
                  : formatSiteCount(rows.length)}
              </span>
            </div>
          </div>

          {loading ? (
            <div className="sites-state-box" role="status" aria-live="polite">
              <span className="guard-spinner" aria-hidden="true" />
              <p className="sites-state-title">جارٍ تحميل المواقع...</p>
            </div>
          ) : loadError ? (
            <div className="sites-state-box sites-state-error" role="alert">
              <p className="sites-state-title">تعذر تحميل المواقع</p>
              <p className="sites-state-desc">{loadError}</p>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void loadSites()}>
                إعادة المحاولة
              </button>
            </div>
          ) : rows.length === 0 ? (
            <div className="sites-empty">
              <span className="sites-empty-icon" aria-hidden="true">
                <IconGlobe />
              </span>
              <h3>لسه ما أضفت أي موقع</h3>
              <p>
                ابدأ بفحص أول موقع عشان تشوف درجة التحليل، حالة الملفات الأساسية، وقائمة المشاكل مع حلولها.
              </p>
              <Link to="/audit" className="btn btn-primary">
                <IconPlus />
                <span>فحص موقع جديد</span>
              </Link>
            </div>
          ) : filtered.length === 0 ? (
            <div className="sites-empty">
              <span className="sites-empty-icon" aria-hidden="true">
                <IconSearch />
              </span>
              <h3>ما لقينا مواقع مطابقة</h3>
              <p>
                جرّب تعديل كلمة البحث
                {query.trim() ? (
                  <>
                    {' '}
                    (<strong dir="auto">{query.trim()}</strong>)
                  </>
                ) : null}{' '}
                أو إزالة تصفية الحالة لعرض كل المواقع المسجّلة.
              </p>
              <button type="button" className="btn btn-ghost" onClick={resetFilters}>
                مسح البحث والتصفية
              </button>
            </div>
          ) : (
            <>
              {/* Desktop & tablet RTL table (>= 768px) */}
              <div className="sites-table-view">
                <div className="table-scroll">
                  <table className="data-table sites-table">
                    <caption className="sr-only">
                      جدول المواقع المفحوصة ودرجة التحليل وتاريخ آخر فحص وحالة كل موقع
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">الموقع</th>
                        <th scope="col">الدرجة</th>
                        <th scope="col">الحالة</th>
                        <th scope="col">آخر فحص</th>
                        <th scope="col">الملاحظات</th>
                        <th scope="col">إجراء</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((row) => {
                        const statusMeta = STATUS_META[row.status];
                        const isRunning = runningId === row.site.id;
                        const lastCheckedText = formatLastChecked(row.analysis?.fetchedAt ?? null);
                        return (
                          <tr key={row.site.id}>
                            <td className="sites-cell-site">
                              <div className="cell-stack">
                                <strong className="sites-site-name">{row.site.productName}</strong>
                                <span className="cell-sub cell-mono sites-domain" dir="ltr">
                                  {row.site.domain}
                                </span>
                              </div>
                            </td>
                            <td>
                              <ScoreChip score={row.analysis?.score ?? null} />
                            </td>
                            <td>
                              <span className={statusMeta.pillClass}>{statusMeta.label}</span>
                            </td>
                            <td className={row.analysis ? 'cell-mono sites-date' : 'sites-date-empty'}>
                              <span dir={row.analysis ? 'ltr' : undefined}>{lastCheckedText}</span>
                            </td>
                            <td className="sites-cell-issues">{summarizeIssues(row.analysis)}</td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm sites-action-btn"
                                onClick={() => void handleRunAudit(row.site)}
                                disabled={isRunning}
                              >
                                {isRunning ? (
                                  <>
                                    <span className="sites-btn-spinner" aria-hidden="true" />
                                    <span>جارٍ الفحص...</span>
                                  </>
                                ) : (
                                  <>
                                    <IconRefresh />
                                    <span>{row.analysis ? 'إعادة فحص' : 'فحص الآن'}</span>
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile card stack (< 768px — zero horizontal scroll at 390px) */}
              <ul className="sites-card-list" aria-label="المواقع المفحوصة">
                {filtered.map((row) => {
                  const statusMeta = STATUS_META[row.status];
                  const isRunning = runningId === row.site.id;
                  const lastCheckedText = formatLastChecked(row.analysis?.fetchedAt ?? null);
                  return (
                    <li key={row.site.id} className="site-card">
                      <div className="site-card-top">
                        <div className="site-card-identity">
                          <h3 className="site-card-name">{row.site.productName}</h3>
                          <span className="cell-mono site-card-domain" dir="ltr">
                            {row.site.domain}
                          </span>
                        </div>
                        <ScoreChip score={row.analysis?.score ?? null} />
                      </div>

                      <div className="site-card-badges">
                        <span className={statusMeta.pillClass}>{statusMeta.label}</span>
                        <span className="status-pill status-sand site-card-rank">
                          الترتيب: لسه ما اتقاسش
                        </span>
                      </div>

                      <dl className="site-card-meta">
                        <div>
                          <dt>آخر فحص</dt>
                          <dd dir={row.analysis ? 'ltr' : undefined}>{lastCheckedText}</dd>
                        </div>
                        <div>
                          <dt>الملاحظات</dt>
                          <dd>{summarizeIssues(row.analysis)}</dd>
                        </div>
                      </dl>

                      <button
                        type="button"
                        className="btn btn-ghost btn-block site-card-action"
                        onClick={() => void handleRunAudit(row.site)}
                        disabled={isRunning}
                      >
                        {isRunning ? (
                          <>
                            <span className="sites-btn-spinner" aria-hidden="true" />
                            <span>جارٍ الفحص...</span>
                          </>
                        ) : (
                          <>
                            <IconRefresh />
                            <span>{row.analysis ? 'إعادة فحص الموقع' : 'فحص الموقع الآن'}</span>
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      </div>
    </Shell>
  );
}
