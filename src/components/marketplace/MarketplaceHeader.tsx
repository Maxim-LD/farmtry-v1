import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Heart,
  LogOut,
  Package,
  Phone,
  Search,
  ShoppingCart,
  Sparkles,
  User,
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
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { cart, wishlistCount } = useCart();
  const { showToast } = useToast();

  const handleSubmit = (e: FormEvent) => {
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
      <div className="bg-[#1e4d2b] text-white">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#a6f872]" />
            <span className="font-bold">Special Offer:</span>
            <span className="font-medium text-emerald-50">
              20% Discount on First Bulk Off-take
            </span>
            <span className="hidden opacity-60 sm:inline">|</span>
            <span className="hidden text-emerald-100 sm:inline">
              Nationwide Delivery Guaranteed
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 font-medium text-emerald-50 md:inline-flex">
              <Phone className="h-3.5 w-3.5" />
              Direct Support: +234 809 409 1115
            </span>
            <span className="rounded-full bg-[#143522] px-2.5 py-0.5 text-[11px] font-semibold text-[#a6f872]">
              DISPATCH ACTIVE
            </span>
          </div>
        </div>
      </div>

      {/* Main Brand + Search + Commerce Bar */}
      <div className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          {/* Logo */}
          <div className="flex items-center justify-between gap-4">
            <Link to="/" className="inline-flex items-center gap-2.5 shrink-0">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-light">
                <BrandLogo size="sm" />
              </span>
              <span className="font-sans text-2xl font-bold tracking-[-0.6px]">
                <span className="text-[#1e4d2b]">Farm</span>
                <span className="text-[#63af32]">try</span>
              </span>
            </Link>

            {/* Mobile quick Cart button */}
            <Link
              to="/cart"
              className="inline-flex items-center gap-2 rounded-xl bg-[#1e4d2b] px-3 py-2 text-xs font-semibold text-white lg:hidden"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>{cart.totalItems}</span>
            </Link>
          </div>

          {/* Search Form */}
          <form
            onSubmit={handleSubmit}
            className="flex flex-1 items-center rounded-xl bg-[#f3f4ef] p-1.5 lg:max-w-[560px]"
          >
            <Search className="ml-2.5 h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder="Search fresh tomatoes, cassava peels, maize..."
              className="w-full bg-transparent px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#1e4d2b] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#163e26] sm:text-sm cursor-pointer"
            >
              <span>Search</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </form>

          {/* Action Quick Bar */}
          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
            {user ? (
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={getDefaultRouteForRole(user.role)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <User className="h-3.5 w-3.5 text-[#1e4d2b]" />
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
                  <User className="h-4 w-4 text-[#1e4d2b]" />
                  <span>Account</span>
                </Link>
                <Link
                  to="/get-started"
                  className="rounded-lg border border-[#1e4d2b]/30 px-3 py-1.5 text-xs font-semibold text-[#1e4d2b] hover:bg-brand-light"
                >
                  Get Started
                </Link>
              </div>
            )}

            <Link
              to="/orders"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[#191c19] hover:bg-slate-100"
            >
              <Package className="h-4 w-4 text-[#1e4d2b]" />
              <span>My Orders</span>
            </Link>

            <Link
              to="/wishlist"
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-[#191c19] hover:bg-slate-100"
            >
              <Heart className="h-4 w-4 text-[#1e4d2b]" />
              <span>Wishlist</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 text-[11px] font-bold text-amber-900">
                {wishlistCount}
              </span>
            </Link>

            <Link
              to="/cart"
              className="hidden items-center gap-2 rounded-xl bg-[#1e4d2b] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#163e26] lg:inline-flex"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>{formatNgn(cart.totalAmount)}</span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#63af32] px-1.5 text-xs font-bold text-[#0f2a1a]">
                {cart.totalItems}
              </span>
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
