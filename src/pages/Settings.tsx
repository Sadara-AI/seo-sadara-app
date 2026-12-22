import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import Shell from '../components/Shell';
import { downloadTextFile } from '../lib/geo-generators';
import { auth, data, providerMode, useSession, type Profile } from '../lib/provider';

export default function Settings() {
  const { user } = useSession();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');

  useEffect(() => {
    let active = true;
    data.profile
      .get()
      .then((p) => {
        if (!active) return;
        setProfile(p);
        setName(p.name);
      })
      .catch(() => {
        if (active && user) setName(user.name);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  async function handleSaveName(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      setError('اكتب اسماً صحيحاً قبل الحفظ.');
      return;
    }
    setBusy('save');
    setError('');
    setNotice('');
    try {
      const updated = await data.profile.update({ name: name.trim() });
      setProfile(updated);
      setName(updated.name);
      setNotice('اتحفظ اسمك بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ التعديلات.');
    } finally {
      setBusy('');
    }
  }

  async function handleResetPassword() {
    const email = profile?.email ?? user?.email;
    if (!email) return;
    setBusy('password');
    setError('');
    setNotice('');
    try {
      await auth.resetPassword(email);
      setNotice(
        providerMode === 'mock'
          ? 'تمت محاكاة طلب إعادة تعيين كلمة المرور محلياً (وضع المعاينة).'
          : 'أرسلنا رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال رابط إعادة التعيين.');
    } finally {
      setBusy('');
    }
  }

  async function handleExportBackup() {
    setBusy('export');
    setError('');
    setNotice('');
    try {
      const [sites, drafts] = await Promise.all([data.sites.list(), data.drafts.list()]);
      const payload = {
        exportedAt: new Date().toISOString(),
        mode: providerMode,
        profile,
        sites,
        drafts,
      };
      downloadTextFile(
        `sadara-seo-backup-${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(payload, null, 2),
        'application/json;charset=utf-8',
      );
      setNotice('تم تنزيل نسخة احتياطية JSON من مواقعك ومسوداتك.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تصدير النسخة الاحتياطية.');
    } finally {
      setBusy('');
    }
  }

  async function handleSignOut() {
    await auth.signOut();
    navigate('/login', { replace: true });
  }

  const email = profile?.email ?? user?.email ?? '';

  return (
    <Shell variant="app" title="الإعدادات">
      <div className="s10-page">
        <header className="gx-head">
          <div>
            <h1>الإعدادات</h1>
            <p>إدارة بيانات حسابك، الأمان، تصدير نسخة احتياطية من عملك، وإدارة الجلسة.</p>
          </div>
          <span className="status-pill status-sand">
            {providerMode === 'mock' ? 'وضع المعاينة المحلي' : 'متصل بـ Supabase'}
          </span>
        </header>

        {error ? <p className="gx-alert gx-alert-error" role="alert">{error}</p> : null}
        {notice ? <p className="gx-alert gx-alert-success" role="status">{notice}</p> : null}

        {loading ? (
          <section className="panel-card s10-loading-box" role="status">
            <span className="guard-spinner" aria-hidden="true" />
            <p>جارٍ تحميل الإعدادات...</p>
          </section>
        ) : (
          <div className="s10-overview-grid">
            <section className="panel-card">
              <h2>البيانات الأساسية</h2>
              <form className="s10-stack" onSubmit={(e) => void handleSaveName(e)}>
                <label className="gx-field">
                  <span>الاسم المعروض</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} required />
                </label>
                <label className="gx-field">
                  <span>البريد الإلكتروني</span>
                  <input value={email} disabled dir="ltr" />
                </label>
                <label className="gx-field">
                  <span>اللغة والاتجاه</span>
                  <input value="العربية (RTL)" disabled />
                </label>
                <button type="submit" className="btn btn-primary" disabled={busy === 'save'}>
                  {busy === 'save' ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
                </button>
              </form>
            </section>

            <div className="s10-stack">
              <section className="panel-card">
                <h2>كلمة المرور والأمان</h2>
                <p className="gx-muted">
                  أرسل رابط إعادة تعيين كلمة المرور إلى بريدك المسجل ({email}).
                </p>
                <div className="gx-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={busy === 'password'}
                    onClick={() => void handleResetPassword()}
                  >
                    {busy === 'password' ? 'جارٍ الإرسال...' : 'إرسال رابط تغيير كلمة المرور'}
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => void handleSignOut()}>
                    تسجيل الخروج
                  </button>
                </div>
              </section>

              <section className="panel-card">
                <h2>نسخة احتياطية من بياناتك</h2>
                <p className="gx-muted">
                  حمّل ملف JSON يحتوي على مواقعك ومسوداتك الحالية للاحتفاظ بنسخة محلية في أي وقت.
                </p>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={busy === 'export'}
                  onClick={() => void handleExportBackup()}
                >
                  {busy === 'export' ? 'جارٍ التجهيز...' : 'تنزيل نسخة احتياطية JSON'}
                </button>
              </section>

              <section className="panel-card s10-danger-card">
                <h2>حذف الحساب</h2>
                <p className="gx-muted">
                  لأسباب أمان، الحذف النهائي للحساب يتم عبر مراجعة الخادم أو التواصل المباشر بعد ربط قاعدة البيانات.
                  اكتب <strong dir="ltr">DELETE</strong> لتأكيد الطلب.
                </p>
                <label className="gx-field">
                  <span>تأكيد</span>
                  <input
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder="DELETE"
                    dir="ltr"
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-ghost s10-btn-danger"
                  disabled={deleteConfirm.trim() !== 'DELETE'}
                  onClick={() => {
                    setNotice('تم تسجيل نية حذف الحساب — تواصل مع إدارة النظام لتنفيذ الحذف النهائي بأمان.');
                    setDeleteConfirm('');
                  }}
                >
                  طلب حذف الحساب
                </button>
              </section>
            </div>
          </div>
        )}
      </div>
    </Shell>
  );
}
