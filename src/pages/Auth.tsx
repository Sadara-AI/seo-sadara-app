import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { auth, AuthError, TRIAL_CREDITS, useSession } from '../lib/provider';

export type AuthMode = 'login' | 'signup' | 'forgot';

type AuthProps = {
  mode: AuthMode;
};

type FieldKey = 'name' | 'email' | 'password';
type FieldErrors = Partial<Record<FieldKey, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const COPY: Record<
  AuthMode,
  {
    title: string;
    subtitle: string;
    submit: string;
    submitting: string;
  }
> = {
  login: {
    title: 'تسجيل الدخول',
    subtitle: 'ادخل لحسابك لتكمل متابعة التحليل والمسودات والموافقات.',
    submit: 'تسجيل الدخول',
    submitting: 'جارٍ تسجيل الدخول...',
  },
  signup: {
    title: 'إنشاء حساب جديد',
    subtitle: 'سجّل بالبريد الإلكتروني وكلمة المرور لبدء العمل على موقعك بخطوات واضحة.',
    submit: 'إنشاء الحساب',
    submitting: 'جارٍ إنشاء الحساب...',
  },
  forgot: {
    title: 'استعادة كلمة المرور',
    subtitle: 'أدخل بريدك الإلكتروني المسجّل وسنجهّز رابط إعادة تعيين كلمة المرور.',
    submit: 'إرسال رابط الاستعادة',
    submitting: 'جارٍ الإرسال...',
  },
};

function BrandMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="brand-mark"
    >
      <rect width="28" height="28" rx="8" fill="var(--clay)" />
      <path
        d="M8.5 18.5L13 14L16 16.5L20 10.5"
        stroke="var(--paper)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 10.5H20V14"
        stroke="var(--paper)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 21.5H19.5"
        stroke="var(--clay-soft)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 12C4.6 7.8 8 5.5 12 5.5C16 5.5 19.4 7.8 21.5 12C19.4 16.2 16 18.5 12 18.5C8 18.5 4.6 16.2 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3L21 21" />
      <path d="M10.6 6.1C11.1 5.9 11.5 5.8 12 5.8C16 5.8 19.4 8.1 21.5 12C20.7 13.6 19.6 15 18.2 16.1" />
      <path d="M6.4 7.8C4.8 8.9 3.5 10.3 2.5 12C4.6 16 8 18.2 12 18.2C13.6 18.2 15.1 17.8 16.4 17.2" />
      <path d="M9.9 9.9C9.3 10.5 9 11.2 9 12C9 13.7 10.3 15 12 15C12.8 15 13.5 14.7 14.1 14.1" />
    </svg>
  );
}

function ShieldCheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3L5 6V11.5C5 16 8 19.5 12 21C16 19.5 19 16 19 11.5V6L12 3Z" />
      <path d="M9 12.2L11 14.2L15.2 10" />
    </svg>
  );
}

function FileTextIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7A2 2 0 0 0 5 5V19A2 2 0 0 0 7 21H17A2 2 0 0 0 19 19V8Z" />
      <path d="M14 3V8H19" />
      <path d="M9 13H15" />
      <path d="M9 17H13" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20L16.2 16.2" />
    </svg>
  );
}

function AlertCircleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8V12.5" />
      <path d="M12 16H12.01" />
    </svg>
  );
}

function MailCheckIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 6H20V13" />
      <path d="M4 6V18H12.5" />
      <path d="M4 7L12 13L20 7" />
      <path d="M15.5 18L17.5 20L21 16" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12H19" />
      <path d="M13 6L19 12L13 18" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10.5V16" />
      <path d="M12 7.5H12.01" />
    </svg>
  );
}

function validateField(mode: AuthMode, key: FieldKey, value: string): string | undefined {
  if (key === 'name' && mode === 'signup') {
    const trimmed = value.trim();
    if (!trimmed) return 'الاسم الكامل مطلوب.';
    if (trimmed.length < 2) return 'اكتب اسمك الكامل (حرفان على الأقل).';
  }

  if (key === 'email') {
    const trimmed = value.trim();
    if (!trimmed) return 'البريد الإلكتروني مطلوب.';
    if (!EMAIL_PATTERN.test(trimmed)) return 'أدخل بريداً إلكترونياً بصيغة صحيحة مثل name@domain.com.';
  }

  if (key === 'password' && mode !== 'forgot') {
    if (!value) return 'كلمة المرور مطلوبة.';
    if (mode === 'signup' && value.length < 6) {
      return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.';
    }
  }

  return undefined;
}

