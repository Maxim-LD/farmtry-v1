import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { normalizeNigerianPhone } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';
import { BrandLogo } from '@/components/auth/BrandLogo';

type AccountTab = 'consumer' | 'buyer' | 'aggregator';

const TAB_CONFIG: Record<
  AccountTab,
  { label: string; alertText: string; endpoint: string }
> = {
  consumer: {
    label: 'Consumer',
    alertText: 'Ordering farm harvests for personal, family, or retail consumption.',
    endpoint: '/auth/consumer/register',
  },
  buyer: {
    label: 'Corporate Buyer',
    alertText:
      'Bulk agricultural procurement for food processors, feed mills, restaurants, and exporters.',
    endpoint: '/buyer/register',
  },
  aggregator: {
    label: 'Aggregator',
    alertText:
      'Field verification agents onboarding farmers, logging produce/waste, and issuing QR tickets.',
    endpoint: '/auth/aggregator/register',
  },
};

function parseInitialTab(param: string | null): AccountTab {
  if (param === 'buyer' || param === 'aggregator' || param === 'consumer') {
    return param;
  }
  return 'consumer';
}

const NIGERIA_ZONES = [
  'Oyo / Oke Ogun',
  'Ibadan Central',
  'Lagos',
  'Ogun',
  'Kano',
  'Kaduna',
  'Kwara',
  'Enugu',
  'Abuja (FCT)',
  'Rivers',
];

