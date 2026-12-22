import { useMemo, useState } from 'react';
import {
  analyzeDraftReadiness,
  exportHtml,
  exportMarkdown,
  renderMarkdownToSafeHtml,
} from '../lib/plan-engine';
import { downloadTextFile } from '../lib/geo-generators';
import type { Draft, Site } from '../lib/provider';
import ScoreRing from './ScoreRing';

export const DRAFT_STATUS_META: Record<Draft['status'], { label: string; pill: string }> = {
  pending: { label: 'بانتظار الموافقة', pill: 'status-pill status-clay' },
  approved: { label: 'معتمدة', pill: 'status-pill status-success' },
  rejected: { label: 'مرفوضة', pill: 'status-pill status-error' },
  exported: { label: 'اتصدّرت', pill: 'status-pill status-sand' },
};

export type DraftEditorCardProps = {
  draft: Draft;
  site: Site;
  defaultOpen?: boolean;
  busy?: boolean;
  onSave: (draftId: string, patch: { title: string; h1: string; bodyMd: string }) => Promise<void>;
  onDecide: (draft: Draft, decision: 'approved' | 'rejected') => Promise<void>;
  onDelete: (draft: Draft) => Promise<void>;
  onNotify?: (message: string) => void;
};

export default function DraftEditorCard({
  draft,
  site,
  defaultOpen = false,
  busy = false,
  onSave,
  onDecide,
  onDelete,
  onNotify,
}: DraftEditorCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [mode, setMode] = useState<'preview' | 'edit' | 'checks'>('preview');
  const [title, setTitle] = useState(draft.title);
  const [h1, setH1] = useState(draft.h1);
  const [bodyMd, setBodyMd] = useState(draft.bodyMd);
  const [saving, setSaving] = useState(false);

  const liveDraft = useMemo(
    () => ({ ...draft, title, h1, bodyMd }),
    [draft, title, h1, bodyMd],
  );
  const readiness = useMemo(() => analyzeDraftReadiness(liveDraft), [liveDraft]);
  const safeHtml = useMemo(() => renderMarkdownToSafeHtml(bodyMd), [bodyMd]);
  const dirty = title !== draft.title || h1 !== draft.h1 || bodyMd !== draft.bodyMd;
  const meta = DRAFT_STATUS_META[draft.status];

  async function handleSave() {
    setSaving(true);
    try {
      await onSave(draft.id, { title: title.trim() || draft.title, h1: h1.trim() || draft.h1, bodyMd });
    } finally {
      setSaving(false);
    }
  }

  function handleExportMd() {
    downloadTextFile(`${draft.slug || 'sadara-draft'}.md`, exportMarkdown(liveDraft, site), 'text/markdown;charset=utf-8');
    onNotify?.('اتصدّر ملف Markdown مع الـ frontmatter.');
  }

  function handleExportHtml() {
    downloadTextFile(`${draft.slug || 'sadara-draft'}.html`, exportHtml(liveDraft, site), 'text/html;charset=utf-8');
    onNotify?.('اتصدّر ملف HTML عربي RTL مع بيانات JSON-LD.');
  }

  async function handleCopyJsonLd() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(draft.jsonld ?? {}, null, 2));
      onNotify?.('اتنسخ كود JSON-LD للحافظة.');
    } catch {
      onNotify?.('تعذر النسخ التلقائي — افتح تصدير HTML للحصول عليه.');
    }
  }

  return (
    <article className="s10-draft-card">
      <div className="s10-draft-head">
        <div className="s10-draft-title-col">
          <div className="gx-row-tags">
            <span className={meta.pill}>{meta.label}</span>
            <span className="status-pill status-sand">{site.productName || site.domain}</span>
            <span
              className={
                readiness.unfilledCount === 0
                  ? 'status-pill status-success'
                  : 'status-pill status-warning'
              }
            >
              {readiness.unfilledCount === 0
                ? 'بدون علامات معلّقة'
                : `${readiness.unfilledCount} علامة [أكّد هنا]`}
            </span>
            <span className="gx-muted" dir="ltr">
              /{draft.slug}
            </span>
          </div>
          <h3>{draft.title}</h3>
          <p className="gx-muted">
            {readiness.wordCount} كلمة فعلية · {readiness.headingCount} عنوان H2 · {readiness.faqCount} أسئلة شائعة
          </p>
        </div>

        <div className="s10-draft-side">
          <ScoreRing score={readiness.score} size={58} label="جاهزية" strokeWidth={5} />
          <div className="gx-actions">
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen((v) => !v)}>
              {open ? 'إغلاق' : 'فتح والمراجعة'}
            </button>
            {draft.status === 'pending' ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={busy || saving}
                  onClick={() => void onDecide(draft, 'approved')}
                >
                  اعتماد
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={busy || saving}
                  onClick={() => void onDecide(draft, 'rejected')}
                >
                  رفض
                </button>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {open ? (
        <div className="s10-draft-body">
          <div className="s10-tabs" role="tablist" aria-label="عرض المسودة">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'preview'}
              className={mode === 'preview' ? 's10-tab s10-tab-active' : 's10-tab'}
              onClick={() => setMode('preview')}
            >
              معاينة RTL
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'edit'}
              className={mode === 'edit' ? 's10-tab s10-tab-active' : 's10-tab'}
              onClick={() => setMode('edit')}
            >
              تحرير النص
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'checks'}
              className={mode === 'checks' ? 's10-tab s10-tab-active' : 's10-tab'}
              onClick={() => setMode('checks')}
            >
              فحص الجاهزية ({readiness.score}%)
            </button>
          </div>

          {mode === 'preview' ? (
            <div className="s10-md-preview" dir="rtl">
              <h1>{h1}</h1>
              <div dangerouslySetInnerHTML={{ __html: safeHtml }} />
              {draft.faq.length > 0 ? (
                <section className="s10-md-faq">
                  <h2>الأسئلة الشائعة</h2>
                  {draft.faq.map((item, idx) => (
                    <div key={`${draft.id}-faq-${idx}`} className="s10-md-faq-item">
                      <strong>{item.q}</strong>
                      <p>{item.a}</p>
                    </div>
                  ))}
                </section>
              ) : null}
            </div>
          ) : null}

          {mode === 'edit' ? (
            <div className="s10-editor-form">
              <div className="gx-form-grid">
                <label className="gx-field">
                  <span>عنوان SEO (يفضّل 20–68 حرفاً)</span>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} />
                  <small className="gx-muted">{title.trim().length} حرف</small>
                </label>
                <label className="gx-field">
                  <span>العنوان الرئيسي (H1)</span>
                  <input value={h1} onChange={(e) => setH1(e.target.value)} />
                </label>
              </div>
              <label className="gx-field">
                <span>محتوى المسودة (Markdown)</span>
                <textarea
                  rows={14}
                  value={bodyMd}
                  onChange={(e) => setBodyMd(e.target.value)}
                  className="s10-textarea"
                  dir="rtl"
                />
              </label>
              <div className="gx-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!dirty || saving || busy}
                  onClick={() => void handleSave()}
                >
                  {saving ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
                </button>
                {dirty ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setTitle(draft.title);
                      setH1(draft.h1);
                      setBodyMd(draft.bodyMd);
                    }}
                  >
                    تراجع عن التعديلات
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {mode === 'checks' ? (
            <ul className="s10-check-list">
              {readiness.checks.map((check) => (
                <li
                  key={check.id}
                  className={check.passed ? 's10-check-item s10-check-pass' : 's10-check-item s10-check-warn'}
                >
                  <div>
                    <strong>{check.label}</strong>
                    <p>{check.detail}</p>
                  </div>
                  <span className={check.passed ? 'status-pill status-success' : 'status-pill status-warning'}>
                    {check.passed ? 'مكتمل' : 'يحتاج مراجعة'}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="s10-draft-footer">
            <div className="gx-actions">
              {draft.status === 'approved' || draft.status === 'exported' ? (
                <>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleExportMd}>
                    تصدير Markdown
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={handleExportHtml}>
                    تصدير HTML + JSON-LD
                  </button>
                </>
              ) : (
                <span className="gx-muted">التصدير يُفتح بعد اعتماد المسودة.</span>
              )}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void handleCopyJsonLd()}>
                نسخ JSON-LD
              </button>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm s10-btn-danger"
              disabled={busy || saving}
              onClick={() => void onDelete(draft)}
            >
              حذف المسودة
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
