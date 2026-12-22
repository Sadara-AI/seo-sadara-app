import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Shell from '../components/Shell';
import {
  data,
  providerMode,
  useSession,
  type LedgerEntry,
  type PlanCode,
  type Profile,
} from '../lib/provider';

const PLAN_DETAILS: Record<PlanCode, { nameAr: string; summary: string; highlights: string[] }> = {
  starter: {
    nameAr: 'البداية (Starter)',
    summary: 'مناسبة لصاحب متجر أو منتج واحد يضبط أساسيات السيو والظهور خطوة بخطوة.',
    highlights: [
      'تحليل الصفحة الرئيسية والملفات الأساسية (robots, sitemap, llms)',
      'خطة صفحات بنية شراء وتوليد مسودات عربية',
      'تصدير Markdown وHTML RTL مع JSON-LD بعد الاعتماد',
    ],
  },
  pro: {
    nameAr: 'النمو (Pro)',
    summary: 'لمن يدير محتوى تجاري مستمر ويقارن نفسه بعدة منافسين.',
    highlights: [
      'كل مزايا البداية',
      'خطط أوسع للمقارنات والبدائل لكل منافس',
      'إدارة مركزية للمسودات والموافقات عبر عدة مواقع',
    ],
  },
  business: {
    nameAr: 'الأعمال (Business)',
    summary: 'لفِرق المحتوى والوكالات التي تشرف على أكثر من موقع ومراجعة.',
    highlights: [
      'كل مزايا النمو',
      'إدارة عدة مواقع ومشاريع من لوحة واحدة',
      'مراجعة واعتماد مركزي وسجل استخدام واضح',
    ],
  },
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export default function Billing() {
  const { user } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [upgradeOpen, setUpgradeOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      data.profile.get().catch(() => null),
      data.ledger.list().catch(() => []),
    ])
      .then(([p, entries]) => {
        if (!active) return;
        setProfile(p);
        setLedger(entries);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const planCode: PlanCode = profile?.planCode ?? user?.planCode ?? 'starter';
  const credits = profile?.credits ?? user?.credits ?? 0;
  const planMeta = PLAN_DETAILS[planCode];

  return (
    <Shell variant="app" title="الرصيد والخطة">
      <div className="s10-page">
        <header className="gx-head">
          <div>
            <h1>الرصيد والخطة</h1>
            <p>
              راجع خطتك الحالية، الرصيد المتاح، وسجل الحركات. لا يوجد دفع إلكتروني في هذه المرحلة — الترقية تتم بالتواصل المباشر.
            </p>
          </div>
          <div className="gx-actions">
            <Link to="/pricing" className="btn btn-ghost">
              مقارنة الخطط
            </Link>
            <button type="button" className="btn btn-primary" onClick={() => setUpgradeOpen((v) => !v)}>
              تواصل للترقية
            </button>
          </div>
        </header>

        {upgradeOpen ? (
          <section className="panel-card s10-upgrade-panel" role="region" aria-label="طلب الترقية">
            <h2>ترقية خطتك بدون التزام تلقائي</h2>
            <p>
              الدفع الإلكتروني غير مفعّل في هذه المرحلة حفاظاً على البساطة والوضوح. أرسل لنا اسم حسابك (
              <span dir="ltr">{profile?.email ?? user?.email}</span>) والخطة المطلوبة ونراجع الاحتياج والسعر قبل أي تفعيل.
            </p>
            <div className="gx-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  const text = `طلب ترقية حساب SEO Sadara: ${profile?.email ?? user?.email ?? ''}`;
                  void navigator.clipboard?.writeText(text);
                }}
              >
                نسخ بيانات الطلب
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUpgradeOpen(false)}>
                إغلاق
              </button>
            </div>
          </section>
        ) : null}

        {loading ? (
          <section className="panel-card s10-loading-box" role="status">
            <span className="guard-spinner" aria-hidden="true" />
            <p>جارٍ تحميل بيانات الرصيد...</p>
          </section>
        ) : (
          <>
            <section className="s10-overview-grid">
              <article className="panel-card">
                <div className="panel-card-head">
                  <h2>خطتك الحالية</h2>
                  <span className="status-pill status-clay">{planMeta.nameAr}</span>
                </div>
                <p className="gx-muted">{planMeta.summary}</p>
                <ul className="s10-bullet-list">
                  {planMeta.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>

              <article className="panel-card">
                <div className="panel-card-head">
                  <h2>رصيد النقاط</h2>
                  <span className="status-pill status-sand">
                    {providerMode === 'mock' ? 'وضع المعاينة المحلي' : 'متصل بقاعدة البيانات'}
                  </span>
                </div>
                <div className="s10-balance-box">
                  <strong className="s10-balance-num">{credits}</strong>
                  <span>نقطة متاحة حالياً</span>
                </div>
                <p className="gx-muted">
                  تكلفة العمليات النهائية (تحليل متعدد الصفحات أو توليد محتوى متقدم) تُحدَّد بوضوح قبل أي خصم عند إطلاق الخدمة المدفوعة.
                </p>
              </article>
            </section>

            <section className="panel-card">
              <div className="panel-card-head">
                <h2>سجل الرصيد ({ledger.length})</h2>
                <span className="status-pill status-warning">شفافية كاملة</span>
              </div>
              {ledger.length === 0 ? (
                <p className="gx-muted">
                  لا توجد حركات خصم أو إضافة مسجّلة في السجل بعد. عند بدء الحساب تحصل على رصيد تجريبي ({credits} نقطة) لاستكشاف المزايا.
                </p>
              ) : (
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">التاريخ</th>
                        <th scope="col">السبب</th>
                        <th scope="col">التغيير</th>
                        <th scope="col">الرصيد بعد الحركة</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledger.map((entry) => (
                        <tr key={entry.id}>
                          <td dir="ltr" className="cell-mono">
                            {formatDate(entry.createdAt)}
                          </td>
                          <td>{entry.reason}</td>
                          <td dir="ltr">
                            <span
                              className={
                                entry.delta >= 0
                                  ? 'status-pill status-success'
                                  : 'status-pill status-warning'
                              }
                            >
                              {entry.delta >= 0 ? `+${entry.delta}` : entry.delta}
                            </span>
                          </td>
                          <td dir="ltr" className="cell-mono">
                            {entry.balanceAfter}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </Shell>
  );
}
