import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../components/Shell';
import DraftEditorCard from '../components/DraftWorkspace';
import { data, type Draft, type Site } from '../lib/provider';

type DraftsHubProps = {
  mode: 'drafts' | 'approvals';
};

export default function DraftsHub({ mode }: DraftsHubProps) {
  const [sites, setSites] = useState<Site[]>([]);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | Draft['status']>(
    mode === 'approvals' ? 'pending' : 'all',
  );
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setStatusFilter(mode === 'approvals' ? 'pending' : 'all');
  }, [mode]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [siteList, draftList] = await Promise.all([data.sites.list(), data.drafts.list()]);
      setSites(siteList);
      setDrafts(draftList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل المسودات.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const siteMap = useMemo(() => {
    const map = new Map<string, Site>();
    sites.forEach((s) => map.set(s.id, s));
    return map;
  }, [sites]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return drafts.filter((draft) => {
      if (statusFilter !== 'all' && draft.status !== statusFilter) return false;
      if (!q) return true;
      const site = siteMap.get(draft.siteId);
      return (
        draft.title.toLowerCase().includes(q) ||
        draft.h1.toLowerCase().includes(q) ||
        draft.slug.toLowerCase().includes(q) ||
        (site?.productName ?? '').toLowerCase().includes(q) ||
        (site?.domain ?? '').toLowerCase().includes(q)
      );
    });
  }, [drafts, statusFilter, query, siteMap]);

  const counts = useMemo(() => {
    return {
      all: drafts.length,
      pending: drafts.filter((d) => d.status === 'pending').length,
      approved: drafts.filter((d) => d.status === 'approved').length,
      rejected: drafts.filter((d) => d.status === 'rejected').length,
    };
  }, [drafts]);

  async function handleSave(draftId: string, patch: { title: string; h1: string; bodyMd: string }) {
    setBusy(true);
    try {
      const updated = await data.drafts.update(draftId, patch);
      setDrafts((prev) => prev.map((d) => (d.id === draftId ? updated : d)));
      setNotice('اتحفظت التعديلات.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ التعديلات.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDecide(draft: Draft, decision: 'approved' | 'rejected') {
    setBusy(true);
    try {
      const updated = await data.drafts.decide(draft.id, decision);
      setDrafts((prev) => prev.map((d) => (d.id === draft.id ? updated : d)));
      if (decision === 'approved' && draft.planPageId) {
        await data.plans.updatePage(draft.planPageId, { status: 'approved' }).catch(() => null);
      }
      setNotice(decision === 'approved' ? 'اتعتمدت المسودة وبقت جاهزة للتصدير.' : 'اترفضت المسودة.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ قرارك.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(draft: Draft) {
    setBusy(true);
    try {
      await data.drafts.remove(draft.id);
      setDrafts((prev) => prev.filter((d) => d.id !== draft.id));
      setNotice('اتحذفت المسودة.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حذف المسودة.');
    } finally {
      setBusy(false);
    }
  }

  const pageTitle = mode === 'approvals' ? 'الموافقات' : 'المسودات';

  return (
    <Shell variant="app" title={pageTitle}>
      <div className="s10-page">
        <header className="gx-head">
          <div>
            <h1>{pageTitle}</h1>
            <p>
              {mode === 'approvals'
                ? 'راجع المسودات المعلّقة، اتأكد إن علامات [أكّد هنا ...] اتملّت، واعتمد قبل أي تصدير أو نشر.'
                : 'كل مسوداتك العربية عبر كل المواقع مع محرر Markdown وفحص جاهزية وتصدير HTML/JSON-LD.'}
            </p>
          </div>
          <Link to="/app/plans" className="btn btn-primary">
            ولّد مسودة جديدة
          </Link>
        </header>

        {error ? <p className="gx-alert gx-alert-error" role="alert">{error}</p> : null}
        {notice ? <p className="gx-alert gx-alert-success" role="status">{notice}</p> : null}

        <section className="panel-card s10-toolbar-card">
          <div className="s10-filter-pills">
            <button
              type="button"
              className={statusFilter === 'all' ? 's10-chip s10-chip-active' : 's10-chip'}
              onClick={() => setStatusFilter('all')}
            >
              الكل ({counts.all})
            </button>
            <button
              type="button"
              className={statusFilter === 'pending' ? 's10-chip s10-chip-active' : 's10-chip'}
              onClick={() => setStatusFilter('pending')}
            >
              بانتظار الموافقة ({counts.pending})
            </button>
            <button
              type="button"
              className={statusFilter === 'approved' ? 's10-chip s10-chip-active' : 's10-chip'}
              onClick={() => setStatusFilter('approved')}
            >
              معتمدة ({counts.approved})
            </button>
            <button
              type="button"
              className={statusFilter === 'rejected' ? 's10-chip s10-chip-active' : 's10-chip'}
              onClick={() => setStatusFilter('rejected')}
            >
              مرفوضة ({counts.rejected})
            </button>
          </div>
          <input
            type="search"
            className="s10-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالعنوان أو الرابط أو اسم الموقع..."
            aria-label="بحث في المسودات"
          />
        </section>

        {loading ? (
          <section className="panel-card s10-loading-box" role="status">
            <span className="guard-spinner" aria-hidden="true" />
            <p>جارٍ تحميل المسودات...</p>
          </section>
        ) : filtered.length === 0 ? (
          <section className="panel-card gx-empty">
            <h2>{drafts.length === 0 ? 'لسه مفيش مسودات' : 'مفيش مسودات مطابقة للبحث'}</h2>
            <p>
              {drafts.length === 0
                ? 'روح لصفحة «الخطط والمسودات» أو أي موقع، ولّد خطة، واضغط «اعمل مسودة».'
                : 'جرّب تغيير الفلتر أو مسح كلمة البحث.'}
            </p>
            <Link to="/app/plans" className="btn btn-primary">
              افتح الخطط والمسودات
            </Link>
          </section>
        ) : (
          <div className="s10-stack">
            {filtered.map((draft, i) => {
              const fallbackSite: Site = {
                id: draft.siteId,
                url: 'https://example.com',
                domain: 'site.local',
                productName: 'موقع',
                description: '',
                competitors: [],
                audience: '',
                createdAt: draft.createdAt,
              };
              return (
                <DraftEditorCard
                  key={draft.id}
                  draft={draft}
                  site={siteMap.get(draft.siteId) ?? fallbackSite}
                  defaultOpen={i === 0}
                  busy={busy}
                  onSave={handleSave}
                  onDecide={handleDecide}
                  onDelete={handleDelete}
                  onNotify={setNotice}
                />
              );
            })}
          </div>
        )}
      </div>
    </Shell>
  );
}
