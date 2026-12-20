import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Shell from '../components/Shell';
import type { PlanCode, UserRole } from '../lib/provider';

type UserStatus = 'active' | 'suspended';

type MockAdminUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  planCode: PlanCode;
  credits: number;
  status: UserStatus;
  sitesCount: number;
  lastSeenAt: string;
  createdAt: string;
};

type MockPlan = {
  code: PlanCode;
  nameAr: string;
  priceMonth: number;
  priceYear: number;
  credits: number;
  sitesLimit: number;
  draftsLimit: number;
  featured: boolean;
};

type MockUsageDay = {
  date: string;
  label: string;
  creditsSpent: number;
  runsCount: number;
};

type MockSiteRow = {
  id: string;
  domain: string;
  productName: string;
  ownerName: string;
  ownerEmail: string;
  lastScore: number | null;
  pendingDrafts: number;
  rankLabel: string;
  updatedAt: string;
};

type MockActivityRow = {
  id: string;
  createdAt: string;
  userName: string;
  userEmail: string;
  siteDomain: string;
  category: 'analysis' | 'plan' | 'draft' | 'approval' | 'admin';
  message: string;
};

const INITIAL_USERS: MockAdminUser[] = [
  {
    id: 'usr_01',
    name: 'أحمد العتيبي',
    email: 'ahmed@matjar-noor.example',
    role: 'admin',
    planCode: 'business',
    credits: 185,
    status: 'active',
    sitesCount: 3,
    lastSeenAt: '2026-12-20 19:40',
    createdAt: '2026-10-02',
  },
  {
    id: 'usr_02',
    name: 'سارة القحطاني',
    email: 'sara@fawtara-app.example',
    role: 'user',
    planCode: 'pro',
    credits: 64,
    status: 'active',
    sitesCount: 2,
    lastSeenAt: '2026-12-20 17:12',
    createdAt: '2026-10-18',
  },
  {
    id: 'usr_03',
    name: 'محمد الشهري',
    email: 'mohamed@rawaq-cloud.example',
    role: 'user',
    planCode: 'starter',
    credits: 14,
    status: 'active',
    sitesCount: 1,
    lastSeenAt: '2026-12-19 21:05',
    createdAt: '2026-11-04',
  },
  {
    id: 'usr_04',
    name: 'ليلى حسن',
    email: 'layla@bayan-hr.example',
    role: 'user',
    planCode: 'pro',
    credits: 42,
    status: 'active',
    sitesCount: 2,
    lastSeenAt: '2026-12-18 14:28',
    createdAt: '2026-11-11',
  },
  {
    id: 'usr_05',
    name: 'خالد الدوسري',
    email: 'khaled@qalam-store.example',
    role: 'user',
    planCode: 'starter',
    credits: 0,
    status: 'suspended',
    sitesCount: 1,
    lastSeenAt: '2026-12-08 09:50',
    createdAt: '2026-11-22',
  },
  {
    id: 'usr_06',
    name: 'نورة المالكي',
    email: 'noura@wasl-pos.example',
    role: 'user',
    planCode: 'business',
    credits: 138,
    status: 'active',
    sitesCount: 4,
    lastSeenAt: '2026-12-20 16:04',
    createdAt: '2026-12-01',
  },
];

const INITIAL_PLANS: MockPlan[] = [
  {
    code: 'starter',
    nameAr: 'البداية',
    priceMonth: 0,
    priceYear: 0,
    credits: 20,
    sitesLimit: 1,
    draftsLimit: 8,
    featured: false,
  },
  {
    code: 'pro',
    nameAr: 'الاحترافية',
    priceMonth: 29,
    priceYear: 290,
    credits: 100,
    sitesLimit: 3,
    draftsLimit: 40,
    featured: true,
  },
  {
    code: 'business',
    nameAr: 'الأعمال',
    priceMonth: 79,
    priceYear: 790,
    credits: 300,
    sitesLimit: 10,
    draftsLimit: 150,
    featured: false,
  },
];

