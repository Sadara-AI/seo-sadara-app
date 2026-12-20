import { Navigate, Route, Routes } from 'react-router-dom';
import Auth from './pages/Auth';
import Landing from './pages/Landing';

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
      <Route path="/" element={<Landing />} />
      <Route path="/pricing" element={<RouteStub title="الخطط والأسعار" />} />
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/signup" element={<Auth mode="signup" />} />
      <Route path="/forgot" element={<Auth mode="forgot" />} />
      <Route path="/app/*" element={<RouteStub title="لوحة التطبيق" />} />
      <Route path="/admin/*" element={<RouteStub title="لوحة الإدارة" />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
