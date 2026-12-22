import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import {
  Link,
  NavLink,
  Navigate,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { auth, useSession, type PlanCode, type SessionUser } from '../lib/provider';

export type ShellVariant = 'app' | 'admin';

export type ShellNavItem = {
  to: string;
  label: string;
  end?: boolean;
  icon: ReactNode;
};

const PLAN_LABELS: Record<PlanCode, string> = {
  starter: 'Starter',
  pro: 'Pro',
  business: 'Business',
};

export function BrandMark() {
  return (
    <svg
      width="26"
      height="26"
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

/* Inline SVG icons (16-20px, currentColor, no emoji) */
function IconHome() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5L12 3L21 10.5" />
      <path d="M5.5 9.5V20H18.5V9.5" />
      <path d="M9.5 20V14H14.5V20" />
    </svg>
  );
}

function IconGlobe() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12H21" />
      <path d="M12 3C14.5 5.6 15.8 8.8 15.8 12C15.8 15.2 14.5 18.4 12 21C9.5 18.4 8.2 15.2 8.2 12C8.2 8.8 9.5 5.6 12 3Z" />
    </svg>
  );
}

function IconPlan() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3V7" />
      <path d="M16 3V7" />
      <path d="M4 10H20" />
      <path d="M8.5 14H12" />
      <path d="M8.5 17H15.5" />
    </svg>
  );
}



function IconCredits() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 10H21" />
      <path d="M7 14.5H11" />
    </svg>
  );
}

function IconSettings() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15A1.65 1.65 0 0 0 19.7 16.8L19.8 16.9A2 2 0 1 1 17 19.7L16.9 19.6A1.65 1.65 0 0 0 15.1 19.3A1.65 1.65 0 0 0 14 20.8V21A2 2 0 1 1 10 21V20.9A1.65 1.65 0 0 0 8.9 19.4A1.65 1.65 0 0 0 7.1 19.7L7 19.8A2 2 0 1 1 4.2 17L4.3 16.9A1.65 1.65 0 0 0 4.6 15.1A1.65 1.65 0 0 0 3.1 14H3A2 2 0 1 1 3 10H3.1A1.65 1.65 0 0 0 4.6 8.9A1.65 1.65 0 0 0 4.3 7.1L4.2 7A2 2 0 1 1 7 4.2L7.1 4.3A1.65 1.65 0 0 0 8.9 4.6H9A1.65 1.65 0 0 0 10 3.1V3A2 2 0 1 1 14 3V3.1A1.65 1.65 0 0 0 15.1 4.6A1.65 1.65 0 0 0 16.9 4.3L17 4.2A2 2 0 1 1 19.8 7L19.7 7.1A1.65 1.65 0 0 0 19.4 8.9V9A1.65 1.65 0 0 0 20.9 10H21A2 2 0 1 1 21 14H20.9A1.65 1.65 0 0 0 19.4 15Z" />
    </svg>
  );
}

function IconUsers() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 19C3 15.8 5.7 13.5 9 13.5C12.3 13.5 15 15.8 15 19" />
      <path d="M16 11.5A3 3 0 1 0 16 5.5" />
      <path d="M21 19C21 16.4 19.3 14.3 16.8 13.8" />
    </svg>
  );
}

function IconTags() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.5 13.4L13.4 20.5A2 2 0 0 1 10.6 20.5L3.5 13.4V3.5H13.4L20.5 10.6A2 2 0 0 1 20.5 13.4Z" />
      <circle cx="8.5" cy="8.5" r="1.4" />
    </svg>
  );
}

function IconUsage() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20H20" />
      <path d="M7 20V13" />
      <path d="M12 20V7" />
      <path d="M17 20V10" />
    </svg>
  );
}

function IconActivity() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12H7L10 5L14 19L17 12H21" />
    </svg>
  );
}

function IconAudit() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20L16.3 16.3" />
      <path d="M8.5 11.2L10.3 13L13.8 9.2" />
    </svg>
  );
}