const MOCK_USAGE_DAYS: MockUsageDay[] = [
  { date: '2026-12-14', label: '14 Dec', creditsSpent: 18, runsCount: 9 },
  { date: '2026-12-15', label: '15 Dec', creditsSpent: 26, runsCount: 12 },
  { date: '2026-12-16', label: '16 Dec', creditsSpent: 22, runsCount: 10 },
  { date: '2026-12-17', label: '17 Dec', creditsSpent: 34, runsCount: 15 },
  { date: '2026-12-18', label: '18 Dec', creditsSpent: 29, runsCount: 13 },
  { date: '2026-12-19', label: '19 Dec', creditsSpent: 41, runsCount: 18 },
  { date: '2026-12-20', label: '20 Dec', creditsSpent: 31, runsCount: 14 },
];

const MOCK_SITES: MockSiteRow[] = [
  {
    id: 'site_01',
    domain: 'fawtara-app.example',
    productName: 'فوترة السحابية',
    ownerName: 'سارة القحطاني',
    ownerEmail: 'sara@fawtara-app.example',
    lastScore: 78,
    pendingDrafts: 3,
    rankLabel: 'لسه ما اتقاسش',
    updatedAt: '2026-12-20 17:10',
  },
  {
    id: 'site_02',
    domain: 'matjar-noor.example',
    productName: 'متجر نور للعطور',
    ownerName: 'أحمد العتيبي',
    ownerEmail: 'ahmed@matjar-noor.example',
    lastScore: 84,
    pendingDrafts: 1,
    rankLabel: 'لسه ما اتقاسش',
    updatedAt: '2026-12-20 15:22',
  },
  {
    id: 'site_03',
    domain: 'wasl-pos.example',
    productName: 'وصل لنقاط البيع',
    ownerName: 'نورة المالكي',
    ownerEmail: 'noura@wasl-pos.example',
    lastScore: 69,
    pendingDrafts: 4,
    rankLabel: 'لسه ما اتقاسش',
    updatedAt: '2026-12-19 20:41',
  },
  {
    id: 'site_04',
    domain: 'bayan-hr.example',
    productName: 'بيان للموارد البشرية',
    ownerName: 'ليلى حسن',
    ownerEmail: 'layla@bayan-hr.example',
    lastScore: 73,
    pendingDrafts: 2,
    rankLabel: 'لسه ما اتقاسش',
    updatedAt: '2026-12-18 14:15',
  },
  {
    id: 'site_05',
    domain: 'rawaq-cloud.example',
    productName: 'رواق لإدارة العيادات',
    ownerName: 'محمد الشهري',
    ownerEmail: 'mohamed@rawaq-cloud.example',
    lastScore: null,
    pendingDrafts: 0,
    rankLabel: 'لسه ما اتقاسش',
    updatedAt: '2026-12-17 11:05',
  },
];

const MOCK_ACTIVITY: MockActivityRow[] = [
  {
    id: 'act_01',
    createdAt: '2026-12-20 19:32',
    userName: 'أحمد العتيبي',
    userEmail: 'ahmed@matjar-noor.example',
    siteDomain: 'matjar-noor.example',
    category: 'approval',
    message: 'اعتماد مسودة صفحة مقارنة بدائل الشحن السريع.',
  },
  {
    id: 'act_02',
    createdAt: '2026-12-20 17:12',
    userName: 'سارة القحطاني',
    userEmail: 'sara@fawtara-app.example',
    siteDomain: 'fawtara-app.example',
    category: 'analysis',
    message: 'تشغيل فحص جديد للصفحة الرئيسية وrobots.txt وsitemap.xml.',
  },
  {
    id: 'act_03',
    createdAt: '2026-12-20 16:04',
    userName: 'نورة المالكي',
    userEmail: 'noura@wasl-pos.example',
    siteDomain: 'wasl-pos.example',
    category: 'draft',
    message: 'إنشاء مسودة صفحة أسئلة شائعة مع علامات [أكّد هنا ...].',
  },
  {
    id: 'act_04',
    createdAt: '2026-12-19 21:05',
    userName: 'محمد الشهري',
    userEmail: 'mohamed@rawaq-cloud.example',
    siteDomain: 'rawaq-cloud.example',
    category: 'plan',
    message: 'توليد خطة صفحات مبدئية تضم صفحات استخدام وتكاملات.',
  },
  {
    id: 'act_05',
    createdAt: '2026-12-18 15:40',
    userName: 'أحمد العتيبي',
    userEmail: 'ahmed@matjar-noor.example',
    siteDomain: 'qalam-store.example',
    category: 'admin',
    message: 'تحديث حالة حساب khaled@qalam-store.example إلى معلّق.',
  },
  {
    id: 'act_06',
    createdAt: '2026-12-18 14:28',
    userName: 'ليلى حسن',
    userEmail: 'layla@bayan-hr.example',
    siteDomain: 'bayan-hr.example',
    category: 'draft',
    message: 'تصدير مسودة معتمدة بصيغة RTL HTML مع JSON-LD.',
  },
];

