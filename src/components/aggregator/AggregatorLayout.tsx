import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Banknote,
  ClipboardCheck,
  Handshake,
  Home,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  PlusCircle,
  Sparkles,
  Sprout,
  User,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/auth/BrandLogo';
import { PublicIdBadge } from '@/components/ui/Badge';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { getDisplayName } from '@/lib/format';
import type { AggregatorStatusData } from '@/types/api';

const DESKTOP_NAV = [
  { to: '/aggregator', label: 'Home', icon: Home, end: true },
  { to: '/aggregator/verifications', label: 'Verifications', icon: ClipboardCheck, end: true },
  { to: '/aggregator/verifications/new', label: 'Log Harvest / Waste', icon: PlusCircle },
  { to: '/aggregator/farmers', label: 'Registered Farmers', icon: Sprout },
  { to: '/aggregator/matches', label: 'Buyer Matches', icon: Handshake },
  { to: '/aggregator/enquiries', label: 'Buyer Enquiries', icon: MessageSquare },
  { to: '/aggregator/promotions', label: 'Promotions', icon: Sparkles },
  { to: '/aggregator/earnings', label: 'Earnings', icon: Banknote },
  { to: '/aggregator/profile', label: 'Profile & KYC', icon: User },
];

const MOBILE_BOTTOM_NAV = [
  { to: '/aggregator', label: 'Home', icon: Home, end: true },
  { to: '/aggregator/verifications', label: 'Verifications', icon: ClipboardCheck, end: true },
  { to: '/aggregator/matches', label: 'Matches', icon: Handshake },
  { to: '/aggregator/earnings', label: 'Earnings', icon: Banknote },
  { to: '/aggregator/profile', label: 'Profile', icon: User },
];

export function AggregatorLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [kycStatus, setKycStatus] = useState<string>('pending');
  const [isCheckingKyc, setIsCheckingKyc] = useState<boolean>(true);
  const [desktopOpen, setDesktopOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('farmtry_agg_sidebar') !== 'closed';
    } catch {
      return true;
    }
  });

  const refreshKycStatus = useCallback(async () => {
    try {
      const res = await api.get<AggregatorStatusData>('/aggregator/status');
      setKycStatus((res.data.kycStatus || 'pending').toLowerCase());
    } catch {
      // Keep current status on transient error
    } finally {
      setIsCheckingKyc(false);
    }
  }, []);

  useEffect(() => {
    void refreshKycStatus();
  }, [refreshKycStatus]);

  const isKycApproved = kycStatus.toLowerCase() === 'approved';
  const isRouteLocked = (to: string) =>
    !isCheckingKyc && !isKycApproved && to !== '/aggregator' && to !== '/aggregator/profile';

  const toggleDesktopSidebar = () => {
    setDesktopOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('farmtry_agg_sidebar', next ? 'open' : 'closed');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const renderSidebarBody = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between bg-white px-4 py-5">
      <div>
        <div className="flex items-center justify-between px-2 pb-4">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="md" />
            <div>
              <p className="font-heading text-base font-bold text-slate-900">Farmtry</p>
              <p className="text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
                Field Aggregator
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => (isMobile ? setMobileDrawerOpen(false) : toggleDesktopSidebar())}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-5 rounded-xl border border-slate-100 bg-[#F9FAF6] p-3">
          <p className="text-xs font-semibold text-slate-900">{getDisplayName(user)}</p>
          <div className="mt-1.5">
            <PublicIdBadge publicId={user?.publicId} />
          </div>
        </div>

        <nav className="space-y-1" aria-label="Aggregator Navigation">
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon;
            if (isRouteLocked(item.to)) {
              return (
                <div
                  key={item.to}
                  title="Complete KYC verification to unlock"
                  className="flex cursor-not-allowed items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-400 opacity-65"
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                </div>
              );
            }
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => {
                  if (isMobile) setMobileDrawerOpen(false);
                }}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-primary text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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

      <button
        type="button"
        onClick={handleLogout}
        className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 cursor-pointer"
      >
        <LogOut className="h-4 w-4 shrink-0" />
        <span>Log Out</span>
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F9FAF6] text-slate-900 lg:flex">
      {/* Desktop Collapsible Left Sidebar */}
      {desktopOpen && (
        <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:border-r lg:border-slate-200 lg:bg-white">
          <div className="sticky top-0 h-screen overflow-y-auto">{renderSidebarBody(false)}</div>
        </aside>
      )}

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Aggregator Navigation Drawer"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-2xl">
            {renderSidebarBody(true)}
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={toggleDesktopSidebar}
              aria-label={desktopOpen ? 'Close navigation sidebar' : 'Open navigation sidebar'}
              title={desktopOpen ? 'Collapse navigation' : 'Expand navigation'}
              className="hidden rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 lg:inline-flex cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="font-heading text-sm font-bold text-brand-primary">
              Field Aggregator Portal
            </span>
          </div>

          <PublicIdBadge publicId={user?.publicId} />
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-4 pb-28 sm:px-6 lg:py-8 lg:pb-12">
          <Outlet context={{ kycStatus, isKycApproved, isCheckingKyc, refreshKycStatus }} />
        </main>
      </div>

      {/* Mobile Fixed 5-Tab Bottom Bar matching Figma */}
      <nav
        aria-label="Mobile Aggregator Navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-[#ECEEE9]/95 px-2 py-2 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around gap-1">
          {MOBILE_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            if (isRouteLocked(item.to)) {
              return (
                <button
                  key={item.to}
                  type="button"
                  disabled
                  title="Complete KYC verification to unlock"
                  className="flex cursor-not-allowed flex-col items-center justify-center rounded-full px-3 py-1.5 text-[10px] font-semibold text-slate-400 opacity-60"
                >
                  <Lock className="h-4 w-4" />
                  <span className="mt-0.5 leading-none">{item.label}</span>
                </button>
              );
            }
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center rounded-full px-3 py-1.5 text-[10px] font-semibold transition-colors ${
                    isActive
                      ? 'bg-brand-primary text-white shadow-xs'
                      : 'text-slate-600 hover:text-brand-primary'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span className="mt-0.5 leading-none">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
