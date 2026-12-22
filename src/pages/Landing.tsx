import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

type StepItem = {
  number: string;
  title: string;
  summary: string;
  detail: string;
  icon: ReactNode;
};

type ProofItem = {
  value: string;
  label: string;
  note: string;
};

type PlanItem = {
  code: 'Starter' | 'Pro' | 'Business';
  nameAr: string;
  description: string;
  priceLabel: string;
  priceNote: string;
  featured?: boolean;
  features: string[];
  ctaLabel: string;
  ctaTo: string;
};

type FaqItem = {
  id: string;
  question: string;
  answer: string;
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

function SearchIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20L16.2 16.2" />
    </svg>
  );
}

function ListChecksIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 6H20" />
      <path d="M10 12H20" />
      <path d="M10 18H20" />
      <path d="M4 6L5.5 7.5L8 5" />
      <path d="M4 12L5.5 13.5L8 11" />
      <path d="M4 18L5.5 19.5L8 17" />
    </svg>
  );
}

function FileTextIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7A2 2 0 0 0 5 5V19A2 2 0 0 0 7 21H17A2 2 0 0 0 19 19V8Z" />
      <path d="M14 3V8H19" />
      <path d="M9 13H15" />
      <path d="M9 17H13" />
    </svg>
  );
}

function ShieldCheckIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3L5 6V11.5C5 16 8 19.5 12 21C16 19.5 19 16 19 11.5V6L12 3Z" />
      <path d="M9 12.2L11 14.2L15.2 10" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 4V15" />
      <path d="M7.5 10.5L12 15L16.5 10.5" />
      <path d="M5 19H19" />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5" />
      <path d="M11 6L5 12L11 18" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5L9.5 17L19 7.5" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9L12 15L18 9" />
    </svg>
  );
}

function InfoDotIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10.5V16" />
      <path d="M12 7.5H12.01" />
    </svg>
  );
}

const STEPS: StepItem[] = [
  {
    number: '01',
    title: 'تحليل',
    summary: 'نفحص الصفحة الرئيسية وملفات robots.txt وsitemap.xml وllms.txt بدون أي زحف مزعج.',
    detail: 'Title · Meta · H1 · Schema',
    icon: <SearchIcon />,
  },
  {
    number: '02',
    title: 'خطة',
    summary: 'صفحات بنية شراء: مقارنات، بدائل، حالات استخدام، تكاملات، تسعير وأدلة واضحة.',
    detail: 'كلمة مستهدفة · أولوية · سبب',
    icon: <ListChecksIcon />,
  },
  {
    number: '03',
    title: 'مسودات',
    summary: 'مسودات عربية منظّمة مع علامات [أكّد هنا ...] بدل الأرقام أو الادعاءات المختلقة.',
    detail: 'H1/H2 · FAQ · JSON-LD',
    icon: <FileTextIcon />,
  },
  {
    number: '04',
    title: 'موافقة',
    summary: 'كل مسودة تبقى قيد الانتظار حتى توافق عليها أو ترفضها. لا شيء يُنشر من تلقاء نفسه.',
    detail: 'قرارك قبل أي نشر',
    icon: <ShieldCheckIcon />,
  },
  {
    number: '05',
    title: 'تصدير',
    summary: 'صدّر المسودات المعتمدة بصيغة Markdown مع frontmatter أو HTML باتجاه RTL مع JSON-LD.',
    detail: 'Markdown · RTL HTML',
    icon: <DownloadIcon />,
  },
];

const PROOF_ITEMS: ProofItem[] = [
  {
    value: '4',
    label: 'ملفات فقط تُفحص من موقعك',
    note: 'الصفحة الرئيسية، robots.txt، sitemap.xml، llms.txt.',
  },
  {
    value: '5',
    label: 'خطوات واضحة تراجعها بنفسك',
    note: 'من التحليل الأولي حتى التصدير بعد موافقتك.',
  },
  {
    value: '2',
    label: 'صيغ تصدير جاهزة للنشر',
    note: 'Markdown مع frontmatter أو RTL HTML مع JSON-LD.',
  },
  {
    value: '0',
    label: 'أرقام مختلقة أو وعود ترتيب',
    note: 'أي مقياس بدون مصدر حقيقي يبقى «لسه ما اتقاسش».',
  },
];

