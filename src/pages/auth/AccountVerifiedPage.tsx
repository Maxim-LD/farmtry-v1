import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import { PublicIdBadge } from '@/components/ui/Badge';
import { BrandLogo } from '@/components/auth/BrandLogo';
import sparkleGold from '@/assets/auth/sparkle-gold.svg';
import sparkleBottom from '@/assets/auth/sparkle-bottom.svg';
import rosetteCheck from '@/assets/auth/rosette-check.svg';
import type { SessionUser } from '@/types/api';

interface VerifiedLocationState {
  user?: SessionUser;
  role?: 'consumer' | 'buyer' | 'aggregator';
  from?: { pathname?: string; search?: string };
  reason?: string;
}

export function AccountVerifiedPage() {
  const location = useLocation();
  const { user: sessionUser } = useAuth();
  const state = (location.state as VerifiedLocationState | null) ?? {};

  const displayUser = state.user ?? sessionUser;
  const targetRole = state.role;

  const description =
    targetRole === 'aggregator'
      ? 'Welcome to Farmtry. Your Field Aggregator account is verified and ready to log into the portal and complete KYC.'
      : targetRole === 'buyer'
        ? 'Welcome to Farmtry. Your Corporate Buyer account is verified and ready for bulk procurement and matching.'
        : 'Welcome to Farmtry. Your personal buyer account is now active and authenticated for sourcing fresh harvest lots directly from verified farmers nationwide.';

  const redirectPath = state.from?.pathname
    ? `${state.from.pathname}${state.from.search ?? ''}`
    : undefined;
  const ctaPath = sessionUser
    ? redirectPath || getDefaultRouteForRole(sessionUser.role)
    : '/login';
  const ctaLabel = sessionUser
    ? state.from?.pathname === '/checkout'
      ? 'Continue to Checkout & Payment'
      : 'Start Sourcing Fresh Produce'
    : 'Continue to Sign In';

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-deep px-4 py-12">
      <div className="w-full max-w-[672px] overflow-hidden rounded-xl bg-white shadow-[0_20px_25px_-5px_rgba(0,0,0,0.1),0_8px_10px_-6px_rgba(0,0,0,0.1)]">
        {/* Top Decorative Gradient Accent Bar */}
        <div className="h-1.5 w-full bg-gradient-to-r from-brand-primary via-[#fcab28] to-[#bbefc1]" />

        <div className="flex flex-col items-center px-6 py-12 text-center sm:px-12 sm:py-20">
          {/* Brand Lockup */}
          <div className="mb-14 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center">
              <BrandLogo size="md" />
            </div>
            <span className="font-heading text-2xl font-bold tracking-[-0.6px] text-[#191c19]">
              Farmtry
            </span>
          </div>

          {/* Celebration Rosette Badge */}
          <div className="relative mb-8 flex items-center justify-center">
            <div className="absolute h-24 w-24 rounded-full bg-[#bbefc1]/40" />
            <div className="absolute h-20 w-20 rounded-full bg-[#a0d3a6]/50" />
            <img
              src={sparkleGold}
              alt=""
              className="pointer-events-none absolute -top-1 -right-2 h-[18px] w-[18px]"
            />
            <img
              src={sparkleBottom}
              alt=""
              className="pointer-events-none absolute -bottom-1 -left-2 h-[15px] w-[9px]"
            />
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary shadow-md">
              <img src={rosetteCheck} alt="" className="h-7 w-7" />
            </div>
          </div>

          <h1 className="font-heading text-[32px] font-semibold leading-10 tracking-[-0.8px] text-[#191c19]">
            Account Verified!
          </h1>

          {displayUser?.publicId && (
            <div className="mt-3">
              <PublicIdBadge publicId={displayUser.publicId} />
            </div>
          )}

          <p className="mt-3 max-w-[448px] text-base leading-6 text-[#414941]">{description}</p>

          <Link
            to={ctaPath}
            state={!sessionUser && state.from ? { from: state.from, reason: state.reason } : undefined}
            className="mt-8 flex h-12 w-full max-w-[576px] items-center justify-center gap-2 rounded-lg bg-brand-primary px-6 text-sm font-bold tracking-[0.14px] text-white shadow-xs transition-colors hover:bg-[#163e26]"
          >
            <span>{ctaLabel}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
