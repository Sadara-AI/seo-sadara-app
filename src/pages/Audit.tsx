import { useEffect, useRef, useState, type FormEvent } from 'react';
import Shell from '../components/Shell';

type IssueLevel = 'critical' | 'warning' | 'info';

type AnalysisIssue = {
  level: IssueLevel;
  text: string;
  fix: string;
};

type AnalysisChecks = {
  https: boolean;
  title: string;
  title_len: number;
  meta_description: string;
  meta_description_len: number;
  h1: string[];
  h1_count: number;
  h2_count: number;
  canonical: string;
  lang: string;
  og_title: string;
  og_description: string;
  word_count: number;
  internal_links: number;
  external_links: number;
  internal_link_samples: string[];
  images: number;
  images_no_alt: number;
  schema_types: string[];
  robots_txt: boolean;
  sitemap: boolean;
  sitemap_url: string;
  sitemap_urls: number;
  llms_txt: boolean;
};

type AnalysisResult = {
  url: string;
  final_url: string;
  http_status: number | null;
  fetched_at: string;
  error: string;
  score: number;
  checks: AnalysisChecks | Record<string, never>;
  issues: AnalysisIssue[];
};

type CheckStatus = 'pass' | 'warn' | 'fail' | 'info';

type CheckCardItem = {
  id: string;
  label: string;
  status: CheckStatus;
  statusText: string;
  value: string;
  detail?: string;
  ltr?: boolean;
};

const LEVEL_ORDER: IssueLevel[] = ['critical', 'warning', 'info'];

const LEVEL_META: Record<
  IssueLevel,
  {
    title: string;
    subtitle: string;
    pillClass: string;
    pillLabel: string;
    groupClass: string;
  }
> = {
  critical: {
    title: 'مشاكل حرجة',
    subtitle: 'عناصر أساسية ناقصة أو معطلة تؤثر مباشرة على الزحف والأرشفة.',
    pillClass: 'status-pill status-error',
    pillLabel: 'حرج',
    groupClass: 'audit-issue-group audit-issue-group-critical',
  },
  warning: {
    title: 'تحذيرات',
    subtitle: 'تحسينات مهمة ترفع وضوح الصفحة وتجعلها جاهزة للمنافسة.',
    pillClass: 'status-pill status-warning',
    pillLabel: 'تحذير',
    groupClass: 'audit-issue-group audit-issue-group-warning',
  },
  info: {
    title: 'ملاحظات اختيارية',
    subtitle: 'نقاط تكميلية لتحسين الجودة وإتاحة المحتوى للبحث والأنظمة الذكية.',
    pillClass: 'status-pill status-sand',
    pillLabel: 'معلومة',
    groupClass: 'audit-issue-group audit-issue-group-info',
  },
};

const STATUS_PILL_CLASS: Record<CheckStatus, string> = {
  pass: 'status-pill status-success',
  warn: 'status-pill status-warning',
  fail: 'status-pill status-error',
  info: 'status-pill status-sand',
};

function hasFullChecks(
  checks: AnalysisResult['checks']
): checks is AnalysisChecks {
  return Boolean(checks && typeof checks === 'object' && 'https' in checks);
}

function getScoreTone(score: number): {
  tone: 'success' | 'warning' | 'error';
  label: string;
  summary: string;
} {
  if (score >= 80) {
    return {
      tone: 'success',
      label: 'أساس قوي',
      summary: 'أغلب العناصر الأساسية سليمة. راجع الملاحظات البسيطة لإكمال التحسين.',
    };
  }
  if (score >= 50) {
    return {
      tone: 'warning',
      label: 'يحتاج تحسين',
      summary: 'الموقع شغال لكنه يفتقد عدة إشارات SEO مهمة تستحق المعالجة قريباً.',
    };
  }
  return {
    tone: 'error',
    label: 'يحتاج تدخل سريع',
    summary: 'توجد مشاكل أساسية تؤثر على وضوح الصفحة لمحركات البحث والمستخدمين.',
  };
}

