import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Shell, { Protected } from './components/Shell';
import Admin from './pages/Admin';
import Audit from './pages/Audit';
import Auth from './pages/Auth';
import Growth from './pages/Growth';
import Landing from './pages/Landing';
import Plans from './pages/Plans';
import Pricing from './pages/Pricing';
import Sites from './pages/Sites';

const APP_SECTIONS: Record<string, { title: string; desc: string }> = {
  '/app': {
    title: 'نظرة عامة',
    desc: 'ملخص مواقعك وآخر درجة تحليل والمهام المفتوحة وأحدث النشاط. ترتيب جوجل والظهور الذكي: لسه ما اتقاسش.',
  },
  '/app/sites': {
    title: 'المواقع',
    desc: 'أضف موقعك وتفاصيل المنتج والمنافسين والجمهور لبدء التحليل وبناء خطة الصفحات.',
  },
  '/app/plan': {
    title: 'الخطة',
    desc: 'خطة الصفحات ذات نية الشراء: المقارنات، البدائل، حالات الاستخدام، التكاملات، والأسئلة الشائعة.',
  },
  '/app/drafts': {
    title: 'المسودات',
    desc: 'مسودات عربية منظّمة بعناوين H1/H2 وجداول مقارنة وعلامات [أكّد هنا ...] بدلاً من الأرقام المختلقة.',
  },
  '/app/approvals': {
    title: 'الموافقات',
    desc: 'كل مسودة تبقى قيد الانتظار حتى توافق عليها أو ترفضها؛ لا يُصدَّر أو يُنشر شيء بدون اعتمادك.',
  },
  '/app/billing': {
    title: 'الرصيد والخطة',
    desc: 'راجع خطتك الحالية ورصيد النقاط وسجل الاستخدام. الترقية متاحة بالتواصل المباشر في هذه المرحلة.',
  },
  '/app/settings': {
    title: 'الإعدادات',
    desc: 'إدارة الاسم وكلمة المرور واللغة وحذف الحساب.',
  },
};

function AppWorkspace() {
  const { pathname } = useLocation();
  const normalized = pathname.endsWith('/') && pathname.length > 1 ? pathname.slice(0, -1) : pathname;
  const section = APP_SECTIONS[normalized] ?? APP_SECTIONS['/app'];

  return (
    <Shell variant="app" title={section.title}>
      <section className="panel-card workspace-stub">
        <div className="workspace-stub-head">
          <h1>{section.title}</h1>
          <span className="status-pill status-sand">وضع المعاينة المحلي</span>
        </div>
        <p>{section.desc}</p>
        <div className="workspace-stub-note">
          <span className="status-pill status-warning">لسه ما اتقاسش</span>
          <span>
            هذه الشاشة داخل هيكل التطبيق المحمي. البيانات الفعلية ستظهر هنا فور ربط مزوّد البيانات.
          </span>
        </div>
      </section>
    </Shell>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/audit" element={<Audit />} />
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/signup" element={<Auth mode="signup" />} />
      <Route path="/forgot" element={<Auth mode="forgot" />} />
      <Route
        path="/app/sites"
        element={
          <Protected>
            <Sites />
          </Protected>
        }
      />
      <Route
        path="/app/plans"
        element={
          <Protected>
            <Plans />
          </Protected>
        }
      />
      <Route
        path="/app/growth"
        element={
          <Protected>
            <Growth />
          </Protected>
        }
      />
      <Route
        path="/app/*"
        element={
          <Protected>
            <AppWorkspace />
          </Protected>
        }
      />
      <Route
        path="/admin/*"
        element={
          <Protected requireAdmin>
            <Admin />
          </Protected>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