const PLANS: PlanItem[] = [
  {
    code: 'Starter',
    nameAr: 'البداية',
    description: 'لصاحب منتج أو متجر يرتّب أساسيات SEO لموقعه خطوة بخطوة.',
    priceLabel: 'يُحدَّد عند الإطلاق',
    priceNote: 'رصيد تجريبي عند تفعيل الحساب',
    features: [
      'تحليل الصفحة والملفات الأساسية الأربعة',
      'خطة صفحات بنية شراء مع سبب كل صفحة',
      'مسودات عربية مع علامات [أكّد هنا ...]',
      'موافقة يدوية وتصدير Markdown أو HTML',
    ],
    ctaLabel: 'أنشئ حساباً',
    ctaTo: '/signup',
  },
  {
    code: 'Pro',
    nameAr: 'النمو',
    description: 'لمن يدير محتوى تجاري مستمر ويقارن موقعه بمنافسين محددين.',
    priceLabel: 'يُحدَّد عند الإطلاق',
    priceNote: 'تواصل معنا لتحديد الاحتياج والترقية',
    featured: true,
    features: [
      'كل مزايا خطة البداية',
      'خطط أوسع لصفحات المقارنات والبدائل',
      'تتبع سجل النشاط والموافقات داخل الموقع',
      'أولوية في تجهيز المزايا عند إطلاق الربط الفعلي',
    ],
    ctaLabel: 'ابدأ الآن',
    ctaTo: '/signup',
  },
  {
    code: 'Business',
    nameAr: 'الأعمال',
    description: 'لفِرق المحتوى والمنتجات التي تشرف على أكثر من موقع ومراجعة.',
    priceLabel: 'حسب الاتفاق',
    priceNote: 'لا يوجد دفع إلكتروني في هذه المرحلة',
    features: [
      'كل مزايا خطة النمو',
      'تنظيم عدة مواقع من لوحة واحدة',
      'مراجعة وموافقة مركزية قبل أي تصدير',
      'متابعة الرصيد والاستخدام عبر سجل واضح',
    ],
    ctaLabel: 'عرض التفاصيل',
    ctaTo: '/pricing',
  },
];

const FAQS: FaqItem[] = [
  {
    id: 'faq-fetch',
    question: 'ما الذي تفحصه أداة صدارة SEO في موقعي بالضبط؟',
    answer:
      'تفحص الأداة الصفحة الرئيسية وملفات robots.txt وsitemap.xml وllms.txt فقط، دون زحف مكثف أو ضغط على خادمك. تستخرج العنوان والوصف ووسم H1 وعدد الكلمات والروابط الداخلية ووجود بيانات Schema، ثم تعرض درجة صحة وقائمة ملاحظات مع إصلاح مقترح لكل ملاحظة.',
  },
  {
    id: 'faq-rankings',
    question: 'هل تظهر الأداة ترتيبي في جوجل أو حضوري في إجابات الذكاء الاصطناعي؟',
    answer:
      'ليس قبل ربط مصدر بيانات حقيقي. التزاماً بالصدق، يبقى ترتيب جوجل والظهور في إجابات الذكاء الاصطناعي موسومَين بعبارة «لسه ما اتقاسش». لا نعرض أرقام زيارات أو أحجام بحث تخمينية.',
  },
  {
    id: 'faq-placeholders',
    question: 'لماذا تحتوي المسودات على علامات [أكّد هنا ...]؟',
    answer:
      'لأننا نرفض اختلاق أسعار أو نسب أداء أو ادعاءات عن المنافسين. تُبنى المسودة بهيكل جاهز (H1 وH2 وأسئلة شائعة وجدول مقارنة وJSON-LD)، وتترك لك علامات واضحة تضع فيها الحقائق الخاصة بمنتجك فقط قبل الموافقة.',
  },
  {
    id: 'faq-approval',
    question: 'هل يُنشر أي محتوى تلقائياً بدون مراجعتي؟',
    answer:
      'لا. كل مسودة تُنشأ بحالة «بانتظار الموافقة» ولا تتغير إلا بقرار مباشر منك بالموافقة أو الرفض. أنت وحدك من يصدّر المحتوى المعتمد وينشره في موقعك.',
  },
  {
    id: 'faq-export',
    question: 'بأي صيغ يمكنني تصدير المسودات المعتمدة؟',
    answer:
      'يمكنك تصدير أي مسودة بعد اعتمادها بصيغة Markdown مع frontmatter جاهزة لأنظمة المحتوى الحديثة، أو بصيغة HTML كاملة باتجاه RTL ومتضمّنة كود JSON-LD.',
  },
];