function formatFetchedAt(iso: string): string {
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

function buildCheckItems(checks: AnalysisChecks): CheckCardItem[] {
  const titleLen = checks.title_len;
  const titleStatus: CheckStatus = !checks.title
    ? 'fail'
    : titleLen < 15 || titleLen > 65
      ? 'warn'
      : 'pass';

  const descLen = checks.meta_description_len;
  const descStatus: CheckStatus = !checks.meta_description
    ? 'fail'
    : descLen < 70 || descLen > 170
      ? 'warn'
      : 'pass';

  const h1Status: CheckStatus =
    checks.h1_count === 0 ? 'fail' : checks.h1_count > 1 ? 'warn' : 'pass';

  const imagesStatus: CheckStatus =
    checks.images === 0 ? 'info' : checks.images_no_alt > 0 ? 'warn' : 'pass';

  const schemaStatus: CheckStatus =
    checks.schema_types.length > 0 ? 'pass' : 'warn';

  const wordsStatus: CheckStatus = checks.word_count >= 300 ? 'pass' : 'warn';
  const linksStatus: CheckStatus = checks.internal_links >= 5 ? 'pass' : 'warn';

  return [
    {
      id: 'https',
      label: 'بروتوكول HTTPS',
      status: checks.https ? 'pass' : 'fail',
      statusText: checks.https ? 'مفعّل' : 'غير مفعّل',
      value: checks.https ? 'اتصال مشفّر' : 'HTTP غير آمن',
      detail: checks.https
        ? 'الرابط النهائي يبدأ بـ https://'
        : 'ينصح بتفعيل SSL وتحويل كل الزيارات إلى HTTPS.',
    },
    {
      id: 'title',
      label: 'عنوان الصفحة (Title)',
      status: titleStatus,
      statusText:
        titleStatus === 'pass'
          ? 'مناسب'
          : titleStatus === 'warn'
            ? 'يحتاج ضبط'
            : 'مفقود',
      value: checks.title ? `${titleLen} حرف` : 'غير موجود',
      detail: checks.title || 'لا يوجد وسم title في الصفحة الرئيسية.',
    },
    {
      id: 'meta-desc',
      label: 'الوصف التعريفي (Meta)',
      status: descStatus,
      statusText:
        descStatus === 'pass'
          ? 'مناسب'
          : descStatus === 'warn'
            ? 'يحتاج ضبط'
            : 'مفقود',
      value: checks.meta_description ? `${descLen} حرف` : 'غير موجود',
      detail:
        checks.meta_description || 'المثالي بين 140 و160 حرفاً لوصف قيمة الصفحة.',
    },
    {
      id: 'h1',
      label: 'العنوان الرئيسي (H1)',
      status: h1Status,
      statusText:
        h1Status === 'pass'
          ? 'سليم'
          : h1Status === 'warn'
            ? 'متكرر'
            : 'مفقود',
      value: `${checks.h1_count} عنصر H1 · ${checks.h2_count} H2`,
      detail: checks.h1[0] || 'لم يتم العثور على وسم H1 في الصفحة الرئيسية.',
    },
    {
      id: 'canonical',
      label: 'الرابط الأساسي (Canonical)',
      status: checks.canonical ? 'pass' : 'warn',
      statusText: checks.canonical ? 'موجود' : 'مفقود',
      value: checks.canonical || 'غير محدد',
      detail: checks.canonical
        ? 'يساعد في منع تكرار الفهرسة لنفس الصفحة.'
        : 'أضف وسم canonical يشير إلى الرابط الرسمي للصفحة.',
      ltr: Boolean(checks.canonical),
    },
    {
      id: 'og',
      label: 'وسوم Open Graph',
      status: checks.og_title ? 'pass' : 'warn',
      statusText: checks.og_title ? 'موجودة' : 'ناقصة',
      value: checks.og_title || 'og:title غير موجود',
      detail:
        checks.og_description ||
        (checks.og_title
          ? 'og:title مفعّل؛ تأكد من وجود og:description وog:image.'
          : 'أضف og:title وog:description لتحسين ظهور الرابط عند المشاركة.'),
    },
    {
      id: 'schema',
      label: 'البيانات المنظمة (Schema)',
      status: schemaStatus,
      statusText: checks.schema_types.length > 0 ? 'موجودة' : 'مفقودة',
      value:
        checks.schema_types.length > 0
          ? checks.schema_types.join('، ')
          : 'لا يوجد JSON-LD',
      detail:
        checks.schema_types.length > 0
          ? `تم اكتشاف ${checks.schema_types.length} نوع بيانات منظمة.`
          : 'يفضّل إضافة Organization أو SoftwareApplication كـ JSON-LD.',
      ltr: checks.schema_types.length > 0,
    },
    {
      id: 'robots',
      label: 'ملف robots.txt',
      status: checks.robots_txt ? 'pass' : 'warn',
      statusText: checks.robots_txt ? 'متاح' : 'غير موجود',
      value: checks.robots_txt ? 'HTTP 200' : 'غير متاح',
      detail: checks.robots_txt
        ? 'تم الوصول إلى الملف بنجاح.'
        : 'أنشئ ملف robots.txt وأضف داخله رابط خريطة الموقع.',
      ltr: checks.robots_txt,
    },
    {
      id: 'sitemap',
      label: 'خريطة الموقع (sitemap.xml)',
      status: checks.sitemap ? 'pass' : 'fail',
      statusText: checks.sitemap ? 'شغال' : 'غير موجود',
      value: checks.sitemap ? `${checks.sitemap_urls} رابط` : 'غير متاح',
      detail: checks.sitemap_url || '/sitemap.xml',
      ltr: true,
    },
    {
      id: 'llms',
      label: 'ملف llms.txt',
      status: checks.llms_txt ? 'pass' : 'info',
      statusText: checks.llms_txt ? 'موجود' : 'اختياري',
      value: checks.llms_txt ? 'متاح' : 'غير موجود',
      detail: checks.llms_txt
        ? 'ملخص نصي جاهز لوكلاء الذكاء الاصطناعي.'
        : 'ملف اختياري لتلخيص موقعك، وليس عامل ترتيب أساسياً.',
    },
    {
      id: 'words',
      label: 'حجم المحتوى المرئي',
      status: wordsStatus,
      statusText: wordsStatus === 'pass' ? 'جيد' : 'قليل',
      value: `${checks.word_count} كلمة`,
      detail:
        wordsStatus === 'pass'
          ? 'حجم النص المرئي مناسب لتعريف المنتج والخدمة.'
          : 'أقل من 300 كلمة. أضف شرحاً أوضح للمنتج والأسئلة الشائعة.',
    },
    {
      id: 'links',
      label: 'الروابط الداخلية والخارجية',
      status: linksStatus,
      statusText: linksStatus === 'pass' ? 'جيد' : 'قليل',
      value: `${checks.internal_links} داخلي · ${checks.external_links} خارجي`,
      detail:
        linksStatus === 'pass'
          ? 'بنية الربط الداخلي في الصفحة الرئيسية مقبولة.'
          : 'عدد الروابط الداخلية أقل من 5. اربط الرئيسية بالصفحات المهمة.',
    },
    {
      id: 'images',
      label: 'الصور والنص البديل (alt)',
      status: imagesStatus,
      statusText:
        imagesStatus === 'pass'
          ? 'مكتمل'
          : imagesStatus === 'warn'
            ? 'ينقصه alt'
            : 'لا توجد صور',
      value:
        checks.images > 0
          ? `${checks.images} صورة (${checks.images_no_alt} بدون alt)`
          : '0 صورة',
      detail:
        checks.images === 0
          ? 'لم تُرصد وسوم img داخل الصفحة الرئيسية.'
          : checks.images_no_alt > 0
            ? 'أضف وصفاً واضحاً في سمة alt للصور المهمة.'
            : 'كل الصور المهمة تحتوي على نص بديل.',
    },
    {
      id: 'lang',
      label: 'لغة الصفحة (html lang)',
      status: checks.lang ? 'pass' : 'info',
      statusText: checks.lang ? 'محددة' : 'غير محددة',
      value: checks.lang || 'غير موجودة',
      detail: checks.lang
        ? 'يساعد محركات البحث وقارئات الشاشة على فهم اللغة.'
        : 'أضف lang="ar" أو لغة الموقع على وسم html.',
      ltr: Boolean(checks.lang),
    },
  ];
}

function IconSearch() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20L16.3 16.3" />
    </svg>
  );
}