export function GetStartedPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

  const navState =
    (location.state as { from?: { pathname?: string; search?: string }; reason?: string } | null) ??
    null;
  const isCheckoutRedirect =
    navState?.reason === 'checkout' || navState?.from?.pathname === '/checkout';

  const [activeTab, setActiveTab] = useState<AccountTab>(() =>
    parseInitialTab(searchParams.get('role')),
  );
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [zoneChoice, setZoneChoice] = useState(NIGERIA_ZONES[0]);
  const [customZone, setCustomZone] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleTabChange = (tab: AccountTab) => {
    setActiveTab(tab);
    setErrorMessage(null);
    setSearchParams({ role: tab }, { replace: true });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!firstName.trim() || !lastName.trim()) {
      setErrorMessage('First name and last name are required.');
      return;
    }
    if (activeTab === 'buyer' && organizationName.trim().length < 2) {
      setErrorMessage('Organization name must be at least 2 characters.');
      return;
    }
    if (!email.trim()) {
      setErrorMessage('Email address is required.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters.');
      return;
    }
    if (!agreedTerms) {
      setErrorMessage('Please accept the Terms and Conditions and Privacy Policy to continue.');
      return;
    }

    const resolvedZone = (zoneChoice === '__custom__' ? customZone : zoneChoice).trim();
    if (activeTab === 'aggregator' && resolvedZone.length < 2) {
      setErrorMessage('Please select or enter your operational Zone / State.');
      return;
    }

    const normalizedPhone = normalizeNigerianPhone(phone);
    if (normalizedPhone && !/^(?:\+234|234|0)[789][01]\d{8}$/.test(normalizedPhone)) {
      setErrorMessage('Please enter a valid Nigerian phone number (e.g. 08160542190).');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: Record<string, string | undefined> = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: normalizedPhone || undefined,
      };
      if (activeTab === 'buyer') {
        payload.organizationName = organizationName.trim();
        if (resolvedZone.length >= 2) payload.zone = resolvedZone;
      }
      if (activeTab === 'aggregator') {
        payload.zone = resolvedZone;
      }

      await api.post(TAB_CONFIG[activeTab].endpoint, payload);
      showToast('Account created! Enter the 6-digit verification code sent to you.', 'success');
      navigate('/verify-otp', {
        state: {
          email: email.trim().toLowerCase(),
          phone: normalizedPhone || undefined,
          role: activeTab,
          from: navState?.from,
          reason: navState?.reason,
        },
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        const detailMsg = err.details?.map((d) => d.message).join(' ');
        setErrorMessage(detailMsg || err.message);
      } else {
        setErrorMessage('Unable to create your account right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0f2a1a] px-4 py-10">
      <div className="w-full max-w-[520px] rounded-2xl border border-slate-100 bg-white p-6 shadow-sm sm:p-10">
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <Link to="/" className="mb-3 flex flex-col items-center gap-2">
            <div className="flex h-12 w-12 items-center justify-center">
              <BrandLogo size="md" />
            </div>
            <span className="font-sans text-xl font-bold tracking-[-0.5px] text-[#1e4d2b]">
              FARMTRY
            </span>
          </Link>
          <h1 className="font-sans text-[26px] font-bold leading-8 tracking-[-0.65px] text-slate-900">
            Create Your Account
          </h1>
          <p className="mt-1 text-sm text-slate-500">Let&apos;s get started</p>
        </div>

        {/* Role Tabs */}
        <div
          role="tablist"
          aria-label="Account Types"
          className="mt-6 grid grid-cols-3 gap-1 rounded-xl border border-slate-200/70 bg-slate-100/80 p-1.5"
        >
          {(Object.keys(TAB_CONFIG) as AccountTab[]).map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(tab)}
                className={`rounded-lg px-2 py-2.5 text-center text-xs sm:text-sm transition-all cursor-pointer ${
                  isActive
                    ? 'bg-white font-semibold text-slate-900 shadow-xs'
                    : 'font-medium text-slate-500 hover:text-slate-700'
                }`}
              >
                {TAB_CONFIG[tab].label}
              </button>
            );
          })}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {isCheckoutRedirect && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium leading-4 text-emerald-900">
              Create an account to complete payment for your saved items. Your guest cart and
              wishlist will carry over automatically after verification.
            </div>
          )}

          <div className="rounded-lg border border-[#1e4d2b]/10 bg-[#eaf3eb] p-3 text-xs font-medium leading-4 text-[#1e4d2b]">
            {TAB_CONFIG[activeTab].alertText}
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {errorMessage}
            </div>
          )}

          {/* First & Last Name */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="firstName" className="block text-sm font-medium text-slate-700">
                First Name
              </label>
              <input
                id="firstName"
                type="text"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Enter your first name"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1e4d2b] focus:outline-none focus:ring-2 focus:ring-[#1e4d2b]/15"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="lastName" className="block text-sm font-medium text-slate-700">
                Last Name
              </label>
              <input
                id="lastName"
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Enter your last name"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1e4d2b] focus:outline-none focus:ring-2 focus:ring-[#1e4d2b]/15"
              />
            </div>
          </div>

          {/* Conditional Organization Name for Corporate Buyer */}
          {activeTab === 'buyer' && (
            <div className="space-y-1.5">
              <label
                htmlFor="organizationName"
                className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
              >
                Organization Name
              </label>
              <input
                id="organizationName"
                type="text"
                autoComplete="organization"
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="Enter your company or organization name"
                className="h-11 w-full rounded-lg border border-[#dce4db] bg-white px-4 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1e4d2b] focus:outline-none focus:ring-2 focus:ring-[#1e4d2b]/15"
              />
            </div>
          )}

          {/* Operational Zone / LGA for Aggregator & Corporate Buyer */}
          {(activeTab === 'aggregator' || activeTab === 'buyer') && (
            <div className="space-y-2">
              <label
                htmlFor="operationalZone"
                className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
              >
                Operational Zone / State
              </label>
              <select
                id="operationalZone"
                value={zoneChoice}
                onChange={(e) => setZoneChoice(e.target.value)}
                className="h-11 w-full rounded-lg border border-[#dce4db] bg-white px-4 text-[13px] text-slate-900 focus:border-[#1e4d2b] focus:outline-none focus:ring-2 focus:ring-[#1e4d2b]/15"
              >
                {NIGERIA_ZONES.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
                <option value="__custom__">Other (Enter custom zone / LGA)</option>
              </select>

              {zoneChoice === '__custom__' && (
                <input
                  type="text"
                  value={customZone}
                  onChange={(e) => setCustomZone(e.target.value)}
                  placeholder="e.g. Ogbomosho North, Oyo"
                  className="h-11 w-full rounded-lg border border-[#dce4db] bg-white px-4 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1e4d2b] focus:outline-none focus:ring-2 focus:ring-[#1e4d2b]/15"
                />
              )}
            </div>
          )}

          {/* Email */}
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="h-11 w-full rounded-lg border border-[#dce4db] bg-white px-4 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1e4d2b] focus:outline-none focus:ring-2 focus:ring-[#1e4d2b]/15"
            />
          </div>

          {/* Phone Number */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="phone"
                className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
              >
                PHONE NUMBER
              </label>
              <span className="text-[11px] font-medium text-slate-400">Nigerian (+234)</span>
            </div>
            <input
              id="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08160542190"
              className="h-11 w-full rounded-lg border border-[#dce4db] bg-white px-4 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1e4d2b] focus:outline-none focus:ring-2 focus:ring-[#1e4d2b]/15"
            />
          </div>

          {/* Password */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
              >
                PASSWORD
              </label>
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="text-xs font-semibold text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? 'Hide Password' : 'Show Password'}
              </button>
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="h-11 w-full rounded-lg border border-[#dce4db] bg-white pl-4 pr-11 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-[#1e4d2b] focus:outline-none focus:ring-2 focus:ring-[#1e4d2b]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Terms */}
          <div className="space-y-1.5 pt-1 pb-2">
            <p className="text-[13px] font-medium text-slate-700">
              Do you agree to our Terms and Conditions?
            </p>
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={agreedTerms}
                onChange={(e) => setAgreedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1e4d2b] focus:ring-[#1e4d2b] cursor-pointer"
              />
              <span>
                I have read and agree to the{' '}
                <span className="font-semibold text-[#1e4d2b]">Terms and Conditions</span> and{' '}
                <span className="font-semibold text-[#1e4d2b]">Privacy Policy</span>.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#1e4d2b] px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#163e26] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            <span>{isSubmitting ? 'Creating account...' : 'Continue'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-500">
          Already have an account?{' '}
          <Link
            to="/login"
            state={navState ?? undefined}
            className="font-semibold text-[#1e4d2b] hover:underline"
          >
            Log In
          </Link>
        </p>
      </div>
    </div>
  );
}