function IconMenu() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7H20" />
      <path d="M4 12H20" />
      <path d="M4 17H20" />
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

function IconChevronDown() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9L12 15L18 9" />
    </svg>
  );
}

function IconCoin() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V16.5" />
      <path d="M9.5 10C9.5 8.9 10.6 8.3 12 8.3C13.4 8.3 14.5 8.9 14.5 10C14.5 11.1 13.4 11.7 12 12C10.6 12.3 9.5 12.9 9.5 14C9.5 15.1 10.6 15.7 12 15.7C13.4 15.7 14.5 15.1 14.5 14" />
    </svg>
  );
}

function IconShield() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3L5 6V11.5C5 16 8 19.5 12 21C16 19.5 19 16 19 11.5V6L12 3Z" />
      <path d="M9 12.2L11 14.2L15.2 10" />
    </svg>
  );
}

function IconLogout() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 4H5A2 2 0 0 0 3 6V18A2 2 0 0 0 5 20H10" />
      <path d="M15 8L20 12L15 16" />
      <path d="M20 12H9" />
    </svg>
  );
}

function IconSwitch() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 9H18L14 5" />
      <path d="M20 15H6L10 19" />
    </svg>
  );
}

function IconDrafts() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H7A2 2 0 0 0 5 5V19A2 2 0 0 0 7 21H17A2 2 0 0 0 19 19V8Z" />
      <path d="M14 3V8H19" />
      <path d="M9 13H15" />
      <path d="M9 17H13" />
    </svg>
  );
}

function IconCheckCircle() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M8.5 12.2L10.8 14.5L15.8 9.5" />
    </svg>
  );
}

function IconTools() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.7 6.3A1 1 0 0 0 14.7 7.7L16.3 9.3A1 1 0 0 0 17.7 9.3L21.2 5.8A5.5 5.5 0 0 1 13.7 13.3L6.6 20.4A2 2 0 0 1 3.8 17.6L10.9 10.5A5.5 5.5 0 0 1 18.4 3L14.7 6.3Z" />
    </svg>
  );
}

function IconBolt() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 2L4 14H12L11 22L20 10H12L13 2Z" />
    </svg>
  );
}

export const APP_NAV_ITEMS: ShellNavItem[] = [
  { to: '/app', label: 'نظرة عامة', end: true, icon: <IconHome /> },
  { to: '/app/autopilot', label: 'الطيار الآلي', icon: <IconBolt /> },
  { to: '/app/sites', label: 'المواقع', icon: <IconGlobe /> },
  { to: '/app/plans', label: 'الخطة', icon: <IconPlan /> },
  { to: '/app/drafts', label: 'المسودات', icon: <IconDrafts /> },
  { to: '/app/approvals', label: 'الموافقات', icon: <IconCheckCircle /> },
  { to: '/audit', label: 'فحص الموقع', icon: <IconAudit /> },
  { to: '/tools', label: 'أدوات GEO', icon: <IconTools /> },
  { to: '/app/growth', label: 'مركز النمو', icon: <IconUsage /> },
  { to: '/app/billing', label: 'الرصيد', icon: <IconCredits /> },
  { to: '/app/settings', label: 'الإعدادات', icon: <IconSettings /> },
];