function IconAlertCircle() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8V12.5" />
      <path d="M12 16H12.01" />
    </svg>
  );
}

function IconAlertTriangle() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 4L21 19H3L12 4Z" />
      <path d="M12 10V13.5" />
      <path d="M12 16.5H12.01" />
    </svg>
  );
}

function IconInfo() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11V16" />
      <path d="M12 8H12.01" />
    </svg>
  );
}

function IconCheckCircle() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.2L10.8 14.5L15.8 9.5" />
    </svg>
  );
}

function IconExternalLink() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 5H19V10" />
      <path d="M19 5L10 14" />
      <path d="M19 14V19H5V5H10" />
    </svg>
  );
}

function IssueLevelIcon({ level }: { level: IssueLevel }) {
  if (level === 'critical') return <IconAlertCircle />;
  if (level === 'warning') return <IconAlertTriangle />;
  return <IconInfo />;
}

function ScoreRing({ score }: { score: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const size = 148;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const { tone, label } = getScoreTone(clamped);

  return (
    <div
      className={`audit-score-ring audit-score-ring-${tone}`}
      role="img"
      aria-label={`درجة صحة الموقع ${clamped} من 100 — ${label}`}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="audit-score-svg"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="audit-score-track"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="audit-score-progress"
        />
      </svg>
      <div className="audit-score-center">
        <span className="audit-score-number">{clamped}</span>
        <span className="audit-score-denom">من 100</span>
      </div>
    </div>
  );
}

function normalizeCandidateUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export default function Audit() {
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function runAudit(targetRaw: string) {
    const candidate = normalizeCandidateUrl(targetRaw);
    if (!candidate) {
      setError('اكتب رابط الموقع الأول، مثال: https://example.com');
      return;
    }

    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setError('الرابط لازم يبدأ بـ http:// أو https://');
        return;
      }
    } catch {
      setError('الرابط مش صالح. تأكد من كتابة اسم الدومين بشكل صحيح.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: candidate }),
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setResult(null);
        setError(
          response.status === 404
            ? 'خدمة التحليل /api/analyze غير متاحة في هذه البيئة حالياً.'
            : `تعذّر قراءة نتيجة الفحص (HTTP ${response.status}).`
        );
        return;
      }

      const data = (await response.json()) as Partial<AnalysisResult> & {
        error?: string;
      };

      if (!response.ok) {
        setResult(null);
        setError(data.error || `تعذّر إكمال الفحص (HTTP ${response.status}).`);
        return;
      }

      if (
        typeof data.score !== 'number' ||
        !Array.isArray(data.issues) ||
        typeof data.url !== 'string'
      ) {
        setResult(null);
        setError(data.error || 'استجابة خدمة التحليل غير مكتملة.');
        return;
      }

      setResult({
        url: data.url,
        final_url: data.final_url || data.url,
        http_status: typeof data.http_status === 'number' ? data.http_status : null,
        fetched_at: data.fetched_at || new Date().toISOString(),
        error: data.error || '',
        score: data.score,
        checks: data.checks || {},
        issues: data.issues,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setResult(null);
      setError('حصل خطأ في الاتصال بخدمة التحليل. تأكد من الاتصال وحاول تاني.');
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
        abortRef.current = null;
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runAudit(urlInput);
  }

  const checksAvailable = result ? hasFullChecks(result.checks) : false;
  const checkItems =
    result && hasFullChecks(result.checks) ? buildCheckItems(result.checks) : [];

  const groupedIssues: Record<IssueLevel, AnalysisIssue[]> = {
    critical: [],
    warning: [],
    info: [],
  };

  if (result) {
    for (const issue of result.issues) {
      if (issue.level in groupedIssues) {
        groupedIssues[issue.level].push(issue);
      }
    }
  }

  const scoreTone = result ? getScoreTone(result.score) : null;
  const hasOnlyRemoteError = Boolean(result && !checksAvailable && result.error);

  return (
    <Shell variant="app" title="فحص الموقع">
      <div className="audit-page">
        <section className="audit-hero panel-card" aria-labelledby="audit-heading">
          <div className="audit-hero-head">
            <div>
              <h1 id="audit-heading" className="audit-title">
                فحص SEO السريع للموقع
              </h1>
              <p className="audit-subtitle">
                نفحص الصفحة الرئيسية وملفات <span dir="ltr">robots.txt</span> و
                <span dir="ltr">sitemap.xml</span> و<span dir="ltr">llms.txt</span> فقط، ثم نعرض درجة الصحة والفحوصات والمشاكل مع الحل المقترح.
              </p>
            </div>
            <span className="status-pill status-sand">فحص خفيف وآمن</span>
          </div>

          <form className="audit-form" onSubmit={handleSubmit} noValidate>
            <div className="audit-field">
              <label htmlFor="audit-url-input" className="audit-label">
                رابط الموقع
              </label>
              <div className="audit-input-row">
                <input
                  id="audit-url-input"
                  name="url"
                  type="url"
                  dir="ltr"
                  inputMode="url"
                  autoComplete="url"
                  placeholder="https://example.com"
                  className="audit-input"
                  value={urlInput}
                  onChange={(event) => {
                    setUrlInput(event.target.value);
                    if (error) setError('');
                  }}
                  disabled={loading}
                  aria-invalid={Boolean(error)}
                  aria-describedby="audit-url-hint"
                />
                <button
                  type="submit"
                  className="btn btn-primary audit-submit-btn"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="audit-btn-spinner" aria-hidden="true" />
                      <span>جارٍ الفحص...</span>
                    </>
                  ) : (
                    <>
                      <IconSearch />
                      <span>ابدأ الفحص</span>
                    </>
                  )}
                </button>
              </div>
              <p id="audit-url-hint" className="audit-hint">
                أدخل رابطاً عاماً متاحاً بدون تسجيل دخول. ترتيب جوجل والظهور في إجابات AI: لسه ما اتقاسش.
              </p>
            </div>
          </form>
        </section>

        {error ? (
          <section className="audit-alert audit-alert-error" role="alert">
            <span className="audit-alert-icon">
              <IconAlertCircle />
            </span>
            <div className="audit-alert-body">
              <h2>تعذّر إتمام الفحص</h2>
              <p>{error}</p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void runAudit(urlInput)}
              disabled={loading || !urlInput.trim()}
            >
              إعادة المحاولة
            </button>
          </section>
        ) : null}

        {loading ? (
          <section
            className="panel-card audit-loading"
            role="status"
            aria-live="polite"
          >
            <span className="guard-spinner" aria-hidden="true" />
            <div className="audit-loading-copy">
              <h2>جارٍ تحليل الموقع الآن...</h2>
              <p>
                نقرأ الصفحة الرئيسية ونتحقق من <span dir="ltr">robots.txt</span> و
                <span dir="ltr">sitemap.xml</span> و<span dir="ltr">llms.txt</span> (المهلة القصوى 10 ثوانٍ).
              </p>
            </div>
          </section>
        ) : null}

        {!loading && result && hasOnlyRemoteError ? (
          <section className="audit-alert audit-alert-error" role="alert">
            <span className="audit-alert-icon">
              <IconAlertCircle />
            </span>
            <div className="audit-alert-body">
              <h2>لم نتمكن من قراءة محتوى الموقع</h2>
              <p>{result.error}</p>
              {result.issues[0]?.fix ? (
                <p className="audit-alert-fix">
                  <strong>الاقتراح:</strong> {result.issues[0].fix}
                </p>
              ) : null}
              <p className="audit-alert-meta">
                الرابط المطلوب: <span dir="ltr">{result.final_url || result.url}</span>
                {result.http_status !== null ? ` · HTTP ${result.http_status}` : ''}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => void runAudit(urlInput || result.url)}
            >
              إعادة الفحص
            </button>
          </section>
        ) : null}

        {!loading && result && checksAvailable && scoreTone ? (
          <div className="audit-results" aria-live="polite">
            {result.error ? (
              <div className="audit-alert audit-alert-warning" role="status">
                <span className="audit-alert-icon">
                  <IconAlertTriangle />
                </span>
                <div className="audit-alert-body">
                  <h2>ملاحظة أثناء جلب الصفحة</h2>
                  <p>{result.error}</p>
                </div>
              </div>
            ) : null}

            {/* Summary & Score Ring */}
            <section
              className="panel-card audit-summary"
              aria-labelledby="audit-summary-heading"
            >
              <ScoreRing score={result.score} />

              <div className="audit-summary-content">
                <div className="audit-summary-top">
                  <h2 id="audit-summary-heading" className="audit-summary-title">
                    نتيجة الفحص: {scoreTone.label}
                  </h2>
                  <span
                    className={`status-pill status-${scoreTone.tone}`}
                  >
                    {result.score}/100
                  </span>
                </div>

                <p className="audit-summary-desc">{scoreTone.summary}</p>

                <dl className="audit-meta-grid">
                  <div className="audit-meta-item">
                    <dt>الرابط المفحوص</dt>
                    <dd>
                      <a
                        href={result.final_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="audit-url-link"
                        dir="ltr"
                      >
                        <span>{result.final_url}</span>
                        <IconExternalLink />
                      </a>
                    </dd>
                  </div>
                  <div className="audit-meta-item">
                    <dt>حالة HTTP</dt>
                    <dd dir="ltr">
                      {result.http_status !== null ? result.http_status : '—'}
                    </dd>
                  </div>
                  <div className="audit-meta-item">
                    <dt>وقت الفحص</dt>
                    <dd dir="ltr">{formatFetchedAt(result.fetched_at)}</dd>
                  </div>
                  <div className="audit-meta-item">
                    <dt>الترتيب والظهور الذكي</dt>
                    <dd>
                      <span className="status-pill status-warning">لسه ما اتقاسش</span>
                    </dd>
                  </div>
                </dl>

                <div className="audit-issue-counters">
                  <span className="status-pill status-error">
                    حرجة: {groupedIssues.critical.length}
                  </span>
                  <span className="status-pill status-warning">
                    تحذيرات: {groupedIssues.warning.length}
                  </span>
                  <span className="status-pill status-sand">
                    ملاحظات: {groupedIssues.info.length}
                  </span>
                </div>
              </div>
            </section>

            {/* Checks Grid */}
            <section
              className="audit-section"
              aria-labelledby="audit-checks-heading"
            >
              <div className="audit-section-head">
                <h2 id="audit-checks-heading">نتائج الفحوصات</h2>
                <span className="audit-section-count">
                  {checkItems.length} فحص أساسي
                </span>
              </div>

              <div className="audit-checks-grid">
                {checkItems.map((item) => (
                  <article
                    key={item.id}
                    className={`audit-check-card audit-check-${item.status}`}
                  >
                    <div className="audit-check-top">
                      <h3>{item.label}</h3>
                      <span className={STATUS_PILL_CLASS[item.status]}>
                        {item.statusText}
                      </span>
                    </div>
                    <p
                      className="audit-check-value"
                      dir={item.ltr ? 'ltr' : undefined}
                    >
                      {item.value}
                    </p>
                    {item.detail ? (
                      <p className="audit-check-detail">{item.detail}</p>
                    ) : null}
                  </article>
                ))}
              </div>

              {hasFullChecks(result.checks) &&
              result.checks.internal_link_samples.length > 0 ? (
                <details className="audit-samples panel-card">
                  <summary className="audit-samples-summary">
                    عرض عينات الروابط الداخلية المكتشفة (
                    {result.checks.internal_link_samples.length})
                  </summary>
                  <ul className="audit-samples-list" dir="ltr">
                    {result.checks.internal_link_samples.map((link) => (
                      <li key={link}>
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {link}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </section>

            {/* Issues Grouped by Level */}
            <section
              className="audit-section"
              aria-labelledby="audit-issues-heading"
            >
              <div className="audit-section-head">
                <h2 id="audit-issues-heading">المشاكل والحلول المقترحة</h2>
                <span className="audit-section-count">
                  {result.issues.length} بند
                </span>
              </div>

              {result.issues.length === 0 ? (
                <div className="panel-card audit-empty-issues">
                  <span className="audit-empty-icon">
                    <IconCheckCircle />
                  </span>
                  <div>
                    <h3>ممتاز، ما ظهرتش مشاكل في الفحص الأساسي</h3>
                    <p>
                      جميع العناصر المفحوصة بدت سليمة. يمكنك متابعة بناء خطة الصفحات أو مراجعة الترتيب الفعلي عند ربط مصدر بيانات.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="audit-issue-groups">
                  {LEVEL_ORDER.map((level) => {
                    const list = groupedIssues[level];
                    if (list.length === 0) return null;
                    const meta = LEVEL_META[level];
                    return (
                      <section
                        key={level}
                        className={meta.groupClass}
                        aria-labelledby={`audit-group-${level}`}
                      >
                        <header className="audit-issue-group-head">
                          <div className="audit-issue-group-title">
                            <span className="audit-issue-group-icon">
                              <IssueLevelIcon level={level} />
                            </span>
                            <div>
                              <h3 id={`audit-group-${level}`}>{meta.title}</h3>
                              <p>{meta.subtitle}</p>
                            </div>
                          </div>
                          <span className={meta.pillClass}>{list.length}</span>
                        </header>

                        <ul className="audit-issue-list">
                          {list.map((issue, idx) => (
                            <li
                              key={`${level}-${idx}-${issue.text}`}
                              className="audit-issue-item"
                            >
                              <div className="audit-issue-item-head">
                                <span className="audit-issue-text">
                                  {issue.text}
                                </span>
                                <span className={meta.pillClass}>
                                  {meta.pillLabel}
                                </span>
                              </div>
                              <p className="audit-issue-fix">
                                <strong>الحل:</strong> {issue.fix}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : null}

        {!loading && !error && !result ? (
          <section className="panel-card audit-idle" aria-label="ماذا يفحص صدارة SEO؟">
            <div className="audit-idle-grid">
              <div className="audit-idle-item">
                <h3>فحص تقني ومحتوى</h3>
                <p>
                  HTTPS، العنوان، الوصف التعريفي، H1/H2، Canonical، Open Graph، اللغة، الصور والروابط الداخلية.
                </p>
              </div>
              <div className="audit-idle-item">
                <h3>ملفات الفهرسة</h3>
                <p>
                  يتحقق من وجود <span dir="ltr">robots.txt</span> و
                  <span dir="ltr">sitemap.xml</span> وعدد الروابط داخله، وملف{' '}
                  <span dir="ltr">llms.txt</span> الاختياري.
                </p>
              </div>
              <div className="audit-idle-item">
                <h3>شفافية كاملة</h3>
                <p>
                  كل نتيجة مبنية على ما يرجعه موقعك فعلاً. لا نختلق أرقام زيارات أو ترتيب في جوجل.
                </p>
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </Shell>
  );
}
