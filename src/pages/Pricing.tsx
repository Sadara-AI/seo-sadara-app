import { Link } from 'react-router-dom';

type PricingPlan = {
  code: string;
  nameAr: string;
  audience: string;
  priceLabel: string;
  priceNote: string;
  featured?: boolean;
  features: string[];
  ctaLabel: string;
};

const PLANS: PricingPlan[] = [
  {
    code: 'Starter',
    nameAr: 'البداية',
    audience: 'لصاحب منتج أو متجر بيظبط أساسيات ظهوره في البحث خطوة بخطوة.',
    priceLabel: 'يُحدَّد عند الإطلاق',
    priceNote: 'رصيد تجريبي عند تفعيل الحساب، من غير بطاقة بنكية',
    features: [
      'تحليل الصفحة الرئيسية وملفات robots وsitemap وllms',
      'خطة صفحات بنية شراء: مقارنات وبدائل وأسعار وحالات استخدام',
      'مسودات عربية منظمة بعلامات [أكّد هنا ...] بدل الأرقام المختلقة',
      'موافقة يدوية قبل أي تصدير، وتصدير Markdown جاهز للنشر',
      'مركز نمو بروابط UTM لتسويق مشاريعك التانية',
    ],
    ctaLabel: 'أنشئ حسابك وابدأ',
  },
  {
    code: 'Pro',
    nameAr: 'النمو',
    audience: 'لمن يدير محتوى تجاري مستمر وبيقارن نفسه بمنافسين محددين كل شهر.',
    priceLabel: 'يُحدَّد عند الإطلاق',
    priceNote: 'الترقية بالتواصل المباشر في المرحلة دي، من غير دفع إلكتروني',
    featured: true,
    features: [
      'كل مزايا خطة البداية',
      'خطط أوسع لصفحات المقارنات والبدائل لكل منافس',
      'مسودات وموافقات منظمة لكل موقع من مكان واحد',
      'حملات تسويق متبادل بين الاستوديو وباقي مشاريعك',
      'أولوية في المزايا الجديدة عند إطلاق الربط الفعلي بمصادر القياس',
    ],
    ctaLabel: 'ابدأ بخطة النمو',
  },
  {
    code: 'Business',
    nameAr: 'الأعمال',
    audience: 'لفِرق المحتوى والمنتجات اللي بتشرف على أكتر من موقع ومراجعة.',
    priceLabel: 'حسب الاتفاق',
    priceNote: 'نتفق على النطاق والسعر قبل أي التزام',
    features: [
      'كل مزايا خطة النمو',
      'تنظيم عدة مواقع ومشاريع من لوحة واحدة',
      'مراجعة وموافقة مركزية قبل أي نشر',
      'متابعة الرصيد والاستخدام بسجل واضح',
      'دعم في تجهيز حملات إطلاق المشاريع الجديدة',
    ],
    ctaLabel: 'كلمنا عن خطتك',
  },
];

const COMPARISON: Array<{ label: string; starter: string; pro: string; business: string }> = [
  { label: 'تحليل الموقع والملفات الأساسية', starter: 'متاح', pro: 'متاح', business: 'متاح' },
  { label: 'خطة صفحات بنية شراء', starter: 'متاح', pro: 'أوسع', business: 'أوسع' },
  { label: 'مسودات عربية وموافقات', starter: 'متاح', pro: 'متاح', business: 'مركزية' },
  { label: 'تصدير Markdown', starter: 'متاح', pro: 'متاح', business: 'متاح' },
  { label: 'مركز النمو وروابط UTM', starter: 'متاح', pro: 'متاح', business: 'متاح' },
  { label: 'عدد المواقع والمشاريع', starter: 'موقع واحد', pro: 'عدة مواقع', business: 'حسب الاتفاق' },
  { label: 'ترتيب جوجل والظهور في AI', starter: 'لسه ما اتقاسش', pro: 'لسه ما اتقاسش', business: 'لسه ما اتقاسش' },
];

function BrandMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="brand-mark">
      <rect width="28" height="28" rx="8" fill="var(--clay)" />
      <path d="M8.5 18.5L13 14L16 16.5L20 10.5" stroke="var(--paper)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16.5 10.5H20V14" stroke="var(--paper)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.5 21.5H19.5" stroke="var(--clay-soft)" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.85" />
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

export default function Pricing() {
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
            <Link to="/login" className="btn btn-ghost btn-sm">تسجيل الدخول</Link>
            <Link to="/signup" className="btn btn-primary btn-sm">ابدأ الآن</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="section-block">
          <div className="wrap">
            <div className="section-heading section-heading-center">
              <p className="section-kicker">الخطط والأسعار</p>
              <h1>خطط واضحة، من غير وعود ترتيب ولا أرقام مختلقة</h1>
              <p className="section-desc">
                الأسعار النهائية تُعلن عند الإطلاق، ومفيش دفع إلكتروني في المرحلة دي.
                ابدأ بالرصيد التجريبي، جرّب التحليل والخطة والمسودات على موقعك،
                وبعدين قرر الترقية وانت شايف القيمة بنفسك.
              </p>
            </div>

            <div className="plans-grid">
              {PLANS.map((plan) => (
                <article
                  key={plan.code}
                  className={plan.featured ? 'plan-card plan-card-featured' : 'plan-card'}
                >
                  <div className="plan-card-head">
                    <span className="plan-code" dir="ltr">{plan.code}</span>
                    {plan.featured ? <span className="status-pill status-clay">موصى بها</span> : null}
                  </div>
                  <h2 className="plan-name">{plan.nameAr}</h2>
                  <p className="plan-desc">{plan.audience}</p>
                  <div className="plan-price-block">
                    <strong className="plan-price">{plan.priceLabel}</strong>
                    <span className="plan-price-note">{plan.priceNote}</span>
                  </div>
                  <ul className="plan-features">
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <span className="plan-check"><CheckIcon /></span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/signup"
                    className={plan.featured ? 'btn btn-primary btn-block' : 'btn btn-ghost btn-block'}
                  >
                    {plan.ctaLabel}
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section-block section-tinted">
          <div className="wrap">
            <div className="section-heading">
              <p className="section-kicker">مقارنة سريعة</p>
              <h2>إيه الفرق بين الخطط؟</h2>
              <p className="section-desc">
                الفرق في حجم الشغل وعدد المواقع، مش في الصدق: ترتيب جوجل والظهور في إجابات
                الذكاء الاصطناعي يفضلوا «لسه ما اتقاسش» في كل الخطط لحد ربط مصدر قياس حقيقي.
              </p>
            </div>
            <div className="table-scroll pricing-compare-wrap">
              <table className="data-table pricing-compare-table">
                <thead>
                  <tr>
                    <th scope="col">الميزة</th>
                    <th scope="col">البداية</th>
                    <th scope="col">النمو</th>
                    <th scope="col">الأعمال</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON.map((row) => (
                    <tr key={row.label}>
                      <th scope="row">{row.label}</th>
                      <td data-label="البداية">{row.starter}</td>
                      <td data-label="النمو">{row.pro}</td>
                      <td data-label="الأعمال">{row.business}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

      </main>

      <footer className="landing-footer">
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