export const ADMIN_NAV_ITEMS: ShellNavItem[] = [
  { to: '/admin', label: 'نظرة عامة', end: true, icon: <IconHome /> },
  { to: '/admin/users', label: 'المستخدمون', icon: <IconUsers /> },
  { to: '/admin/plans', label: 'الخطط والأسعار', icon: <IconTags /> },
  { to: '/admin/usage', label: 'الاستخدام', icon: <IconUsage /> },
  { to: '/admin/sites', label: 'المواقع', icon: <IconGlobe /> },
  { to: '/admin/activity', label: 'سجل النشاط', icon: <IconActivity /> },
];

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'س';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0].slice(0, 1)}${parts[1].slice(0, 1)}`.toUpperCase();
}

export type ProtectedProps = {
  children: ReactNode;
  requireAdmin?: boolean;
};

export function Protected({ children, requireAdmin = false }: ProtectedProps) {
  const { user, loading } = useSession();
  const location = useLocation();

  if (loading) {
    return (
      <div className="guard-screen" role="status" aria-live="polite">
        <div className="guard-card">
          <span className="guard-spinner" aria-hidden="true" />
          <p className="guard-title">جارٍ التحقق من الجلسة...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  if (requireAdmin && user.role !== 'admin') {
    return (
      <div className="guard-screen">
        <section className="guard-card guard-card-denied" aria-labelledby="denied-title">
          <div className="guard-icon-denied">
            <IconShield />
          </div>
          <h1 id="denied-title" className="guard-heading">
            هذه الصفحة مخصصة للمشرفين فقط
          </h1>
          <p className="guard-desc">
            حسابك الحالي (<span dir="ltr">{user.email}</span>) بصلاحية مستخدم عادي ولا يملك صلاحية الوصول إلى لوحة الإدارة.
          </p>
          <p className="guard-note">
            في الوضع التجريبي المحلي يحصل أول حساب يتم إنشاؤه على صلاحية المشرف. التحقق الفعلي من الصلاحية يتم أيضاً على الخادم عند ربط قاعدة البيانات.
          </p>
          <div className="guard-actions">
            <Link to="/app" className="btn btn-primary">
              العودة إلى لوحة التطبيق
            </Link>
            <Link to="/" className="btn btn-ghost">
              الصفحة الرئيسية
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return <>{children}</>;
}

type SidebarBodyProps = {
  variant: ShellVariant;
  items: ShellNavItem[];
  user: SessionUser | null;
  onNavigate?: () => void;
  onClose?: () => void;
  closeButtonRef?: React.RefObject<HTMLButtonElement>;
};

function SidebarBody({
  variant,
  items,
  user,
  onNavigate,
  onClose,
  closeButtonRef,
}: SidebarBodyProps) {
  const isAdmin = variant === 'admin';
  const navLabel = isAdmin ? 'قائمة لوحة الإدارة' : 'قائمة التطبيق';

  return (
    <div className="shell-sidebar-inner">
      <div className="shell-sidebar-brand">
        <Link
          to={isAdmin ? '/admin' : '/app'}
          className="brand-link"
          onClick={onNavigate}
        >
          <BrandMark />
          <span className="brand-name">
            صدارة <span className="brand-name-latin">SEO</span>
          </span>
        </Link>

        {isAdmin ? (
          <span className="status-pill status-clay shell-mode-badge">الإدارة</span>
        ) : null}

        {onClose ? (
          <button
            ref={closeButtonRef}
            type="button"
            className="shell-icon-btn shell-drawer-close"
            onClick={onClose}
            aria-label="إغلاق القائمة"
          >
            <IconClose />
          </button>
        ) : null}
      </div>

      <nav className="shell-nav" aria-label={navLabel}>
        <ul className="shell-nav-list">
          {items.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  isActive ? 'shell-nav-link shell-nav-link-active' : 'shell-nav-link'
                }
                onClick={onNavigate}
              >
                <span className="shell-nav-icon">{item.icon}</span>
                <span className="shell-nav-label">{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="shell-sidebar-footer">
        {isAdmin ? (
          <Link to="/app" className="shell-switch-link" onClick={onNavigate}>
            <IconSwitch />
            <span>العودة إلى التطبيق</span>
          </Link>
        ) : user?.role === 'admin' ? (
          <Link to="/admin" className="shell-switch-link" onClick={onNavigate}>
            <IconShield />
            <span>لوحة الإدارة</span>
          </Link>
        ) : null}

        <div className="shell-sidebar-meta">
          <span className="shell-sidebar-meta-label">
            {isAdmin ? 'بيئة إدارة محلية (معاينة)' : 'وضع المعاينة المحلي'}
          </span>
          <span className="shell-sidebar-meta-sub">
            الترتيب والظهور: لسه ما اتقاسش
          </span>
        </div>
      </div>
    </div>
  );
}

export type ShellProps = {
  variant?: ShellVariant;
  title?: string;
  navItems?: ShellNavItem[];
  children: ReactNode;
};

export default function Shell({
  variant = 'app',
  title,
  navItems,
  children,
}: ShellProps) {
  const { user } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const drawerId = useId();
  const menuId = useId();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const menuWrapRef = useRef<HTMLDivElement>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement>(null);
  const drawerCloseRef = useRef<HTMLButtonElement>(null);
  const prevDrawerOpenRef = useRef(false);

  const items = navItems ?? (variant === 'admin' ? ADMIN_NAV_ITEMS : APP_NAV_ITEMS);
  const isAdmin = variant === 'admin';
  const defaultTitle = isAdmin ? 'لوحة الإدارة' : 'صدارة SEO';
  const credits = user?.credits ?? 0;

  // Close drawer and user menu on navigation.
  useEffect(() => {
    setDrawerOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  // Manage mobile drawer keyboard dismissal, body scroll lock, and focus return.
  useEffect(() => {
    if (drawerOpen) {
      prevDrawerOpenRef.current = true;
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const timer = window.setTimeout(() => {
        drawerCloseRef.current?.focus();
      }, 20);

      const handleKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
          setDrawerOpen(false);
        }
      };

      const handleResize = () => {
        if (window.innerWidth >= 1024) {
          setDrawerOpen(false);
        }
      };

      document.addEventListener('keydown', handleKeyDown);
      window.addEventListener('resize', handleResize);

      return () => {
        window.clearTimeout(timer);
        document.body.style.overflow = previousOverflow;
        document.removeEventListener('keydown', handleKeyDown);
        window.removeEventListener('resize', handleResize);
      };
    }

    if (prevDrawerOpenRef.current) {
      prevDrawerOpenRef.current = false;
      drawerTriggerRef.current?.focus();
    }
    return undefined;
  }, [drawerOpen]);

  // Close user account menu on outside click or Escape.
  useEffect(() => {
    if (!menuOpen) return undefined;

    const handlePointerDown = (event: MouseEvent) => {
      if (
        menuWrapRef.current &&
        !menuWrapRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  function handleMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const focusables = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')
    );
    if (focusables.length === 0) return;

    event.preventDefault();
    const currentIndex = focusables.indexOf(document.activeElement as HTMLElement);
    const nextIndex =
      event.key === 'ArrowDown'
        ? (currentIndex + 1) % focusables.length
        : (currentIndex - 1 + focusables.length) % focusables.length;
    focusables[nextIndex]?.focus();
  }

  async function handleSignOut() {
    setMenuOpen(false);
    setDrawerOpen(false);
    await auth.signOut();
    navigate('/login', { replace: true });
  }

  const displayName = user?.name ?? 'مستخدم';
  const displayEmail = user?.email ?? '';
  const planLabel = user ? PLAN_LABELS[user.planCode] : 'Starter';

  return (
    <div className="shell-root">
      <a href="#shell-content" className="shell-skip-link">
        تخطي إلى المحتوى
      </a>

      {/* Fixed 240px desktop sidebar (>= 1024px) */}
      <aside className="shell-sidebar" aria-label={isAdmin ? 'شريط الإدارة الجانبي' : 'الشريط الجانبي'}>
        <SidebarBody variant={variant} items={items} user={user} />
      </aside>

      {/* Mobile drawer (< 1024px) */}
      <div
        className={drawerOpen ? 'shell-drawer-backdrop shell-drawer-backdrop-open' : 'shell-drawer-backdrop'}
        aria-hidden={!drawerOpen}
        onClick={() => setDrawerOpen(false)}
      />
      <aside
        id={drawerId}
        className={drawerOpen ? 'shell-drawer shell-drawer-open' : 'shell-drawer'}
        aria-label={isAdmin ? 'قائمة لوحة الإدارة للجوال' : 'قائمة التطبيق للجوال'}
        aria-hidden={!drawerOpen}
      >
        <SidebarBody
          variant={variant}
          items={items}
          user={user}
          onNavigate={() => setDrawerOpen(false)}
          onClose={() => setDrawerOpen(false)}
          closeButtonRef={drawerCloseRef}
        />
      </aside>

      <div className="shell-workspace">
        <header className="shell-header">
          <div className="shell-header-start">
            <button
              ref={drawerTriggerRef}
              type="button"
              className="shell-icon-btn shell-menu-trigger"
              onClick={() => setDrawerOpen(true)}
              aria-label="فتح القائمة"
              aria-expanded={drawerOpen}
              aria-controls={drawerId}
            >
              <IconMenu />
            </button>

            <div className="shell-header-title-wrap">
              <p className="shell-header-title">{title ?? defaultTitle}</p>
              {isAdmin ? (
                <span className="status-pill status-clay shell-header-admin-pill">
                  صلاحية مشرف
                </span>
              ) : null}
            </div>
          </div>

          <div className="shell-header-end">
            <Link
              to={isAdmin ? '/admin/usage' : '/app/billing'}
              className="credit-pill"
              aria-label={`الرصيد المتاح: ${credits} نقطة`}
            >
              <IconCoin />
              <span className="credit-pill-value">{credits}</span>
              <span className="credit-pill-label">نقطة</span>
            </Link>

            <div className="user-menu" ref={menuWrapRef}>
              <button
                ref={menuButtonRef}
                type="button"
                className="user-menu-trigger"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-controls={menuId}
              >
                <span className="user-avatar" aria-hidden="true">
                  {getInitials(displayName)}
                </span>
                <span className="user-menu-meta">
                  <span className="user-menu-name">{displayName}</span>
                  <span className="user-menu-plan">
                    {user?.role === 'admin' ? 'مشرف' : planLabel}
                  </span>
                </span>
                <span className={menuOpen ? 'user-menu-chevron user-menu-chevron-open' : 'user-menu-chevron'}>
                  <IconChevronDown />
                </span>
              </button>

              {menuOpen ? (
                <div
                  id={menuId}
                  className="user-menu-popover"
                  role="menu"
                  aria-label="قائمة الحساب"
                  onKeyDown={handleMenuKeyDown}
                >
                  <div className="user-menu-header">
                    <strong>{displayName}</strong>
                    {displayEmail ? (
                      <span dir="ltr" className="user-menu-email">
                        {displayEmail}
                      </span>
                    ) : null}
                    <div className="user-menu-badges">
                      <span className="status-pill status-sand">{planLabel}</span>
                      <span
                        className={
                          user?.role === 'admin'
                            ? 'status-pill status-clay'
                            : 'status-pill status-success'
                        }
                      >
                        {user?.role === 'admin' ? 'مشرف' : 'مستخدم'}
                      </span>
                    </div>
                  </div>

                  <div className="user-menu-group">
                    <Link
                      to="/app/billing"
                      className="user-menu-item"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                    >
                      <IconCredits />
                      <span>الرصيد والخطة</span>
                    </Link>
                    <Link
                      to="/app/settings"
                      className="user-menu-item"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                    >
                      <IconSettings />
                      <span>الإعدادات</span>
                    </Link>
                    {isAdmin ? (
                      <Link
                        to="/app"
                        className="user-menu-item"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                      >
                        <IconSwitch />
                        <span>لوحة التطبيق</span>
                      </Link>
                    ) : user?.role === 'admin' ? (
                      <Link
                        to="/admin"
                        className="user-menu-item"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                      >
                        <IconShield />
                        <span>لوحة الإدارة</span>
                      </Link>
                    ) : null}
                  </div>

                  <div className="user-menu-divider" role="separator" />

                  <button
                    type="button"
                    className="user-menu-item user-menu-item-danger"
                    role="menuitem"
                    onClick={handleSignOut}
                  >
                    <IconLogout />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main id="shell-content" className="shell-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
