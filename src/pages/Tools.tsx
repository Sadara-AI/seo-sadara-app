import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '../components/Shell';
import {
  downloadTextFile,
  extractUnfilledPlaceholders,
  generateFaqSchemaJsonLd,
  generateLlmsTxt,
  generateMetaTags,
  generateRobotsTxt,
  generateSitemapXml,
  validateLlmsTxt,
} from '../lib/seo-engine';
import type { DraftFaqItem } from '../lib/types';

type ToolId = 'llms' | 'llms-check' | 'sitemap' | 'faq' | 'meta' | 'robots' | 'checker';

const TOOL_TABS: Array<{ id: ToolId; label: string; desc: string }> = [
  { id: 'llms', label: 'مولّد llms.txt', desc: 'ملف جاهز لتعريف موقعك لمحركات الإجابة بالذكاء الاصطناعي' },
  { id: 'llms-check', label: 'فاحص llms.txt', desc: 'فحص 9 معايير بدرجة 0–100 مستوحى من أدوات GEO مفتوحة المصدر' },
  { id: 'sitemap', label: 'مولّد sitemap.xml', desc: 'خريطة موقع XML جاهزة للرفع وإرسالها لمحركات البحث' },
  { id: 'faq', label: 'مولّد FAQ Schema', desc: 'كود JSON-LD للأسئلة الشائعة جاهز للصق' },
  { id: 'meta', label: 'معاينة جوجل و Meta', desc: 'شوف شكل صفحتك في نتائج البحث العربية مع عداد حروف' },
  { id: 'robots', label: 'مولّد robots.txt', desc: 'تحكم واضح في زواحف البحث والذكاء الاصطناعي' },
  { id: 'checker', label: 'فاحص المسودة', desc: 'اكتشف علامات [أكّد هنا ...] وعدد الكلمات قبل النشر' },
];

