import { Navigate, Route, Routes } from 'react-router-dom';
import { Protected } from './components/Shell';
import Admin from './pages/Admin';
import Audit from './pages/Audit';
import Auth from './pages/Auth';
import Autopilot from './pages/Autopilot';
import Billing from './pages/Billing';
import DraftsHub from './pages/DraftsHub';
import Growth from './pages/Growth';
import Landing from './pages/Landing';
import Overview from './pages/Overview';
import Plans from './pages/Plans';
import Pricing from './pages/Pricing';
import Settings from './pages/Settings';
import SiteDetail from './pages/SiteDetail';
import Sites from './pages/Sites';
import Tools from './pages/Tools';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/audit" element={<Audit />} />
      <Route path="/tools" element={<Tools />} />
      <Route path="/login" element={<Auth mode="login" />} />
      <Route path="/signup" element={<Auth mode="signup" />} />
      <Route path="/forgot" element={<Auth mode="forgot" />} />

      <Route
        path="/app"
        element={
          <Protected>
            <Overview />
          </Protected>
        }
      />
      <Route
        path="/app/autopilot"
        element={
          <Protected>
            <Autopilot />
          </Protected>
        }
      />
      <Route
        path="/app/sites"
        element={
          <Protected>
            <Sites />
          </Protected>
        }
      />
      <Route
        path="/app/sites/:id"
        element={
          <Protected>
            <SiteDetail />
          </Protected>
        }
      />
      <Route path="/app/plan" element={<Navigate to="/app/plans" replace />} />
      <Route
        path="/app/plans"
        element={
          <Protected>
            <Plans />
          </Protected>
        }
      />
      <Route
        path="/app/drafts"
        element={
          <Protected>
            <DraftsHub mode="drafts" />
          </Protected>
        }
      />
      <Route
        path="/app/approvals"
        element={
          <Protected>
            <DraftsHub mode="approvals" />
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
        path="/app/billing"
        element={
          <Protected>
            <Billing />
          </Protected>
        }
      />
      <Route
        path="/app/settings"
        element={
          <Protected>
            <Settings />
          </Protected>
        }
      />
      <Route
        path="/app/*"
        element={<Navigate to="/app" replace />}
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