const PLAN_NAMES: Record<PlanCode, string> = {
  starter: 'Starter',
  pro: 'Pro',
  business: 'Business',
};

const ACTIVITY_LABELS: Record<MockActivityRow['category'], { label: string; tone: string }> = {
  analysis: { label: 'تحليل', tone: 'status-sand' },
  plan: { label: 'خطة', tone: 'status-warning' },
  draft: { label: 'مسودة', tone: 'status-clay' },
  approval: { label: 'موافقة', tone: 'status-success' },
  admin: { label: 'إدارة', tone: 'status-clay' },
};

const TOP_USERS = [
  { name: 'نورة المالكي', email: 'noura@wasl-pos.example', plan: 'Business', creditsSpent: 74, runs: 31 },
  { name: 'سارة القحطاني', email: 'sara@fawtara-app.example', plan: 'Pro', creditsSpent: 52, runs: 22 },
  { name: 'أحمد العتيبي', email: 'ahmed@matjar-noor.example', plan: 'Business', creditsSpent: 41, runs: 19 },
  { name: 'ليلى حسن', email: 'layla@bayan-hr.example', plan: 'Pro', creditsSpent: 28, runs: 13 },
  { name: 'محمد الشهري', email: 'mohamed@rawaq-cloud.example', plan: 'Starter', creditsSpent: 6, runs: 4 },
];

function IconSearch() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20L16.2 16.2" />
    </svg>
  );
}

function IconClose() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <path d="M6 6L18 18" />
      <path d="M18 6L6 18" />
    </svg>
  );
}

function IconInfo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10.5V16" />
      <path d="M12 7.5H12.01" />
    </svg>
  );
}

function MockBanner() {
  return (
    <div className="admin-notice" role="note">
      <IconInfo />
      <p>
        <strong>بيانات معاينة تجريبية:</strong> الجداول التالية تمثّل هيكل قاعدة البيانات المخطّط في{' '}
        <span dir="ltr">supabase/sql</span> ولا ترتبط بخادم إنتاج بعد. ترتيب جوجل والظهور في إجابات الذكاء الاصطناعي يبقيا{' '}
        <strong>لسه ما اتقاسش</strong>.
      </p>
    </div>
  );
}

function ScoreBadge({ score }: { score: number | null }) {
  if (score === null) {
    return <span className="status-pill status-sand">لم يُفحص بعد</span>;
  }
  const tone =
    score >= 80 ? 'status-success' : score >= 70 ? 'status-warning' : 'status-clay';
  return <span className={`status-pill ${tone}`}>{score} / 100</span>;
}

