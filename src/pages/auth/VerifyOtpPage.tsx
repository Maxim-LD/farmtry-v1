import { useEffect, useState, type SubmitEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Info, Mail, MessageSquare, Smartphone, Timer } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { normalizeNigerianPhone } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { OtpInput } from '@/components/auth/OtpInput';
import verifyMailBadge from '@/assets/auth/verify-mail-badge.svg';
import type { SessionUser } from '@/types/api';

interface VerifyLocationState {
  email?: string;
  phone?: string;
  role?: 'consumer' | 'buyer' | 'aggregator';
  from?: { pathname?: string; search?: string };
  reason?: string;
}

const ROLE_PILL_LABEL: Record<string, string> = {
  consumer: 'Consumer Account • Personal & Retail Sourcing',
  buyer: 'Corporate Buyer • Enterprise Procurement',
  aggregator: 'Field Aggregator • Farm & Waste Verification',
};

export function VerifyOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const { syncGuestData } = useCart();
  const { showToast } = useToast();
  const state = (location.state as VerifyLocationState | null) ?? {};

  const [email, setEmail] = useState(state.email ?? '');
  const [phone, setPhone] = useState(state.phone ?? '');
  const [isEditingContact, setIsEditingContact] = useState(!state.email && !state.phone);
  const [code, setCode] = useState('');
  const [countdown, setCountdown] = useState(60);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (countdown <= 0) return;
    const id = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [countdown]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const buildIdentityPayload = () => {
    const normalizedPhone = normalizeNigerianPhone(phone);
    const trimmedEmail = email.trim().toLowerCase();
    return {
      email: trimmedEmail || undefined,
      phone: normalizedPhone || undefined,
    };
  };

  const handleVerify = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const identity = buildIdentityPayload();
    if (!identity.email && !identity.phone) {
      setErrorMessage('Please enter your email or phone number to verify.');
      setIsEditingContact(true);
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      setErrorMessage('Please enter the complete 6-digit verification code.');
      return;
    }

    setIsVerifying(true);
    try {
      const res = await api.post<{ user?: SessionUser } | SessionUser>('/auth/verify-otp', {
        ...identity,
        code,
      });
      const verifiedUser =
        (res.data && 'user' in res.data ? res.data.user : res.data) as SessionUser | undefined;
      let synced = { cartSynced: 0, wishlistSynced: 0 };
      if (verifiedUser?.id) {
        setUser(verifiedUser);
        synced = await syncGuestData(verifiedUser);
      }
      if (synced.cartSynced > 0 || synced.wishlistSynced > 0) {
        showToast('Account verified and saved items carried over!', 'success');
      } else {
        showToast('Account verified successfully!', 'success');
      }
      navigate('/account-verified', {
        replace: true,
        state: {
          user: verifiedUser,
          role: state.role,
          from: state.from,
          reason: state.reason,
        },
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Verification failed. Please check the code and try again.');
      }
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0 || isResending) return;
    setErrorMessage(null);

    const identity = buildIdentityPayload();
    if (!identity.email && !identity.phone) {
      setErrorMessage('Please provide your email or phone number first.');
      setIsEditingContact(true);
      return;
    }

    setIsResending(true);
    try {
      await api.post('/auth/resend-otp', identity);
      setCountdown(60);
      showToast('A new 6-digit verification code has been sent.', 'success');
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Could not resend verification code. Please try again.');
      }
    } finally {
      setIsResending(false);
    }
  };

  const roleBadge =
    ROLE_PILL_LABEL[state.role ?? 'consumer'] ?? ROLE_PILL_LABEL.consumer;

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-brand-deep">
      {/* Ambient blurs matching Figma */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <div className="h-[600px] w-[600px] rounded-full bg-brand-primary/20 blur-[60px]" />
        <div className="h-[450px] w-[450px] rounded-full bg-[#fcab28]/10 blur-[45px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 mx-auto w-full max-w-6xl px-6 py-6 sm:px-10">
        <Link
          to="/get-started"
          className="inline-flex items-center gap-2 text-sm font-medium text-emerald-100/80 transition-colors hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back</span>
        </Link>
      </header>

      {/* Centered Card */}
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-12">
        <div className="w-full max-w-[560px] rounded-xl bg-white p-6 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)] sm:p-10">
          <div className="flex flex-col items-center text-center">
            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-xl bg-[#023616] shadow-[0_0_0_4px_rgba(187,239,193,0.2),0_4px_6px_-1px_rgba(0,0,0,0.1)]">
              <img src={verifyMailBadge} alt="" className="h-6 w-7" />
            </div>

            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#bbefc1]/40 px-3 py-1 text-xs font-medium text-[#00210b]">
              <span className="h-2 w-2 rounded-full bg-[#023616]" />
              <span>{roleBadge}</span>
            </div>

            <h1 className="font-heading text-2xl font-semibold tracking-[-0.6px] text-[#191c19]">
              Verify Your Account
            </h1>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-[#414941] sm:text-base">
              We sent a 6-digit confirmation code to safeguard your harvest orders and wallet setup.
            </p>
          </div>

          {/* Contact Summary Box */}
          <div className="mt-5 rounded-lg bg-[#f3f4ef] p-3.5">
            {isEditingContact ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#191c19]">
                    Account Email (Primary) &amp; Phone
                  </span>
                  {(email || phone) && (
                    <button
                      type="button"
                      onClick={() => setIsEditingContact(false)}
                      className="text-xs font-semibold text-[#023616] hover:underline cursor-pointer"
                    >
                      Done
                    </button>
                  )}
                </div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Registered email (e.g. you@email.com)"
                  className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#023616] focus:outline-none"
                />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone number (optional)"
                  className="h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-xs text-slate-900 focus:border-[#023616] focus:outline-none"
                />
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#edeee9] text-[#023616]">
                    {email ? <Mail className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 text-left">
                    <p className="truncate text-sm font-semibold text-[#191c19]">
                      {email || phone}
                    </p>
                    <p className="truncate text-xs font-medium text-[#414941]">
                      {email && phone
                        ? `also linked to ${phone}`
                        : email
                          ? 'Check your email inbox or spam folder'
                          : 'and your registered email address'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditingContact(true)}
                  className="shrink-0 rounded px-2.5 py-1.5 text-xs font-semibold text-[#023616] hover:bg-white/60 cursor-pointer"
                >
                  Edit
                </button>
              </div>
            )}
          </div>

          <form onSubmit={handleVerify} className="mt-7 space-y-5" noValidate>
            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
              >
                {errorMessage}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-sm font-semibold text-[#191c19]">
                  Enter 6-digit verification code
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#414941]">
                  <Timer className="h-3.5 w-3.5" />
                  <span>{formatTimer(countdown)}</span>
                </span>
              </div>

              <OtpInput value={code} onChange={setCode} variant="verify" disabled={isVerifying} />
            </div>

            <div className="flex items-center justify-between px-1 text-xs">
              <span className="font-medium text-[#414941]">Didn&apos;t receive the email?</span>
              <button
                type="button"
                onClick={handleResend}
                disabled={countdown > 0 || isResending}
                className="inline-flex items-center gap-1.5 font-semibold text-[#023616] hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>
                  {isResending
                    ? 'Sending...'
                    : countdown > 0
                      ? `Resend Code (${formatTimer(countdown)})`
                      : 'Resend Code'}
                </span>
              </button>
            </div>

            <div className="flex items-start gap-2.5 rounded-lg bg-[#edeee9] p-3.5 text-xs sm:text-sm text-[#414941]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#023616]" />
              <p className="leading-5">
                Check your inbox (and spam/promotions folder) if the email doesn&apos;t arrive within
                a minute. Keep this window open while verifying.
              </p>
            </div>

            <button
              type="submit"
              disabled={isVerifying}
              className="flex h-14 w-full items-center justify-center rounded-xl bg-[#023616] px-6 font-heading text-base font-semibold text-white shadow-lg transition-colors hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {isVerifying ? 'Verifying...' : 'Verify'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