function validateAll(
  mode: AuthMode,
  values: { name: string; email: string; password: string }
): FieldErrors {
  const next: FieldErrors = {};

  if (mode === 'signup') {
    const nameError = validateField(mode, 'name', values.name);
    if (nameError) next.name = nameError;
  }

  const emailError = validateField(mode, 'email', values.email);
  if (emailError) next.email = emailError;

  if (mode !== 'forgot') {
    const passwordError = validateField(mode, 'password', values.password);
    if (passwordError) next.password = passwordError;
  }

  return next;
}

export default function Auth({ mode }: AuthProps) {
  const navigate = useNavigate();
  const { user, loading: sessionLoading } = useSession();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sentToEmail, setSentToEmail] = useState<string | null>(null);

  useEffect(() => {
    setFieldErrors({});
    setTouched({});
    setSubmitError(null);
    setSubmitting(false);
    setSentToEmail(null);
    setShowPassword(false);
  }, [mode]);

  const copy = COPY[mode];

  function handleChange(key: FieldKey, value: string) {
    if (key === 'name') setName(value);
    if (key === 'email') setEmail(value);
    if (key === 'password') setPassword(value);

    setSubmitError(null);
    if (touched[key] || fieldErrors[key]) {
      const error = validateField(mode, key, value);
      setFieldErrors((prev) => {
        const next = { ...prev };
        if (error) {
          next[key] = error;
        } else {
          delete next[key];
        }
        return next;
      });
    }
  }

  function handleBlur(key: FieldKey, value: string) {
    setTouched((prev) => ({ ...prev, [key]: true }));
    const error = validateField(mode, key, value);
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (error) {
        next[key] = error;
      } else {
        delete next[key];
      }
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const errors = validateAll(mode, { name, email, password });
    setTouched({ name: true, email: true, password: true });
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      const firstKey = (['name', 'email', 'password'] as FieldKey[]).find((k) => errors[k]);
      if (firstKey) {
        document.getElementById(`auth-${firstKey}`)?.focus();
      }
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await auth.signIn({ email, password });
        navigate('/app');
        return;
      }

      if (mode === 'signup') {
        await auth.signUp({ name, email, password });
        setSentToEmail(email.trim().toLowerCase());
        return;
      }

      await auth.resetPassword(email);
      setSentToEmail(email.trim().toLowerCase());
    } catch (err) {
      if (err instanceof AuthError) {
        setSubmitError(err.message);
      } else {
        setSubmitError('حدث خطأ غير متوقع. حاول مرة أخرى.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    await auth.signOut();
  }

  const showActiveSessionNotice =
    !sessionLoading && Boolean(user) && mode === 'login' && !sentToEmail;

  return (
    <div className="auth-layout">
      <main className="auth-main">
        <div className="auth-topbar">
          <Link to="/" className="brand-link" aria-label="صدارة SEO - العودة للرئيسية">
            <BrandMark />
            <span className="brand-name">
              صدارة <span className="brand-name-latin">SEO</span>
            </span>
          </Link>

          <Link to="/" className="auth-back-link">
            <ArrowRightIcon />
            <span>الرئيسية</span>
          </Link>
        </div>

        <div className="auth-form-shell">
          {sentToEmail ? (
            <section className="auth-card auth-confirm-card" aria-live="polite">
              <div className="auth-confirm-icon">
                <MailCheckIcon />
              </div>

              {mode === 'signup' ? (
                <>
                  <h1 className="auth-title">تحقق من بريدك الإلكتروني</h1>
                  <p className="auth-subtitle">
                    أنشأنا حسابك وجهّزنا رصيدك التجريبي ({TRIAL_CREDITS} نقطة). أرسلنا خطوة التأكيد إلى:
                  </p>
                  <p className="auth-confirm-email" dir="ltr">
                    {sentToEmail}
                  </p>
                  <div className="auth-note-box">
                    <InfoIcon />
                    <p>
                      في النسخة الحالية (وضع المعاينة المحلي) لا تُرسل رسالة بريد فعلية؛ جلستك محفوظة على جهازك ويمكنك المتابعة مباشرة.
                    </p>
                  </div>
                  <div className="auth-confirm-actions">
                    <Link to="/app" className="btn btn-primary btn-block">
                      الدخول إلى لوحة التطبيق
                    </Link>
                    <Link to="/login" className="btn btn-ghost btn-block">
                      العودة لتسجيل الدخول
                    </Link>
                  </div>
                </>
              ) : (
                <>
                  <h1 className="auth-title">راجع بريدك الإلكتروني</h1>
                  <p className="auth-subtitle">
                    إذا كان البريد مسجّلاً لدينا، فستصل إليه رسالة برابط إعادة تعيين كلمة المرور:
                  </p>
                  <p className="auth-confirm-email" dir="ltr">
                    {sentToEmail}
                  </p>
                  <div className="auth-note-box">
                    <InfoIcon />
                    <p>
                      في وضع المعاينة المحلي لا يتم إرسال بريد إلكتروني فعلي. يمكنك العودة إلى صفحة تسجيل الدخول أو إنشاء حساب تجريبي جديد.
                    </p>
                  </div>
                  <div className="auth-confirm-actions">
                    <Link to="/login" className="btn btn-primary btn-block">
                      العودة لتسجيل الدخول
                    </Link>
                    <button
                      type="button"
                      className="btn btn-ghost btn-block"
                      onClick={() => setSentToEmail(null)}
                    >
                      استخدام بريد آخر
                    </button>
                  </div>
                </>
              )}
            </section>
          ) : (
            <section className="auth-card">
              <header className="auth-header">
                <h1 className="auth-title">{copy.title}</h1>
                <p className="auth-subtitle">{copy.subtitle}</p>
              </header>

              {showActiveSessionNotice && user ? (
                <div className="auth-session-banner" role="status">
                  <div className="auth-session-banner-text">
                    <strong>أنت مسجّل الدخول حالياً</strong>
                    <span>
                      {user.name} · <span dir="ltr">{user.email}</span>
                    </span>
                  </div>
                  <div className="auth-session-banner-actions">
                    <Link to="/app" className="btn btn-primary btn-sm">
                      فتح التطبيق
                    </Link>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleSignOut}
                    >
                      تسجيل الخروج
                    </button>
                  </div>
                </div>
              ) : null}

              {mode === 'signup' ? (
                <div className="auth-trial-line">
                  <InfoIcon />
                  <p>
                    يشمل الحساب الجديد <strong>{TRIAL_CREDITS} نقطة رصيد تجريبي</strong> بدون بطاقة بنكية، ويُؤكَّد عبر البريد الإلكتروني.
                  </p>
                </div>
              ) : null}

              {submitError ? (
                <div className="auth-alert auth-alert-error" role="alert">
                  <AlertCircleIcon />
                  <span>{submitError}</span>
                </div>
              ) : null}

              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                {mode === 'signup' ? (
                  <div className="auth-field">
                    <label htmlFor="auth-name" className="auth-label">
                      الاسم الكامل
                    </label>
                    <input
                      id="auth-name"
                      name="name"
                      type="text"
                      className={fieldErrors.name ? 'auth-input auth-input-invalid' : 'auth-input'}
                      value={name}
                      onChange={(e) => handleChange('name', e.target.value)}
                      onBlur={(e) => handleBlur('name', e.target.value)}
                      autoComplete="name"
                      placeholder="مثال: أحمد محمد"
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={fieldErrors.name ? 'auth-name-error' : undefined}
                      required
                    />
                    {fieldErrors.name ? (
                      <p id="auth-name-error" className="auth-field-error" role="alert">
                        {fieldErrors.name}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <div className="auth-field">
                  <label htmlFor="auth-email" className="auth-label">
                    البريد الإلكتروني
                  </label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    dir="ltr"
                    className={fieldErrors.email ? 'auth-input auth-input-invalid auth-input-ltr' : 'auth-input auth-input-ltr'}
                    value={email}
                    onChange={(e) => handleChange('email', e.target.value)}
                    onBlur={(e) => handleBlur('email', e.target.value)}
                    autoComplete="email"
                    inputMode="email"
                    placeholder="name@company.com"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                    required
                  />
                  {fieldErrors.email ? (
                    <p id="auth-email-error" className="auth-field-error" role="alert">
                      {fieldErrors.email}
                    </p>
                  ) : null}
                </div>

                {mode !== 'forgot' ? (
                  <div className="auth-field">
                    <div className="auth-label-row">
                      <label htmlFor="auth-password" className="auth-label">
                        كلمة المرور
                      </label>
                      {mode === 'login' ? (
                        <Link to="/forgot" className="auth-inline-link">
                          نسيت كلمة المرور؟
                        </Link>
                      ) : null}
                    </div>

                    <div className="auth-password-wrap">
                      <input
                        id="auth-password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        className={
                          fieldErrors.password
                            ? 'auth-input auth-input-invalid auth-input-ltr auth-input-password'
                            : 'auth-input auth-input-ltr auth-input-password'
                        }
                        value={password}
                        onChange={(e) => handleChange('password', e.target.value)}
                        onBlur={(e) => handleBlur('password', e.target.value)}
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        placeholder={mode === 'signup' ? '6 أحرف على الأقل' : '••••••••'}
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={
                          fieldErrors.password
                            ? 'auth-password-error'
                            : mode === 'signup'
                              ? 'auth-password-hint'
                              : undefined
                        }
                        required
                      />
                      <button
                        type="button"
                        className="auth-password-toggle"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        aria-pressed={showPassword}
                      >
                        {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                      </button>
                    </div>

                    {fieldErrors.password ? (
                      <p id="auth-password-error" className="auth-field-error" role="alert">
                        {fieldErrors.password}
                      </p>
                    ) : mode === 'signup' ? (
                      <p id="auth-password-hint" className="auth-field-hint">
                        6 أحرف على الأقل.
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <button
                  type="submit"
                  className="btn btn-primary btn-block auth-submit"
                  disabled={submitting}
                >
                  {submitting ? copy.submitting : copy.submit}
                </button>
              </form>

              <footer className="auth-card-footer">
                {mode === 'login' ? (
                  <p>
                    ما عندك حساب؟{' '}
                    <Link to="/signup" className="auth-switch-link">
                      أنشئ حساباً جديداً
                    </Link>
                  </p>
                ) : null}

                {mode === 'signup' ? (
                  <p>
                    لديك حساب بالفعل؟{' '}
                    <Link to="/login" className="auth-switch-link">
                      سجّل الدخول
                    </Link>
                  </p>
                ) : null}

                {mode === 'forgot' ? (
                  <p>
                    تذكّرت كلمة المرور؟{' '}
                    <Link to="/login" className="auth-switch-link">
                      العودة لتسجيل الدخول
                    </Link>
                  </p>
                ) : null}
              </footer>
            </section>
          )}
        </div>
      </main>

      <aside className="auth-aside" aria-label="ملخص صدارة SEO">
        <div className="auth-aside-inner">
          <p className="auth-aside-kicker">صدارة SEO</p>
          <h2 className="auth-aside-title">
            شغل SEO واضح بخطوات مرئية، لا صندوق أسود ولا أرقام مختلقة
          </h2>
          <p className="auth-aside-desc">
            أضف موقعك، راجع التحليل وخطة الصفحات ذات نية الشراء، واعتمد كل مسودة عربية بنفسك قبل التصدير بصيغة Markdown أو RTL HTML.
          </p>

          <ul className="auth-aside-points">
            <li>
              <span className="auth-aside-icon">
                <SearchIcon />
              </span>
              <div>
                <strong>فحص خفيف وشفاف</strong>
                <span>الصفحة الرئيسية، robots.txt، sitemap.xml، وllms.txt فقط.</span>
              </div>
            </li>
            <li>
              <span className="auth-aside-icon">
                <FileTextIcon />
              </span>
              <div>
                <strong>مسودات بدون ادعاءات مختلقة</strong>
                <span>علامات [أكّد هنا ...] مكان أي رقم أو مقارنة تحتاج مراجعتك.</span>
              </div>
            </li>
            <li>
              <span className="auth-aside-icon">
                <ShieldCheckIcon />
              </span>
              <div>
                <strong>قرار النشر بيدك دائماً</strong>
                <span>كل مسودة تبقى قيد الانتظار حتى توافق عليها أو ترفضها.</span>
              </div>
            </li>
          </ul>

          <div className="auth-aside-honesty">
            <span className="honesty-badge">لسه ما اتقاسش</span>
            <p>
              ترتيب جوجل والظهور في إجابات الذكاء الاصطناعي يبقيا بدون أرقام حتى ربط مصدر قياس حقيقي.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