function AdminOverview() {
  const activeUsers = INITIAL_USERS.filter((u) => u.status === 'active').length;
  const totalCreditsSpent = MOCK_USAGE_DAYS.reduce((sum, d) => sum + d.creditsSpent, 0);
  const totalRuns = MOCK_USAGE_DAYS.reduce((sum, d) => sum + d.runsCount, 0);

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">نظرة عامة</h1>
          <p className="admin-page-desc">ملخص الحسابات والمواقع واستهلاك الرصيد خلال آخر 7 أيام.</p>
        </div>
        <Link to="/admin/users" className="btn btn-primary btn-sm">
          إدارة المستخدمين
        </Link>
      </div>

      <MockBanner />

      <div className="kpi-grid">
        <article className="kpi-card">
          <span className="kpi-label">إجمالي المستخدمين</span>
          <strong className="kpi-value">{INITIAL_USERS.length}</strong>
          <span className="kpi-meta">{activeUsers} نشط · {INITIAL_USERS.length - activeUsers} معلّق</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">المواقع المسجّلة</span>
          <strong className="kpi-value">{MOCK_SITES.length}</strong>
          <span className="kpi-meta">4 مواقع لها تحليل حديث</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">النقاط المستهلكة (7 أيام)</span>
          <strong className="kpi-value">{totalCreditsSpent}</strong>
          <span className="kpi-meta">عبر {totalRuns} عملية تحليل وتوليد</span>
        </article>
        <article className="kpi-card">
          <span className="kpi-label">ترتيب جوجل والظهور الذكي</span>
          <strong className="kpi-value kpi-value-text">لسه ما اتقاسش</strong>
          <span className="kpi-meta">بانتظار ربط مصدر قياس حقيقي</span>
        </article>
      </div>

      <section className="panel-card">
        <div className="panel-card-head">
          <h2>أحدث النشاط</h2>
          <Link to="/admin/activity" className="panel-link">
            عرض السجل الكامل
          </Link>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>الوقت</th>
                <th>المستخدم</th>
                <th>الموقع</th>
                <th>النوع</th>
                <th>الوصف</th>
              </tr>
            </thead>
            <tbody>
              {MOCK_ACTIVITY.slice(0, 4).map((row) => {
                const badge = ACTIVITY_LABELS[row.category];
                return (
                  <tr key={row.id}>
                    <td className="cell-mono" dir="ltr">{row.createdAt}</td>
                    <td>{row.userName}</td>
                    <td className="cell-mono" dir="ltr">{row.siteDomain}</td>
                    <td>
                      <span className={`status-pill ${badge.tone}`}>{badge.label}</span>
                    </td>
                    <td className="cell-message">{row.message}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel-card">
        <div className="panel-card-head">
          <h2>أكثر المستخدمين استهلاكاً</h2>
          <Link to="/admin/usage" className="panel-link">
            تفاصيل الاستخدام
          </Link>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>المستخدم</th>
                <th>البريد</th>
                <th>الخطة</th>
                <th>النقاط المستهلكة</th>
                <th>التشغيلات</th>
              </tr>
            </thead>
            <tbody>
              {TOP_USERS.slice(0, 4).map((u) => (
                <tr key={u.email}>
                  <td><strong>{u.name}</strong></td>
                  <td className="cell-mono" dir="ltr">{u.email}</td>
                  <td><span className="status-pill status-sand">{u.plan}</span></td>
                  <td className="cell-num">{u.creditsSpent}</td>
                  <td className="cell-num">{u.runs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function AdminUsers() {
  const [users, setUsers] = useState<MockAdminUser[]>(INITIAL_USERS);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedId) ?? null,
    [users, selectedId]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.planCode.toLowerCase().includes(q)
      );
    });
  }, [users, query, roleFilter, statusFilter]);

  useEffect(() => {
    if (!selectedUser) return undefined;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [selectedUser]);

  function toggleStatus(id: string) {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === id
          ? { ...u, status: u.status === 'active' ? 'suspended' : 'active' }
          : u
      )
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">المستخدمون</h1>
          <p className="admin-page-desc">بحث ومراجعة الصلاحيات والخطط والرصيد وحالة الحسابات.</p>
        </div>
        <span className="status-pill status-sand">{filtered.length} حساب</span>
      </div>

      <MockBanner />

      <section className="panel-card">
        <div className="toolbar-row">
          <div className="search-field">
            <label htmlFor="admin-users-search" className="sr-only">
              ابحث بالاسم أو البريد الإلكتروني
            </label>
            <IconSearch />
            <input
              id="admin-users-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالاسم أو البريد أو الخطة..."
            />
          </div>

          <div className="filter-group">
            <label htmlFor="admin-role-filter" className="filter-label">
              الدور
            </label>
            <select
              id="admin-role-filter"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
              className="filter-select"
            >
              <option value="all">الكل</option>
              <option value="admin">مشرف</option>
              <option value="user">مستخدم</option>
            </select>
          </div>

          <div className="filter-group">
            <label htmlFor="admin-status-filter" className="filter-label">
              الحالة
            </label>
            <select
              id="admin-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | UserStatus)}
              className="filter-select"
            >
              <option value="all">الكل</option>
              <option value="active">نشط</option>
              <option value="suspended">معلّق</option>
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>الاسم</th>
                <th>البريد الإلكتروني</th>
                <th>الدور</th>
                <th>الخطة</th>
                <th>الرصيد</th>
                <th>الحالة</th>
                <th>آخر ظهور</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="table-empty">
                    لا توجد حسابات تطابق البحث الحالي.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong></td>
                    <td className="cell-mono" dir="ltr">{u.email}</td>
                    <td>
                      <span
                        className={
                          u.role === 'admin'
                            ? 'status-pill status-clay'
                            : 'status-pill status-sand'
                        }
                      >
                        {u.role === 'admin' ? 'مشرف' : 'مستخدم'}
                      </span>
                    </td>
                    <td>{PLAN_NAMES[u.planCode]}</td>
                    <td className="cell-num">{u.credits}</td>
                    <td>
                      <span
                        className={
                          u.status === 'active'
                            ? 'status-pill status-success'
                            : 'status-pill status-error'
                        }
                      >
                        {u.status === 'active' ? 'نشط' : 'معلّق'}
                      </span>
                    </td>
                    <td className="cell-mono" dir="ltr">{u.lastSeenAt}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setSelectedId(u.id)}
                      >
                        التفاصيل
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedUser ? (
        <div
          className="detail-drawer-backdrop"
          onClick={() => setSelectedId(null)}
        >
          <aside
            className="detail-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-drawer-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="detail-drawer-head">
              <div>
                <h2 id="user-drawer-title">{selectedUser.name}</h2>
                <p className="cell-mono" dir="ltr">{selectedUser.email}</p>
              </div>
              <button
                type="button"
                className="shell-icon-btn"
                onClick={() => setSelectedId(null)}
                aria-label="إغلاق تفاصيل المستخدم"
              >
                <IconClose />
              </button>
            </div>

            <div className="detail-drawer-body">
              <div className="detail-badges">
                <span
                  className={
                    selectedUser.role === 'admin'
                      ? 'status-pill status-clay'
                      : 'status-pill status-sand'
                  }
                >
                  {selectedUser.role === 'admin' ? 'مشرف' : 'مستخدم'}
                </span>
                <span
                  className={
                    selectedUser.status === 'active'
                      ? 'status-pill status-success'
                      : 'status-pill status-error'
                  }
                >
                  {selectedUser.status === 'active' ? 'نشط' : 'معلّق'}
                </span>
                <span className="status-pill status-sand">
                  {PLAN_NAMES[selectedUser.planCode]}
                </span>
              </div>

              <dl className="detail-list">
                <div>
                  <dt>الرصيد المتاح</dt>
                  <dd>{selectedUser.credits} نقطة</dd>
                </div>
                <div>
                  <dt>المواقع المسجّلة</dt>
                  <dd>{selectedUser.sitesCount}</dd>
                </div>
                <div>
                  <dt>تاريخ الانضمام</dt>
                  <dd dir="ltr">{selectedUser.createdAt}</dd>
                </div>
                <div>
                  <dt>آخر ظهور</dt>
                  <dd dir="ltr">{selectedUser.lastSeenAt}</dd>
                </div>
              </dl>

              <p className="detail-note">
                التغييرات هنا محلية للمعاينة فقط. عند ربط الخادم، تُنفَّذ إجراءات الإدارة بعد التحقق من دور المشرف على الخادم.
              </p>
            </div>

            <div className="detail-drawer-foot">
              <button
                type="button"
                className={selectedUser.status === 'active' ? 'btn btn-ghost' : 'btn btn-primary'}
                onClick={() => toggleStatus(selectedUser.id)}
              >
                {selectedUser.status === 'active' ? 'تعليق الحساب (معاينة)' : 'إعادة التفعيل (معاينة)'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setSelectedId(null)}
              >
                إغلاق
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function AdminPlans() {
  const [plans, setPlans] = useState<MockPlan[]>(INITIAL_PLANS);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  function updatePlan(code: PlanCode, patch: Partial<MockPlan>) {
    setSavedAt(null);
    setPlans((prev) =>
      prev.map((p) => (p.code === code ? { ...p, ...patch } : p))
    );
  }

  function handleSave() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    setSavedAt(`${hh}:${mm}`);
  }

  function handleReset() {
    setPlans(INITIAL_PLANS);
    setSavedAt(null);
  }

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">الخطط والأسعار</h1>
          <p className="admin-page-desc">تعديل أسعار وعدد نقاط خطط Starter وPro وBusiness (محلياً للمعاينة).</p>
        </div>
        <div className="admin-head-actions">
          <button type="button" className="btn btn-ghost btn-sm" onClick={handleReset}>
            إعادة الضبط
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={handleSave}>
            حفظ التعديلات
          </button>
        </div>
      </div>

      <MockBanner />

      {savedAt ? (
        <div className="admin-save-toast" role="status" aria-live="polite">
          تم حفظ القيم محلياً للمعاينة عند {savedAt}.
        </div>
      ) : null}

      <section className="panel-card">
        <div className="table-scroll">
          <table className="data-table data-table-editable">
            <thead>
              <tr>
                <th>الخطة</th>
                <th>الاسم العربي</th>
                <th>شهري (USD)</th>
                <th>سنوي (USD)</th>
                <th>النقاط</th>
                <th>حد المواقع</th>
                <th>حد المسودات</th>
                <th>مميزة</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => (
                <tr key={plan.code}>
                  <td>
                    <strong className="cell-mono" dir="ltr">
                      {PLAN_NAMES[plan.code]}
                    </strong>
                  </td>
                  <td>
                    <input
                      aria-label={`الاسم العربي لخطة ${PLAN_NAMES[plan.code]}`}
                      className="table-input"
                      type="text"
                      value={plan.nameAr}
                      onChange={(e) => updatePlan(plan.code, { nameAr: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`السعر الشهري لخطة ${PLAN_NAMES[plan.code]}`}
                      className="table-input table-input-num"
                      type="number"
                      min={0}
                      dir="ltr"
                      value={plan.priceMonth}
                      onChange={(e) =>
                        updatePlan(plan.code, { priceMonth: Math.max(0, Number(e.target.value) || 0) })
                      }
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`السعر السنوي لخطة ${PLAN_NAMES[plan.code]}`}
                      className="table-input table-input-num"
                      type="number"
                      min={0}
                      dir="ltr"
                      value={plan.priceYear}
                      onChange={(e) =>
                        updatePlan(plan.code, { priceYear: Math.max(0, Number(e.target.value) || 0) })
                      }
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`عدد النقاط لخطة ${PLAN_NAMES[plan.code]}`}
                      className="table-input table-input-num"
                      type="number"
                      min={0}
                      dir="ltr"
                      value={plan.credits}
                      onChange={(e) =>
                        updatePlan(plan.code, { credits: Math.max(0, Number(e.target.value) || 0) })
                      }
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`حد المواقع لخطة ${PLAN_NAMES[plan.code]}`}
                      className="table-input table-input-num"
                      type="number"
                      min={1}
                      dir="ltr"
                      value={plan.sitesLimit}
                      onChange={(e) =>
                        updatePlan(plan.code, { sitesLimit: Math.max(1, Number(e.target.value) || 1) })
                      }
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`حد المسودات لخطة ${PLAN_NAMES[plan.code]}`}
                      className="table-input table-input-num"
                      type="number"
                      min={1}
                      dir="ltr"
                      value={plan.draftsLimit}
                      onChange={(e) =>
                        updatePlan(plan.code, { draftsLimit: Math.max(1, Number(e.target.value) || 1) })
                      }
                    />
                  </td>
                  <td>
                    <label className="table-check">
                      <input
                        type="checkbox"
                        checked={plan.featured}
                        onChange={(e) => updatePlan(plan.code, { featured: e.target.checked })}
                      />
                      <span>{plan.featured ? 'نعم' : 'لا'}</span>
                    </label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function AdminUsage() {
  const maxCredits = Math.max(...MOCK_USAGE_DAYS.map((d) => d.creditsSpent), 1);
  const maxRuns = Math.max(...MOCK_USAGE_DAYS.map((d) => d.runsCount), 1);

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">الاستخدام</h1>
          <p className="admin-page-desc">النقاط المستهلكة والتشغيلات اليومية وأكثر المستخدمين نشاطاً.</p>
        </div>
        <span className="status-pill status-sand">آخر 7 أيام</span>
      </div>

      <MockBanner />

      <div className="usage-grid">
        <section className="panel-card">
          <div className="panel-card-head">
            <h2>النقاط المستهلكة يومياً</h2>
          </div>
          <div className="bar-list">
            {MOCK_USAGE_DAYS.map((d) => (
              <div key={d.date} className="bar-row">
                <span className="bar-label cell-mono" dir="ltr">{d.label}</span>
                <div className="bar-track" aria-hidden="true">
                  <span
                    className="bar-fill bar-fill-clay"
                    style={{ width: `${Math.round((d.creditsSpent / maxCredits) * 100)}%` }}
                  />
                </div>
                <strong className="bar-value">{d.creditsSpent}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-card-head">
            <h2>التشغيلات يومياً</h2>
          </div>
          <div className="bar-list">
            {MOCK_USAGE_DAYS.map((d) => (
              <div key={d.date} className="bar-row">
                <span className="bar-label cell-mono" dir="ltr">{d.label}</span>
                <div className="bar-track" aria-hidden="true">
                  <span
                    className="bar-fill bar-fill-pine"
                    style={{ width: `${Math.round((d.runsCount / maxRuns) * 100)}%` }}
                  />
                </div>
                <strong className="bar-value">{d.runsCount}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="panel-card">
        <div className="panel-card-head">
          <h2>أكثر المستخدمين استهلاكاً</h2>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>المستخدم</th>
                <th>البريد الإلكتروني</th>
                <th>الخطة</th>
                <th>النقاط المستهلكة</th>
                <th>عدد التشغيلات</th>
              </tr>
            </thead>
            <tbody>
              {TOP_USERS.map((u) => (
                <tr key={u.email}>
                  <td><strong>{u.name}</strong></td>
                  <td className="cell-mono" dir="ltr">{u.email}</td>
                  <td><span className="status-pill status-sand">{u.plan}</span></td>
                  <td className="cell-num">{u.creditsSpent}</td>
                  <td className="cell-num">{u.runs}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function AdminSites() {
  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">المواقع</h1>
          <p className="admin-page-desc">جميع المواقع المسجّلة مع نتيجة آخر تحليل وعدد المسودات المعلّقة.</p>
        </div>
        <span className="status-pill status-sand">{MOCK_SITES.length} مواقع</span>
      </div>

      <MockBanner />

      <section className="panel-card">
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>النطاق</th>
                <th>اسم المنتج</th>
                <th>المالك</th>
                <th>درجة التحليل</th>
                <th>مسودات معلّقة</th>
                <th>ترتيب جوجل</th>
                <th>آخر تحديث</th>
              </tr>
            </thead>
            <tbody>
              {MOCK_SITES.map((s) => (
                <tr key={s.id}>
                  <td className="cell-mono" dir="ltr"><strong>{s.domain}</strong></td>
                  <td>{s.productName}</td>
                  <td>
                    <div className="cell-stack">
                      <span>{s.ownerName}</span>
                      <span className="cell-sub cell-mono" dir="ltr">{s.ownerEmail}</span>
                    </div>
                  </td>
                  <td><ScoreBadge score={s.lastScore} /></td>
                  <td className="cell-num">{s.pendingDrafts}</td>
                  <td><span className="status-pill status-warning">{s.rankLabel}</span></td>
                  <td className="cell-mono" dir="ltr">{s.updatedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function AdminActivity() {
  const [filter, setFilter] = useState<'all' | MockActivityRow['category']>('all');

  const rows = useMemo(
    () =>
      filter === 'all'
        ? MOCK_ACTIVITY
        : MOCK_ACTIVITY.filter((r) => r.category === filter),
    [filter]
  );

  return (
    <div className="admin-page">
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">سجل النشاط</h1>
          <p className="admin-page-desc">تسلسل التحليلات والخطط والمسودات والموافقات وإجراءات الإدارة.</p>
        </div>
        <span className="status-pill status-sand">{rows.length} سجل</span>
      </div>

      <MockBanner />

      <section className="panel-card">
        <div className="toolbar-row">
          <div className="filter-group">
            <label htmlFor="admin-activity-filter" className="filter-label">
              تصفية حسب النوع
            </label>
            <select
              id="admin-activity-filter"
              value={filter}
              onChange={(e) =>
                setFilter(e.target.value as 'all' | MockActivityRow['category'])
              }
              className="filter-select"
            >
              <option value="all">الكل</option>
              <option value="analysis">تحليل</option>
              <option value="plan">خطة</option>
              <option value="draft">مسودة</option>
              <option value="approval">موافقة</option>
              <option value="admin">إدارة</option>
            </select>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>الوقت</th>
                <th>المستخدم</th>
                <th>الموقع</th>
                <th>النوع</th>
                <th>الحدث</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const badge = ACTIVITY_LABELS[row.category];
                return (
                  <tr key={row.id}>
                    <td className="cell-mono" dir="ltr">{row.createdAt}</td>
                    <td>
                      <div className="cell-stack">
                        <span>{row.userName}</span>
                        <span className="cell-sub cell-mono" dir="ltr">{row.userEmail}</span>
                      </div>
                    </td>
                    <td className="cell-mono" dir="ltr">{row.siteDomain}</td>
                    <td>
                      <span className={`status-pill ${badge.tone}`}>{badge.label}</span>
                    </td>
                    <td className="cell-message">{row.message}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

const ADMIN_TITLES: Record<string, string> = {
  '/admin': 'الإدارة · نظرة عامة',
  '/admin/users': 'الإدارة · المستخدمون',
  '/admin/plans': 'الإدارة · الخطط والأسعار',
  '/admin/usage': 'الإدارة · الاستخدام',
  '/admin/sites': 'الإدارة · المواقع',
  '/admin/activity': 'الإدارة · سجل النشاط',
};

export default function Admin() {
  const { pathname } = useLocation();
  const normalized = pathname.endsWith('/') && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
  const pageTitle = ADMIN_TITLES[normalized] ?? 'لوحة الإدارة';

  return (
    <Shell variant="admin" title={pageTitle}>
      <Routes>
        <Route index element={<AdminOverview />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="plans" element={<AdminPlans />} />
        <Route path="usage" element={<AdminUsage />} />
        <Route path="sites" element={<AdminSites />} />
        <Route path="activity" element={<AdminActivity />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Shell>
  );
}
