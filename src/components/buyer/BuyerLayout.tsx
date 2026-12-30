import { useState, type SubmitEvent } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  QrCode,
  Search,
  Sprout,
  Store,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { PublicIdBadge } from '@/components/ui/Badge';
import { BrandLogo } from '@/components/auth/BrandLogo';
import { getDisplayName } from '@/lib/format';

const NAV_ITEMS = [
  { to: '/buyer', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/buyer/listings', label: 'Browse Listings', icon: Search, end: false },
  { to: '/buyer/matches', label: 'My Matches', icon: Heart, end: false },
  { to: '/buyer/enquiries', label: 'My Enquiries', icon: MessageSquare, end: false },
  { to: '/buyer/orders', label: 'Purchase History', icon: ClipboardList, end: false },
  { to: '/buyer/qr-scanner', label: 'QR Scanner', icon: QrCode, end: false },
  { to: '/buyer/profile', label: 'Profile & Settings', icon: User, end: false },
];

export function BuyerLayout() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopOpen, setDesktopOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('farmtry_buyer_sidebar') !== 'closed';
    } catch {
      return true;
    }
  });
  const [searchTerm, setSearchTerm] = useState('');

  const toggleDesktopSidebar = () => {
    setDesktopOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('farmtry_buyer_sidebar', next ? 'open' : 'closed');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const displayName = getDisplayName(user);
  const initials = displayName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleSearch = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const q = searchTerm.trim();
    navigate(q ? `/buyer/listings?search=${encodeURIComponent(q)}` : '/buyer/listings');
  };

  const handleLogout = async () => {
    await logout();
    showToast('Signed out successfully.', 'success');
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-brand-deep px-4 py-5 text-white">
      <div>
        {/* Brand Lockup */}
        <Link
          to="/buyer"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 px-2 pb-6"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white">
            <BrandLogo size="sm" />
          </span>
          <div>
            <p className="font-sans text-xl font-bold leading-5 tracking-[-0.5px]">
              <span className="text-white">Farm</span>
              <span className="text-brand-leaf">try</span>
            </p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-leaf">
              CORPORATE BUYER
            </p>
          </div>
        </Link>

        {/* Nav Links */}
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-primary text-white shadow-2xs'
                      : 'text-emerald-100/80 hover:bg-white/5 hover:text-white'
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

      {/* Bottom Actions & Motto */}
      <div className="space-y-3 border-t border-white/10 pt-4">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-emerald-100/80 hover:bg-white/5 hover:text-white"
        >
          <Store className="h-4 w-4 shrink-0" />
          <span>Public Marketplace</span>
        </Link>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-emerald-100/80 hover:bg-red-500/15 hover:text-red-200 cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Log Out</span>
        </button>

        <div className="flex items-start gap-2 px-3 pt-2 text-[11px] leading-snug">
          <Sprout className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-leaf" />
          <div>
            <p className="font-semibold text-white">Sustainable today.</p>
            <p className="text-brand-leaf">Food secure tomorrow.</p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#fafbf8] text-[#191c19]">
      {/* Desktop Sticky Collapsible Sidebar */}
      {desktopOpen && (
        <aside className="relative hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
          <button
            type="button"
            onClick={toggleDesktopSidebar}
            aria-label="Close sidebar"
            title="Collapse sidebar"
            className="absolute top-4 right-3 z-10 rounded-lg p-1.5 text-emerald-100/80 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          {sidebarContent}
        </aside>
      )}

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="absolute top-4 right-3 rounded-lg p-1.5 text-emerald-100 hover:bg-white/10 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col pb-16 lg:pb-0">
        {/* Top White Utility Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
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

            <form
              onSubmit={handleSearch}
              className="flex w-full max-w-md items-center rounded-full border border-slate-200/70 bg-slate-100/80 px-3.5 py-1.5"
            >
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search for produce, farmers or listings..."
                className="w-full bg-transparent px-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block">
              <PublicIdBadge publicId={user?.publicId} />
            </div>
            <Link to="/buyer/profile" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-deep text-xs font-bold text-white">
                {initials || 'CB'}
              </span>
              <div className="hidden text-left md:block">
                <p className="text-xs font-semibold leading-tight text-slate-900">{displayName}</p>
                <p className="text-[11px] text-slate-500">Corporate Buyer</p>
              </div>
            </Link>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Compact Mobile Bottom Nav */}
      <nav className="fixed right-0 bottom-0 left-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white py-1.5 lg:hidden">
        {[
          { to: '/buyer', label: 'Home', icon: LayoutDashboard, end: true },
          { to: '/buyer/listings', label: 'Browse', icon: Search, end: false },
          { to: '/buyer/matches', label: 'Matches', icon: Heart, end: false },
          { to: '/buyer/qr-scanner', label: 'Scan QR', icon: QrCode, end: false },
          { to: '/buyer/orders', label: 'Orders', icon: ClipboardList, end: false },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-1 text-[10px] font-medium ${
                  isActive ? 'text-brand-primary font-semibold' : 'text-slate-500'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
