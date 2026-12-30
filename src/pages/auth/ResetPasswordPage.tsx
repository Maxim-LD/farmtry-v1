import { useEffect, useState, type SubmitEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { normalizeNigerianPhone } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';
import { OtpInput } from '@/components/auth/OtpInput';
import { BrandLogo } from '@/components/auth/BrandLogo';

interface ResetLocationState {
  method?: 'email' | 'sms';
  email?: string;
  phone?: string;
}

const PASSWORD_TIPS = [
  'Minimum 8 characters',
  'Alphanumeric & special symbols',
  'Multi-device session revocation',
  'Biometric & passkey support',
];

export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const state = (location.state as ResetLocationState | null) ?? {};

  const [identityInput, setIdentityInput] = useState(state.email || state.phone || '');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [countdown, setCountdown] = useState(state.email || state.phone ? 45 : 0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const id = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [countdown]);

  const hasMin8 = newPassword.length >= 8;
  const hasNumber = /\d/.test(newPassword);
  const hasSpecial = /[^A-Za-z0-9]/.test(newPassword);
  const passedChecks = [hasMin8, hasNumber, hasSpecial].filter(Boolean).length;

  const strengthLabel =
    newPassword.length === 0
      ? '—'
      : passedChecks === 3
        ? 'Strong'
        : passedChecks === 2
          ? 'Medium'
          : 'Weak';

  const strengthColor =
    passedChecks === 3
      ? 'text-[#2a663b]'
      : passedChecks === 2
        ? 'text-amber-600'
        : 'text-red-600';

  const passwordsMatch = Boolean(newPassword) && newPassword === confirmPassword;

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const buildIdentityPayload = () => {
    const trimmed = identityInput.trim();
    if (!trimmed) return {};
    if (trimmed.includes('@')) {
      return { email: trimmed.toLowerCase() };
    }
    return { phone: normalizeNigerianPhone(trimmed) };
  };

  const handleResend = async () => {
    if (countdown > 0 || isResending) return;
    const identity = buildIdentityPayload();
    if (!identity.email && !identity.phone) {
      setErrorMessage('Enter your registered email or phone number to resend the code.');
      return;
    }

    setIsResending(true);
    setErrorMessage(null);
    try {
      await api.post('/auth/forgot-password', identity);
      setCountdown(60);
      showToast('A fresh 6-digit recovery code was sent.', 'success');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to resend recovery code.');
      }
    } finally {
      setIsResending(false);
    }
  };

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const identity = buildIdentityPayload();
    if (!identity.email && !identity.phone) {
      setErrorMessage('Please provide the registered email or phone number.');
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setErrorMessage('Please enter the 6-digit verification code.');
      return;
    }
    if (!hasMin8) {
      setErrorMessage('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('/auth/reset-password', {
        ...identity,
        code,
        newPassword,
      });
      showToast('Password updated! Please sign in with your new password.', 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to reset password right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf7f3] p-4 sm:p-8">
      <div className="grid w-full max-w-[1360px] overflow-hidden rounded-3xl border border-slate-200/70 bg-white shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)] lg:grid-cols-12">
        {/* Left Branded Panel */}
        <aside className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-b from-brand-deep via-[#133522] to-brand-deep p-8 text-white sm:p-14 lg:col-span-5">
          <div className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-[#2a663b]/20 blur-2xl" />
          <div className="pointer-events-none absolute -right-20 top-1/3 h-80 w-80 rounded-full bg-[#439c5e]/15 blur-2xl" />

          <div className="relative space-y-8">
            <Link to="/" className="inline-flex items-center gap-3.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white">
                <BrandLogo size="sm" />
              </div>
              <div>
                <p className="font-sans text-2xl font-bold leading-7 tracking-[-0.6px] text-white">
                  Farmtry
                </p>
                <p className="text-xs font-medium uppercase tracking-[0.3px] text-[#34d399]">
                  SECURITY PORTAL
                </p>
              </div>
            </Link>

            <div className="space-y-4 pt-2">
              <h1 className="font-sans text-3xl font-bold leading-tight tracking-[-0.9px] text-white sm:text-4xl sm:leading-10">
                Set a new
                <span className="block text-[#34d399]">secure password.</span>
              </h1>
              <p className="max-w-md text-base leading-6 text-slate-300">
                Protect your agricultural trade transactions, orders, and company profile with an
                enterprise-grade passphrase.
              </p>
            </div>

            <ul className="space-y-3.5">
              {PASSWORD_TIPS.map((tip) => (
                <li key={tip} className="flex items-center gap-3 text-sm text-emerald-100">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald-400/40 bg-brand-primary/80 text-[#34d399] shadow-2xs">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        {/* Right Form Panel */}
        <section className="flex flex-col justify-between bg-white p-7 sm:p-14 lg:col-span-7">
          <div className="space-y-8">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 transition-colors hover:text-slate-900"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Login</span>
            </Link>

            <div className="space-y-2">
              <h2 className="font-sans text-3xl font-bold tracking-[-0.75px] text-slate-900">
                Reset Password
              </h2>
              <p className="max-w-[512px] text-sm leading-relaxed text-slate-500">
                {state.email || state.phone ? (
                  <>
                    Enter the 6-digit verification code sent to{' '}
                    <span className="font-bold text-slate-700">{state.email || state.phone}</span>{' '}
                    and choose your new password.
                  </>
                ) : (
                  'Enter your registered email or phone number, the 6-digit verification code, and choose your new password.'
                )}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6" noValidate>
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {errorMessage}
                </div>
              )}

              {!state.email && !state.phone && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="resetIdentity"
                    className="block text-xs font-bold uppercase tracking-[0.6px] text-slate-700"
                  >
                    Email or Phone Number
                  </label>
                  <input
                    id="resetIdentity"
                    type="text"
                    value={identityInput}
                    onChange={(e) => setIdentityInput(e.target.value)}
                    placeholder="you@company.com or 08160542190"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                  />
                </div>
              )}

              {/* 6-Digit OTP Block */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-[0.6px] text-slate-700">
                    VERIFICATION CODE (6 DIGITS)
                  </span>
                  {countdown > 0 ? (
                    <span className="text-xs text-slate-500">
                      Resend code in{' '}
                      <span className="font-bold text-brand-primary">{formatTimer(countdown)}</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResend}
                      disabled={isResending}
                      className="text-xs font-bold text-brand-primary hover:underline cursor-pointer"
                    >
                      {isResending ? 'Sending...' : 'Resend code'}
                    </button>
                  )}
                </div>

                <OtpInput value={code} onChange={setCode} variant="reset" disabled={isSubmitting} />

                <p className="text-xs text-slate-400">
                  Didn&apos;t receive it? Check your spam folder or verify your registered email
                  address.
                </p>
              </div>

              {/* New Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="newPassword"
                  className="block text-xs font-bold uppercase tracking-[0.6px] text-slate-700"
                >
                  NEW PASSWORD
                </label>
                <div className="relative">
                  <input
                    id="newPassword"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-4 pr-11 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                <div className="flex items-center justify-between pt-1.5 text-xs font-bold">
                  <span className="text-slate-600">Password Strength:</span>
                  <span className={strengthColor}>{strengthLabel}</span>
                </div>

                <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs ${
                      hasMin8 ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>At least 8 chars</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs ${
                      hasNumber ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Contains a number</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs ${
                      hasSpecial ? 'text-emerald-700' : 'text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Special symbol</span>
                  </span>
                </div>
              </div>

              {/* Confirm New Password */}
              <div className="space-y-1.5 pb-1">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="confirmNewPassword"
                    className="block text-xs font-bold uppercase tracking-[0.6px] text-slate-700"
                  >
                    CONFIRM NEW PASSWORD
                  </label>
                  {passwordsMatch && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
                      <Check className="h-3.5 w-3.5" />
                      <span>Passwords match</span>
                    </span>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="confirmNewPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-4 pr-11 text-sm text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex h-13 w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-6 text-base font-bold text-white shadow-md transition-colors hover:bg-[#163e26] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                <span>{isSubmitting ? 'Updating...' : 'Update Password & Sign In'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          <div className="mt-8 flex flex-col gap-2 border-t border-slate-100 pt-6 text-xs sm:flex-row sm:items-center sm:justify-between">
            <p className="text-slate-500">
              Need direct assistance?{' '}
              <a
                href="mailto:farmtry@gmail.com"
                className="font-bold text-brand-primary underline"
              >
                Contact Farmtry Security Team
              </a>
            </p>
            <p className="text-[11px] text-slate-400">
              Protected by enterprise-grade 256-bit encryption.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
