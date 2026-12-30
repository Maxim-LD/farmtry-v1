import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Heart,
  LogOut,
  Menu,
  Package,
  Phone,
  Search,
  ShoppingCart,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/auth/BrandLogo';
import { PublicIdBadge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { formatNgn, getDisplayName } from '@/lib/format';

interface MarketplaceHeaderProps {
  initialSearch?: string;
  onSearch?: (query: string) => void;
}

export function MarketplaceHeader({ initialSearch = '', onSearch }: MarketplaceHeaderProps) {
  const [searchValue, setSearchValue] = useState(initialSearch);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { cart, wishlistCount } = useCart();
  const { showToast } = useToast();

  const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = searchValue.trim();
    if (onSearch) {
      onSearch(trimmed);
    } else {
      navigate(trimmed ? `/?search=${encodeURIComponent(trimmed)}` : '/');
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast('Signed out successfully.', 'success');
    navigate('/');
  };

  return (
    <header className="w-full">
      {/* Top Announcement Strip */}
      <div className="bg-brand-primary text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 text-[11px] sm:px-6 sm:text-xs lg:px-8">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#a6f872]" />
            <span className="truncate font-medium text-emerald-50">
              <strong className="font-bold text-white">Special Offer:</strong> 20% Off First Bulk Off-take
            </span>
            <span className="hidden opacity-60 sm:inline">|</span>
            <span className="hidden text-emerald-100 sm:inline">
              Nationwide Delivery Guaranteed
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden items-center gap-1.5 font-medium text-emerald-50 md:inline-flex">
              <Phone className="h-3.5 w-3.5" />
              Direct Support: +234 809 409 1115
            </span>
            <span className="rounded-full bg-[#143522] px-2 py-0.5 text-[10px] font-semibold text-[#a6f872] sm:px-2.5 sm:text-[11px]">
              DISPATCH ACTIVE
            </span>
          </div>
        </div>
      </div>

      {/* Main Brand + Search + Commerce Bar */}
      <div className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8 lg:py-3.5">
          {/* Logo + Mobile Quick Actions */}
          <div className="flex items-center justify-between gap-3">
            <Link to="/" className="inline-flex items-center gap-2.5 shrink-0">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-light">
                <BrandLogo size="sm" />
              </span>
              <span className="font-sans text-xl font-bold tracking-[-0.6px] sm:text-2xl">
                <span className="text-brand-primary">Farm</span>
                <span className="text-brand-leaf">try</span>
              </span>
            </Link>

            <div className="flex items-center gap-2 lg:hidden">
              <Link
                to="/wishlist"
                aria-label="Wishlist"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-brand-primary"
              >
                <Heart className="h-4 w-4" />
                {wishlistCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-brand-deep">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              <Link
                to="/cart"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-primary px-3 text-xs font-semibold text-white"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>{cart.totalItems}</span>
              </Link>

              <button
                type="button"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Search Form */}
          <form
            onSubmit={handleSubmit}
            className="flex flex-1 items-center rounded-xl bg-[#f3f4ef] p-1 sm:p-1.5 lg:max-w-[560px]"
          >
            <Search className="ml-2.5 h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Search tomatoes, cassava peels, maize..."
              className="w-full min-w-0 bg-transparent px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none sm:px-3"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-brand-primary px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#163e26] sm:px-4 sm:text-sm cursor-pointer"
            >
              <span>Search</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          {/* Desktop Action Quick Bar */}
          <div className="hidden items-center justify-end gap-2 lg:flex xl:gap-3">
            {user ? (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={getDefaultRouteForRole(user.role)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <User className="h-3.5 w-3.5 text-brand-primary" />
                  <span className="max-w-[110px] truncate">{getDisplayName(user)}</span>
                  <PublicIdBadge publicId={user.publicId} />
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Log Out"
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-red-600 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Log Out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[#191c19] hover:bg-slate-100"
                >
                  <User className="h-4 w-4 text-brand-primary" />
                  <span>Account</span>
                </Link>
                <Link
                  to="/get-started"
                  className="rounded-lg border border-brand-primary/30 px-3 py-1.5 text-xs font-semibold text-brand-primary hover:bg-brand-light"
                >
                  Get Started
                </Link>
              </div>
            )}

            <Link
              to="/orders"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[#191c19] hover:bg-slate-100"
            >
              <Package className="h-4 w-4 text-brand-primary" />
              <span>My Orders</span>
            </Link>

            <Link
              to="/wishlist"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[#191c19] hover:bg-slate-100"
            >
              <Heart className="h-4 w-4 text-brand-primary" />
              <span>Wishlist</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 text-[11px] font-bold text-amber-900">
                {wishlistCount}
              </span>
            </Link>

            <Link
              to="/cart"
              className="hidden items-center gap-2 rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#163e26] lg:inline-flex"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>{formatNgn(cart.totalAmount)}</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-leaf px-1.5 text-xs font-bold text-brand-deep">
                {cart.totalItems}
              </span>
            </Link>
          </div>

          {/* Mobile Collapsible Drawer */}
          {mobileMenuOpen && (
            <div className="space-y-2 border-t border-slate-100 pt-3 lg:hidden">
              {user ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                  <Link
                    to={getDefaultRouteForRole(user.role)}
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-slate-800"
                  >
                    <User className="h-4 w-4 shrink-0 text-brand-primary" />
                    <span className="truncate">{getDisplayName(user)}</span>
                    <PublicIdBadge publicId={user.publicId} />
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleLogout();
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Log Out</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#191c19]"
                  >
                    <User className="h-4 w-4 text-brand-primary" />
                    <span>Sign In</span>
                  </Link>
                  <Link
                    to="/get-started"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex h-10 items-center justify-center rounded-xl bg-brand-primary text-xs font-semibold text-white"
                  >
                    Get Started
                  </Link>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/orders"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#f3f4ef] text-xs font-semibold text-[#191c19]"
                >
                  <Package className="h-4 w-4 text-brand-primary" />
                  <span>My Orders</span>
                </Link>
                <Link
                  to="/wishlist"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#f3f4ef] text-xs font-semibold text-[#191c19]"
                >
                  <Heart className="h-4 w-4 text-brand-primary" />
                  <span>Wishlist ({wishlistCount})</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
