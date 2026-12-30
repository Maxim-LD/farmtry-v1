import { useState, type SubmitEvent } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  GitCompareArrows,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Scale,
  Search,
  ShieldCheck,
  Sparkles,
  Sprout,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/auth/BrandLogo';
import { PublicIdBadge } from '@/components/ui/Badge';
import { useAuth } from '@/context/AuthContext';
import { getDisplayName } from '@/lib/format';

interface AdminNavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/farmers', label: 'Farmers', icon: Sprout },
  { to: '/admin/verifications', label: 'Verifications', icon: ShieldCheck },
  { to: '/admin/invites', label: 'Aggregator Invites', icon: KeyRound },
  { to: '/admin/promotions', label: 'Promotions', icon: Sparkles },
  { to: '/admin/transactions', label: 'Transactions', icon: Receipt },
  { to: '/admin/matches', label: 'Matching Engine', icon: GitCompareArrows },
  { to: '/admin/disputes', label: 'Disputes', icon: Scale },
  { to: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('farmtry_admin_sidebar') !== 'closed';
    } catch {
      return true;
    }
  });
  const [searchInput, setSearchInput] = useState('');

  const toggleDesktopSidebar = () => {
    setDesktopOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('farmtry_admin_sidebar', next ? 'open' : 'closed');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const displayName = getDisplayName(user);
  const roleLabel = (user?.role ?? 'ADMIN').replace(/_/g, ' ');

  const handleGlobalSearch = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    setDrawerOpen(false);
    if (!trimmed) {
      navigate('/admin/users');
      return;
    }
    navigate(`/admin/users?q=${encodeURIComponent(trimmed)}`);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login', { replace: true });
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 pb-6">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="md" />
            <div>
              <p className="font-heading text-base font-bold leading-tight text-slate-900">Farmtry</p>
              <p className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
                Admin Console
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              if (window.innerWidth >= 1024) toggleDesktopSidebar();
            }}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1" aria-label="Admin Navigation">
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors ${
                    isActive
                      ? 'bg-[#164225] font-medium text-white shadow-xs'
                      : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 pt-4">
        <div className="rounded-xl border border-brand-leaf/30 bg-brand-light p-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-leaf opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand-leaf" />
            </span>
            <p className="text-xs font-semibold text-[#164225]">Engine Live v2.4</p>
          </div>
          <p className="mt-1 text-[11px] text-slate-600">Core Settlement Active</p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-red-50 hover:border-red-200 hover:text-red-700 cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Log Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F9F4] text-slate-900 lg:flex">
      {/* Desktop Left Sidebar */}
      {desktopOpen && (
        <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:border-r lg:border-slate-200 lg:bg-white">
          <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
        </aside>
      )}

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin Navigation Drawer"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={toggleDesktopSidebar}
              aria-label={desktopOpen ? 'Close navigation sidebar' : 'Open navigation sidebar'}
              title={desktopOpen ? 'Collapse navigation' : 'Expand navigation'}
              className="hidden rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:inline-flex cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleGlobalSearch} className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search users, farmers, or Public IDs..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#164225] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#164225]/15"
              />
            </form>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden sm:block">
              <PublicIdBadge publicId={user?.publicId} />
            </div>
            <span className="hidden rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-slate-700 uppercase md:inline-flex">
              {roleLabel}
            </span>
            <div className="flex items-center gap-2.5 pl-1">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#164225] text-xs font-semibold text-white">
                {getInitials(displayName)}
              </div>
              <div className="hidden text-left xl:block">
                <p className="text-sm font-semibold leading-tight text-slate-900">{displayName}</p>
                <p className="text-xs text-slate-500">{user?.email ?? user?.phone ?? 'Administrator'}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