export default function Tools() {
  const [active, setActive] = useState<ToolId>('llms');
  const [notice, setNotice] = useState('');

  // llms.txt state
  const [llmsName, setLlmsName] = useState('متجر نور للعطور');
  const [llmsUrl, setLlmsUrl] = useState('https://example.com');
  const [llmsDesc, setLlmsDesc] = useState('متجر عربي يقدم عطور شرقية مختارة مع شحن سريع داخل الخليج.');
  const [llmsAudience, setLlmsAudience] = useState('متسوقو العطور الفاخرة والهدايا');
  const [llmsEmail, setLlmsEmail] = useState('');
  const [llmsPages, setLlmsPages] = useState('/, الصفحة الرئيسية, تعريف المنتج\n/pricing, الأسعار, الخطط المتاحة');

  // FAQ state
  const [faqItems, setFaqItems] = useState<DraftFaqItem[]>([
    { q: 'كيف يعمل المنتج؟', a: 'يعمل في خطوات واضحة تبدأ بتحليل موقعك ثم بناء خطة صفحات ومسودات عربية.' },
    { q: 'هل يُنشر المحتوى تلقائياً؟', a: 'لا، كل مسودة تبقى معلّقة حتى توافق عليها بنفسك.' },
  ]);

  // Meta preview state
  const [metaTitle, setMetaTitle] = useState('صدارة SEO | خطة صفحات ومسودات عربية لموقعك');
  const [metaDesc, setMetaDesc] = useState(
    'حلل موقعك واكتشف مشاكل السيو الأساسية، وولّد خطة صفحات بنية شراء ومسودات عربية جاهزة للمراجعة والتصدير.',
  );
  const [metaUrl, setMetaUrl] = useState('https://seo-sadara.pages.dev');
  const [metaSite, setMetaSite] = useState('صدارة SEO');

  // Robots state
  const [robotsUrl, setRobotsUrl] = useState('https://example.com');
  const [robotsDisallow, setRobotsDisallow] = useState('/admin\n/app\n/api/');
  const [allowGptBot, setAllowGptBot] = useState(true);
  const [allowClaudeBot, setAllowClaudeBot] = useState(true);
  const [allowPerplexityBot, setAllowPerplexityBot] = useState(true);
  const [allowGoogleExtended, setAllowGoogleExtended] = useState(true);

  // Checker state
  const [draftText, setDraftText] = useState(
    '## الخلاصة السريعة\n[أكّد هنا جملة واحدة مباشرة تجيب عن سؤال الصفحة]\n\n## المزايا الأساسية\n- ميزة عملية أولى.\n- ميزة عملية ثانية مع دليل [أكّد هنا رابط أو مثال].',
  );

  const llmsOutput = useMemo(() => {
    const parsedPages = llmsPages
      .split('\n')
      .map((line) => line.split(',').map((s) => s.trim()))
      .filter((parts) => parts[0])
      .map(([url, title, note]) => ({
        url: url || '/',
        title: title || url || '/',
        note: note || '',
      }));
    return generateLlmsTxt({
      productName: llmsName,
      url: llmsUrl,
      description: llmsDesc,
      audience: llmsAudience,
      keyPages: parsedPages,
      contactEmail: llmsEmail,
    });
  }, [llmsName, llmsUrl, llmsDesc, llmsAudience, llmsPages, llmsEmail]);

  // llms.txt validator & sitemap state
  const [llmsToValidate, setLlmsToValidate] = useState(
    '# صدارة SEO\n\n> أداة عربية لتحليل المواقع وبناء خطط صفحات بنية شراء ومسودات بموافقة المستخدم.\n\n## الصفحات الأساسية\n- [الرئيسية](https://seo-sadara.pages.dev/)\n- [الأسعار](https://seo-sadara.pages.dev/pricing)\n\n## سياسة الدقة\n- اعتمد على البيانات المنشورة في الصفحات الرسمية فقط.\n',
  );
  const [sitemapSiteUrl, setSitemapSiteUrl] = useState('https://seo-sadara.pages.dev');
  const [sitemapPaths, setSitemapPaths] = useState('/, 1.0\n/audit, 0.9\n/tools, 0.9\n/pricing, 0.8');

  const llmsValidation = useMemo(() => validateLlmsTxt(llmsToValidate), [llmsToValidate]);

  const sitemapOutput = useMemo(() => {
    const parsed = sitemapPaths
      .split('\n')
      .map((line) => line.split(',').map((s) => s.trim()))
      .filter((parts) => parts[0])
      .map(([path, priority]) => ({ path, priority: priority || '0.7' }));
    return generateSitemapXml(sitemapSiteUrl, parsed);
  }, [sitemapSiteUrl, sitemapPaths]);

  const faqOutput = useMemo(() => generateFaqSchemaJsonLd(faqItems), [faqItems]);

  const metaOutput = useMemo(
    () =>
      generateMetaTags({
        title: metaTitle,
        description: metaDesc,
        url: metaUrl,
        siteName: metaSite,
      }),
    [metaTitle, metaDesc, metaUrl, metaSite],
  );

  const robotsOutput = useMemo(
    () =>
      generateRobotsTxt({
        siteUrl: robotsUrl,
        disallowPaths: robotsDisallow.split('\n'),
        allowGptBot,
        allowClaudeBot,
        allowPerplexityBot,
        allowGoogleExtended,
        allowApplebotExtended: true,
      }),
    [robotsUrl, robotsDisallow, allowGptBot, allowClaudeBot, allowPerplexityBot, allowGoogleExtended],
  );

  const checkerStats = useMemo(() => {
    const placeholders = extractUnfilledPlaceholders(draftText);
    const words = draftText
      .replace(/\[أكّد هنا[^\]]*\]/g, ' ')
      .replace(/[#|`*_>-]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    const headings = (draftText.match(/^##\s+/gm) ?? []).length;
    return { placeholders, words, headings };
  }, [draftText]);

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`اتنسخ ${label} للحافظة.`);
    } catch {
      setNotice('تعذر النسخ التلقائي — حدّد النص وانسخه يدوياً.');
    }
  }

  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="wrap landing-header-inner">
          <Link to="/" className="brand-link" aria-label="صدارة SEO - الصفحة الرئيسية">
            <BrandMark />
            <span className="brand-name">
              صدارة <span className="brand-name-latin">SEO</span>
            </span>
          </Link>
          <nav className="s10-public-nav" aria-label="التنقل الرئيسي">
            <Link to="/audit" className="btn btn-ghost btn-sm">فحص مجاني</Link>
            <Link to="/pricing" className="btn btn-ghost btn-sm">الخطط</Link>
            <Link to="/app" className="btn btn-primary btn-sm">لوحة التطبيق</Link>
          </nav>
        </div>
      </header>

      <main className="wrap s10-tools-main">
        <section className="s10-tools-hero">
          <span className="status-pill status-clay">أدوات مجانية بدون تسجيل</span>
          <h1>مجموعة أدوات SEO و GEO السريعة</h1>
          <p>
            كل أداة تشتغل مباشرة داخل المتصفح لتجهيز ملفات موقعك التقنية ومراجعة مسوداتك العربية في ثوانٍ — من غير أرقام وهمية ولا وعود ترتيب.
          </p>
        </section>

        <nav className="s10-tabbar" role="tablist" aria-label="اختر الأداة">
          {TOOL_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active === tab.id}
              className={active === tab.id ? 's10-tab s10-tab-active' : 's10-tab'}
              onClick={() => {
                setActive(tab.id);
                setNotice('');
              }}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {notice ? <p className="gx-alert gx-alert-success" role="status">{notice}</p> : null}

        {active === 'llms' ? (
          <section className="panel-card s10-overview-grid">
            <div className="s10-stack">
              <h2>بيانات الموقع</h2>
              <label className="gx-field">
                <span>اسم المنتج / الموقع</span>
                <input value={llmsName} onChange={(e) => setLlmsName(e.target.value)} />
              </label>
              <label className="gx-field">
                <span>رابط الموقع</span>
                <input value={llmsUrl} onChange={(e) => setLlmsUrl(e.target.value)} dir="ltr" />
              </label>
              <label className="gx-field">
                <span>وصف مختصر في جملة</span>
                <textarea className="s10-textarea" rows={2} value={llmsDesc} onChange={(e) => setLlmsDesc(e.target.value)} />
              </label>
              <label className="gx-field">
                <span>الجمهور المستهدف</span>
                <input value={llmsAudience} onChange={(e) => setLlmsAudience(e.target.value)} />
              </label>
              <label className="gx-field">
                <span>الصفحات الأساسية (سطر لكل صفحة: المسار، العنوان، وصف)</span>
                <textarea className="s10-textarea" rows={4} value={llmsPages} onChange={(e) => setLlmsPages(e.target.value)} dir="rtl" />
              </label>
              <label className="gx-field">
                <span>بريد التواصل (اختياري)</span>
                <input value={llmsEmail} onChange={(e) => setLlmsEmail(e.target.value)} dir="ltr" placeholder="hello@example.com" />
              </label>
            </div>
            <div className="s10-stack">
              <div className="panel-card-head">
                <h2>الناتج الجاهز: llms.txt</h2>
                <div className="gx-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copy(llmsOutput, 'llms.txt')}>نسخ</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadTextFile('llms.txt', llmsOutput)}>تحميل</button>
                </div>
              </div>
              <pre className="s10-code-box" dir="ltr">{llmsOutput}</pre>
            </div>
          </section>
        ) : null}

        {active === 'llms-check' ? (
          <section className="panel-card s10-overview-grid">
            <div className="s10-stack">
              <h2>الصق محتوى ملف llms.txt</h2>
              <p className="gx-muted">
                ملف <strong>llms.txt</strong> مقترح اختياري منخفض التكلفة لتسهيل قراءة الموقع من وكلاء الذكاء الاصطناعي، وليس عامل ترتيب مضموناً في جوجل.
              </p>
              <textarea
                className="s10-textarea"
                rows={12}
                value={llmsToValidate}
                onChange={(e) => setLlmsToValidate(e.target.value)}
                dir="ltr"
              />
            </div>
            <div className="s10-stack">
              <div className="panel-card-head">
                <h2>نتيجة الفحص (9 معايير)</h2>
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
              </div>
              <ul className="s10-check-list">
                {llmsValidation.checks.map((check) => (
                  <li key={check.id} className="s10-check-item">
                    <div>
                      <strong>{check.label}</strong>
                      <p>{check.detail}</p>
                    </div>
                    <span className={check.passed ? 'status-pill status-success' : 'status-pill status-warning'}>
                      {check.passed ? 'سليم' : 'ناقص'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        {active === 'sitemap' ? (
          <section className="panel-card s10-overview-grid">
            <div className="s10-stack">
              <h2>بيانات خريطة الموقع</h2>
              <label className="gx-field">
                <span>رابط الموقع الأساسي</span>
                <input value={sitemapSiteUrl} onChange={(e) => setSitemapSiteUrl(e.target.value)} dir="ltr" />
              </label>
              <label className="gx-field">
                <span>المسارات (مسار، أولوية في كل سطر)</span>
                <textarea
                  className="s10-textarea"
                  rows={8}
                  value={sitemapPaths}
                  onChange={(e) => setSitemapPaths(e.target.value)}
                  dir="ltr"
                />
              </label>
            </div>
            <div className="s10-stack">
              <div className="panel-card-head">
                <h2>الناتج: sitemap.xml</h2>
                <div className="gx-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copy(sitemapOutput, 'sitemap.xml')}>
                    نسخ
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => downloadTextFile('sitemap.xml', sitemapOutput, 'application/xml;charset=utf-8')}
                  >
                    تحميل
                  </button>
                </div>
              </div>
              <pre className="s10-code-box" dir="ltr">{sitemapOutput}</pre>
            </div>
          </section>
        ) : null}

        {active === 'faq' ? (
          <section className="panel-card s10-overview-grid">
            <div className="s10-stack">
              <div className="panel-card-head">
                <h2>الأسئلة والأجوبة</h2>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setFaqItems((prev) => [...prev, { q: '', a: '' }])}
                >
                  + سؤال جديد
                </button>
              </div>
              {faqItems.map((item, idx) => (
                <div key={`faq-${idx}`} className="s10-faq-editor-row">
                  <label className="gx-field">
                    <span>السؤال {idx + 1}</span>
                    <input
                      value={item.q}
                      onChange={(e) =>
                        setFaqItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, q: e.target.value } : it)),
                        )
                      }
                    />
                  </label>
                  <label className="gx-field">
                    <span>الإجابة</span>
                    <textarea
                      className="s10-textarea"
                      rows={2}
                      value={item.a}
                      onChange={(e) =>
                        setFaqItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, a: e.target.value } : it)),
                        )
                      }
                    />
                  </label>
                  {faqItems.length > 1 ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm s10-btn-danger"
                      onClick={() => setFaqItems((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      حذف
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="s10-stack">
              <div className="panel-card-head">
                <h2>كود FAQPage JSON-LD</h2>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => void copy(faqOutput, 'FAQ JSON-LD')}>
                  نسخ الكود
                </button>
              </div>
              <pre className="s10-code-box" dir="ltr">{faqOutput}</pre>
            </div>
          </section>
        ) : null}

        {active === 'meta' ? (
          <section className="panel-card s10-overview-grid">
            <div className="s10-stack">
              <h2>بيانات الميتا</h2>
              <label className="gx-field">
                <span>عنوان الصفحة ({metaTitle.length}/60)</span>
                <input value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} />
              </label>
              <label className="gx-field">
                <span>الوصف ({metaDesc.length}/160)</span>
                <textarea className="s10-textarea" rows={3} value={metaDesc} onChange={(e) => setMetaDesc(e.target.value)} />
              </label>
              <label className="gx-field">
                <span>الرابط الأساسي (Canonical)</span>
                <input value={metaUrl} onChange={(e) => setMetaUrl(e.target.value)} dir="ltr" />
              </label>
              <label className="gx-field">
                <span>اسم الموقع</span>
                <input value={metaSite} onChange={(e) => setMetaSite(e.target.value)} />
              </label>
            </div>
            <div className="s10-stack">
              <h2>معاينة نتيجة البحث (RTL)</h2>
              <div className="s10-serp-preview" dir="rtl">
                <div className="s10-serp-site">{metaSite || 'موقعك'} · <span dir="ltr">{metaUrl}</span></div>
                <div className="s10-serp-title">{metaTitle || 'عنوان الصفحة'}</div>
                <div className="s10-serp-desc">{metaDesc || 'وصف الصفحة يظهر هنا...'}</div>
              </div>
              <div className="panel-card-head">
                <h2>وسوم HTML الجاهزة</h2>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => void copy(metaOutput, 'وسوم Meta')}>
                  نسخ
                </button>
              </div>
              <pre className="s10-code-box" dir="ltr">{metaOutput}</pre>
            </div>
          </section>
        ) : null}

        {active === 'robots' ? (
          <section className="panel-card s10-overview-grid">
            <div className="s10-stack">
              <h2>إعدادات robots.txt</h2>
              <label className="gx-field">
                <span>رابط الموقع</span>
                <input value={robotsUrl} onChange={(e) => setRobotsUrl(e.target.value)} dir="ltr" />
              </label>
              <label className="gx-field">
                <span>المسارات المستبعدة (مسار في كل سطر)</span>
                <textarea className="s10-textarea" rows={4} value={robotsDisallow} onChange={(e) => setRobotsDisallow(e.target.value)} dir="ltr" />
              </label>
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
            </div>
            <div className="s10-stack">
              <div className="panel-card-head">
                <h2>الناتج: robots.txt</h2>
                <div className="gx-actions">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => void copy(robotsOutput, 'robots.txt')}>نسخ</button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => downloadTextFile('robots.txt', robotsOutput)}>تحميل</button>
                </div>
              </div>
              <pre className="s10-code-box" dir="ltr">{robotsOutput}</pre>
            </div>
          </section>
        ) : null}

        {active === 'checker' ? (
          <section className="panel-card s10-overview-grid">
            <div className="s10-stack">
              <h2>الصق مسودتك هنا</h2>
              <textarea
                className="s10-textarea"
                rows={12}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                dir="rtl"
              />
            </div>
            <div className="s10-stack">
              <h2>تقرير الفحص السريع</h2>
              <div className="s10-metrics-grid">
                <article className="s10-metric-card">
                  <span className="kpi-label">الكلمات الفعلية</span>
                  <strong>{checkerStats.words}</strong>
                </article>
                <article className="s10-metric-card">
                  <span className="kpi-label">عناوين H2</span>
                  <strong>{checkerStats.headings}</strong>
                </article>
                <article className="s10-metric-card">
                  <span className="kpi-label">علامات معلّقة</span>
                  <strong>{checkerStats.placeholders.length}</strong>
                </article>
              </div>
              {checkerStats.placeholders.length > 0 ? (
                <div className="s10-warn-box">
                  <strong>علامات محتاجة تأكيد قبل النشر:</strong>
                  <ul className="s10-bullet-list">
                    {checkerStats.placeholders.map((m, i) => (
                      <li key={`${m}-${i}`}>{m}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="gx-alert gx-alert-success">ممتاز! المسودة خالية من علامات [أكّد هنا ...] المعلّقة.</p>
              )}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}
