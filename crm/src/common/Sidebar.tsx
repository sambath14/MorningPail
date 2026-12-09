import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  Bike,
  Package,
  Tag,
  CreditCard,
  Headphones,
  Settings,
  LogOut,
  Milk,
  ShoppingBag,
  Repeat,
} from 'lucide-react';
import { ADMIN_USER_KEY, TOKEN_KEY } from '../utils/constants';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/tomorrow-demand', label: "Tomorrow's Demand", icon: ClipboardList },
  { to: '/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/subscriptions', label: 'Subscriptions', icon: Repeat },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/riders', label: 'Riders', icon: Bike },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/offers', label: 'Offers', icon: Tag },
  { to: '/payments', label: 'Payments', icon: CreditCard },
  { to: '/support', label: 'Support', icon: Headphones },
  { to: '/configure', label: 'Configure', icon: Settings },
];

export function Sidebar() {
  const navigate = useNavigate();

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
    navigate('/login', { replace: true });
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r border-border bg-surface">
      <div className="flex h-16 items-center gap-2.5 border-b border-border px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-fresh-blue text-white">
          <Milk className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-bold leading-tight text-ink">MorningPail</p>
          <p className="text-[11px] font-medium text-ink-muted">Operations CRM</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-fresh-blue-soft text-fresh-blue'
                    : 'text-ink-muted hover:bg-surface-low hover:text-ink'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-border p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-error transition hover:bg-error-container/50"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

interface AdminLayoutProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function AdminLayout({ title, subtitle, actions, children }: AdminLayoutProps) {
  const adminEmail = (() => {
    try {
      const raw = localStorage.getItem(ADMIN_USER_KEY);
      if (raw) return JSON.parse(raw).email || 'Admin';
    } catch {
      // ignore
    }
    return 'ops@morningpail.in';
  })();

  return (
    <div className="min-h-screen bg-canvas pl-60">
      <Sidebar />
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-surface/95 px-6 backdrop-blur-xs">
        <div>
          <h1 className="text-lg font-semibold text-ink">{title}</h1>
          {subtitle && <p className="text-xs text-ink-muted">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-3">
          {actions}
          <div className="hidden items-center gap-2 rounded-full border border-border bg-surface-low px-3 py-1.5 text-xs font-medium text-ink-muted sm:flex">
            <span className="h-2 w-2 rounded-full bg-success-bright" />
            <span>{adminEmail}</span>
          </div>
        </div>
      </header>
      <main className="p-6">{children}</main>
    </div>
  );
}
