import { Navigate, Route, Routes } from 'react-router-dom';

function RouteStub({ title }: { title: string }) {
  return (
    <main className="placeholder-page">
      <h1>{title}</h1>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RouteStub title="صدارة SEO" />} />
      <Route path="/pricing" element={<RouteStub title="الخطط والأسعار" />} />
      <Route path="/login" element={<RouteStub title="تسجيل الدخول" />} />
      <Route path="/signup" element={<RouteStub title="إنشاء حساب" />} />
      <Route path="/forgot" element={<RouteStub title="استعادة كلمة المرور" />} />
      <Route path="/app/*" element={<RouteStub title="لوحة التطبيق" />} />
      <Route path="/admin/*" element={<RouteStub title="لوحة الإدارة" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
