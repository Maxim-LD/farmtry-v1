import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { CheckCircle2, QrCode, ShieldCheck, Sprout, Wallet } from 'lucide-react';
import catCassava from '@/assets/marketplace/cat-cassava.png';
import catVegetables from '@/assets/marketplace/cat-vegetables.png';
import { BrandLogo } from '@/components/auth/BrandLogo';
import { Button } from '@/components/ui/Button';
import { normalizeUserRole, useAuth } from '@/context/AuthContext';

interface OnboardingSlide {
  badge: string;
  title: string;
  description: string;
  image: string;
  highlight: string;
}

const SLIDES: OnboardingSlide[] = [
  {
    badge: 'Field Intake',
    title: 'Log produce from the field, instantly',
    description:
      'Capture weight, GPS coordinates, and produce photos in under 2 minutes — even on slow rural connections.',
    image: catVegetables,
    highlight: 'Fresh Produce • 100% Instant Cash Settlement',
  },
  {
    badge: 'Transparent Payouts',
    title: 'Real Payouts, tracked every step',
    description:
      'Fresh produce earns 100% cash. Agro-waste logs credit 70% Cash + 30% Agri-Wallet voucher automatically on admin verification.',
    image: catCassava,
    highlight: '3.5% Aggregator Commission Tracked Live',
  },
  {
    badge: 'Traceable Handover',
    title: 'QR tickets keep collections on track',
    description:
      'Every logged batch generates a shareable QR ticket for corporate buyers and logistics drivers — zero paperwork needed.',
    image: catVegetables,
    highlight: 'Scan & Settle via Verified Gate GRN',
  },
];

export function AggregatorWelcomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stepIndex, setStepIndex] = useState(0);

  if (user && normalizeUserRole(user.role) === 'AGGREGATOR') {
    return <Navigate to="/aggregator" replace />;
  }

  const current = SLIDES[stepIndex];
  const isLast = stepIndex === SLIDES.length - 1;

  const handleNext = () => {
    if (!isLast) {
      setStepIndex((i) => i + 1);
      return;
    }
    navigate('/get-started?role=aggregator');
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FBF9F1] p-4 sm:p-6">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200/80 bg-[#FBF9F1] shadow-xl sm:bg-white sm:p-8">
        <div className="p-6 sm:p-0">
          {/* Top Brand + Skip */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <BrandLogo size="md" />
              <div>
                <p className="font-heading text-base font-bold leading-none text-brand-primary">
                  FarmTry
                </p>
                <p className="mt-0.5 text-[10px] font-medium text-slate-500">
                  Connecting Farms to Value
                </p>
              </div>
            </div>

            {!isLast && (
              <Link
                to="/login"
                className="text-xs font-semibold text-slate-500 transition-colors hover:text-brand-primary"
              >
                Skip
              </Link>
            )}
          </div>

          {/* Slide Visual Card */}
          <div className="relative mt-6 overflow-hidden rounded-3xl border border-brand-leaf/20 bg-brand-light">
            <img
              src={current.image}
              alt={current.title}
              className="h-64 w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-brand-deep/85 via-brand-deep/20 to-transparent" />

            <div className="absolute right-4 bottom-4 left-4 text-white">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold backdrop-blur-sm">
                {stepIndex === 0 && <Sprout className="h-3.5 w-3.5 text-brand-gold" />}
                {stepIndex === 1 && <Wallet className="h-3.5 w-3.5 text-brand-gold" />}
                {stepIndex === 2 && <QrCode className="h-3.5 w-3.5 text-brand-gold" />}
                {current.badge}
              </span>
              <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-100">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-leaf" />
                {current.highlight}
              </p>
            </div>
          </div>

          {/* Copy */}
          <div className="mt-6 text-left">
            <h1 className="font-heading text-2xl font-bold leading-tight text-brand-primary">
              {current.title}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{current.description}</p>
          </div>

          {/* Dots */}
          <div className="mt-6 flex items-center justify-center gap-2">
            {SLIDES.map((s, idx) => (
              <button
                key={s.badge}
                type="button"
                aria-label={`Slide ${idx + 1}`}
                onClick={() => setStepIndex(idx)}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === stepIndex ? 'w-6 bg-brand-primary' : 'w-2 bg-slate-300'
                }`}
              />
            ))}
          </div>

          {/* Actions */}
          <div className="mt-6 space-y-3">
            <Button
              variant="primary"
              fullWidth
              onClick={handleNext}
              className="h-12 rounded-full bg-brand-primary text-white hover:bg-brand-deep"
            >
              {isLast ? 'Create Account' : 'Next'}
            </Button>

            <p className="text-center text-xs text-slate-500">
              Have an account already?{' '}
              <Link to="/login" className="font-semibold text-brand-gold hover:underline">
                Login
              </Link>
            </p>
          </div>

          <div className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-leaf" />
            <span>Authorized Field Aggregator Portal</span>
          </div>
        </div>
      </div>
    </div>
  );
}