export default function Landing() {
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQS[0].id);

  function toggleFaq(id: string) {
    setOpenFaqId((current) => (current === id ? null : id));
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

          <nav className="landing-header-actions" aria-label="إجراءات الحساب">
            <Link to="/audit" className="btn btn-ghost btn-sm">
              فحص مجاني
            </Link>
            <Link to="/tools" className="btn btn-ghost btn-sm">
              أدوات GEO
            </Link>
            <Link to="/login" className="btn btn-ghost btn-sm">
              تسجيل الدخول
            </Link>
            <Link to="/signup" className="btn btn-primary btn-sm">
              ابدأ الآن
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">
                <InfoDotIcon />
                <span>تحليل واضح ومحتوى بموافقتك — بدون أرقام مختلقة</span>
              </p>
              <h1 className="hero-title">
                شغل SEO تقدر تشوفه خطوة بخطوة، وتوافق عليه قبل النشر
              </h1>
              <p className="hero-subtitle">
                ضيف موقعك فتفحصه صدارة SEO، تبني لك خطة صفحات بنية شراء، وتجهّز مسودات عربية جاهزة للتصدير بعد مراجعتك.
              </p>
              <div className="hero-actions">
                <Link to="/signup" className="btn btn-primary">
                  <span>ابدأ بموقعك</span>
                  <ArrowLeftIcon />
                </Link>
                <a href="#steps" className="btn btn-ghost">
                  شوف الخطوات الخمس
                </a>
              </div>
              <p className="hero-footnote">
                تجربة واضحة بدون بطاقة بنكية. ترتيب جوجل وظهور الذكاء الاصطناعي يبقيا «لسه ما اتقاسش» حتى تربط مصدراً حقيقياً.
              </p>
            </div>

            <aside className="hero-preview" aria-label="مثال توضيحي لتدفق العمل">
              <div className="preview-head">
                <span className="preview-label">مثال توضيحي لمسار موقع</span>
                <span className="status-pill status-sand">قيد المراجعة</span>
              </div>

              <div className="preview-rows">
                <div className="preview-row">
                  <div className="preview-row-text">
                    <strong>فحص الملفات الأساسية</strong>
                    <span>الصفحة الرئيسية، robots.txt، sitemap.xml، llms.txt</span>
                  </div>
                  <span className="status-pill status-success">جاهز</span>
                </div>

                <div className="preview-row">
                  <div className="preview-row-text">
                    <strong>مسودة صفحة مقارنة عربية</strong>
                    <span>تحتوي على علامات [أكّد هنا ...] لمراجعة الأرقام</span>
                  </div>
                  <span className="status-pill status-clay">بانتظار موافقتك</span>
                </div>

                <div className="preview-row">
                  <div className="preview-row-text">
                    <strong>ترتيب جوجل والظهور في الذكاء الاصطناعي</strong>
                    <span>لا توجد أرقام تقديرية قبل ربط مصدر قياس</span>
                  </div>
                  <span className="status-pill status-warning">لسه ما اتقاسش</span>
                </div>
              </div>

              <div className="preview-foot">
                <ShieldCheckIcon />
                <span>لا تُصدّر أي مسودة بصيغة MD أو HTML إلا بعد قرارك</span>
              </div>
            </aside>
          </div>
        </section>

        <section id="steps" className="section-block">
          <div className="wrap">
            <div className="section-heading">
              <p className="section-kicker">كيف تعمل الأداة</p>
              <h2>خمس خطوات واضحة، ما فيش صندوق أسود</h2>
              <p className="section-desc">
                بدل وعود عامة غامضة، تشوف كل مرحلة بوضوح من أول فحص تقني لموقعك حتى لحظة التصدير.
              </p>
            </div>

            <ol className="steps-grid">
              {STEPS.map((step) => (
                <li key={step.number} className="step-card">
                  <div className="step-card-top">
                    <span className="step-icon">{step.icon}</span>
                    <span className="step-num" dir="ltr">
                      {step.number}
                    </span>
                  </div>
                  <h3 className="step-title">{step.title}</h3>
                  <p className="step-summary">{step.summary}</p>
                  <p className="step-meta">{step.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="proof-band" aria-labelledby="proof-heading">
          <div className="wrap">
            <div className="proof-head">
              <p className="proof-kicker">مبدأ الصدق قبل كل شيء</p>
              <h2 id="proof-heading">أرقام حقيقية من نطاق المنتج، لا توقعات مصطنعة</h2>
              <p className="proof-desc">
                صُمّمت صدارة SEO لتعطيك صورة أمينة عن موقعك ومحتواك. لا نبيع أوهام الترتيب، ولا نملأ التقارير بأرقام غير مقيسة.
              </p>
            </div>

            <div className="proof-grid">
              {PROOF_ITEMS.map((item) => (
                <div key={item.label} className="proof-card">
                  <div className="proof-value" dir="ltr">
                    {item.value}
                  </div>
                  <h3 className="proof-label">{item.label}</h3>
                  <p className="proof-note">{item.note}</p>
                </div>
              ))}
            </div>

            <div className="proof-honesty-bar">
              <div className="honesty-metrics">
                <div className="honesty-item">
                  <span>ترتيب جوجل</span>
                  <span className="honesty-badge">لسه ما اتقاسش</span>
                </div>
                <div className="honesty-item">
                  <span>الظهور في إجابات الذكاء الاصطناعي</span>
                  <span className="honesty-badge">لسه ما اتقاسش</span>
                </div>
              </div>
              <Link to="/signup" className="btn btn-light btn-sm">
                جرّب الخطوات على موقعك
              </Link>
            </div>
          </div>
        </section>

        <section id="plans" className="section-block">
          <div className="wrap">
            <div className="section-heading section-heading-row">
              <div>
                <p className="section-kicker">الخطط</p>
                <h2>ابدأ بالمساحة اللي تناسب حجم موقعك</h2>
                <p className="section-desc">
                  لا يوجد دفع إلكتروني في هذه المرحلة. الأسعار النهائية تُعلن عند الإطلاق، ويمكنك الاطلاع على تفاصيل الخطط أو طلب الترقية من داخل حسابك.
                </p>
              </div>
              <Link to="/pricing" className="btn btn-ghost btn-sm plans-compare-link">
                صفحة الخطط الكاملة
              </Link>
            </div>

            <div className="plans-grid">
              {PLANS.map((plan) => (
                <article
                  key={plan.code}
                  className={plan.featured ? 'plan-card plan-card-featured' : 'plan-card'}
                >
                  <div className="plan-card-head">
                    <span className="plan-code" dir="ltr">
                      {plan.code}
                    </span>
                    {plan.featured ? <span className="status-pill status-clay">موصى بها</span> : null}
                  </div>
                  <h3 className="plan-name">{plan.nameAr}</h3>
                  <p className="plan-desc">{plan.description}</p>
                  <div className="plan-price-block">
                    <strong className="plan-price">{plan.priceLabel}</strong>
                    <span className="plan-price-note">{plan.priceNote}</span>
                  </div>
                  <ul className="plan-features">
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <span className="plan-check">
                          <CheckIcon />
                        </span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to={plan.ctaTo}
                    className={plan.featured ? 'btn btn-primary btn-block' : 'btn btn-ghost btn-block'}
                  >
                    {plan.ctaLabel}
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="section-block section-tinted">
          <div className="wrap faq-wrap">
            <div className="section-heading section-heading-center">
              <p className="section-kicker">أسئلة متكررة</p>
              <h2>إجابات صريحة قبل ما تبدأ</h2>
            </div>

            <div className="faq-list">
              {FAQS.map((item) => {
                const isOpen = openFaqId === item.id;
                const panelId = `${item.id}-panel`;
                const buttonId = `${item.id}-button`;

                return (
                  <div key={item.id} className={isOpen ? 'faq-item faq-item-open' : 'faq-item'}>
                    <h3>
                      <button
                        id={buttonId}
                        type="button"
                        className="faq-trigger"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleFaq(item.id)}
                      >
                        <span>{item.question}</span>
                        <span className="faq-chevron" aria-hidden="true">
                          <ChevronDownIcon />
                        </span>
                      </button>
                    </h3>
                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      className="faq-panel"
                      hidden={!isOpen}
                    >
                      <p>{item.answer}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="wrap footer-grid">
          <div className="footer-brand">
            <Link to="/" className="brand-link">
              <BrandMark />
              <span className="brand-name">
                صدارة <span className="brand-name-latin">SEO</span>
              </span>
            </Link>
            <p className="footer-tagline">
              مساعد SEO عربي بخطوات مرئية: تحليل واضح، خطة صفحات بنية شراء، مسودات بموافقتك قبل النشر.
            </p>
          </div>

          <div className="footer-links-group">
            <h4>المنتج</h4>
            <ul>
              <li>
                <a href="#steps">الخطوات الخمس</a>
              </li>
              <li>
                <Link to="/pricing">الخطط والأسعار</Link>
              </li>
              <li>
                <a href="#faq">الأسئلة الشائعة</a>
              </li>
            </ul>
          </div>

          <div className="footer-links-group">
            <h4>الحساب</h4>
            <ul>
              <li>
                <Link to="/login">تسجيل الدخول</Link>
              </li>
              <li>
                <Link to="/signup">إنشاء حساب</Link>
              </li>
              <li>
                <Link to="/forgot">استعادة كلمة المرور</Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="wrap footer-bottom">
          <p>© 2026 صدارة SEO. جميع الحقوق محفوظة.</p>
          <p className="footer-honesty">
            ترتيب جوجل وظهور إجابات الذكاء الاصطناعي: لسه ما اتقاسش حتى ربط مصدر حقيقي.
          </p>
        </div>
      </footer>
    </div>
  );
}
