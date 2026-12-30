import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { normalizeNigerianPhone } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';
import { BrandLogo } from '@/components/auth/BrandLogo';

type RecoveryMethod = 'email' | 'sms';

const SECURITY_FEATURES = [
  'Two-Factor Verification',
  'Encrypted Recovery Tokens',
  'Instant SMS & Email Alerts',
  'Zero-Downtime Reconnection',
];

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [method, setMethod] = useState<RecoveryMethod>('sms');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim().toLowerCase();
    const normalizedPhone = normalizeNigerianPhone(phone);

    if (method === 'email') {
      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        setErrorMessage('Please enter a valid registered email address.');
        return;
      }
    } else {
      if (!/^(?:\+234|234|0)[789][01]\d{8}$/.test(normalizedPhone)) {
        setErrorMessage('Please enter a valid Nigerian phone number (e.g. 08160542190).');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const payload =
        method === 'email' ? { email: trimmedEmail } : { phone: normalizedPhone };
      await api.post('/auth/forgot-password', payload);
      showToast('Recovery code sent! Check your inbox or SMS.', 'success');
      navigate('/reset-password', {
        state: {
          method,
          email: method === 'email' ? trimmedEmail : undefined,
          phone: method === 'sms' ? normalizedPhone : undefined,
        },
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to send recovery code right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf7f3] p-4 sm:p-8">
      <div className="grid w-full max-w-[1360px] overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)] lg:grid-cols-12">
        {/* Left Branded Column */}
        <aside className="relative flex flex-col justify-between overflow-hidden bg-[#12361e] p-8 text-white sm:p-14 lg:col-span-5">
          <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#4ade80]/10 blur-3xl" />
          <div className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 rounded-full bg-brand-primary/40 blur-3xl" />

          <div className="relative space-y-8">
            <Link to="/" className="inline-flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white">
                <BrandLogo size="sm" />
              </div>
              <div>
                <p className="font-sans text-xl font-bold leading-6 tracking-[-0.5px] text-white">
                  Farmtry
                </p>
                <p className="text-[11px] font-medium uppercase tracking-[0.275px] text-emerald-300/85">
                  ACCOUNT SECURITY
                </p>
              </div>
            </Link>

            <div className="space-y-3.5 pt-2">
              <h1 className="font-sans text-3xl font-bold leading-tight text-white sm:text-[40px] sm:leading-[47.2px]">
                Account Recovery &amp;
                <span className="block text-[#34d399]">Access Security.</span>
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-emerald-100/80">
                Protecting enterprise buyers and administrative accounts across our unified
                agricultural supply chain ecosystem.
              </p>
            </div>

            <ul className="space-y-3.5">
              {SECURITY_FEATURES.map((feature) => (
                <li key={feature} className="flex items-center gap-3 text-sm font-medium text-emerald-50/90">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-950/60 text-[#34d399]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mt-10 flex items-center gap-2 text-xs tracking-[0.3px] text-emerald-300/80">
            <ShieldCheck className="h-4 w-4" />
            <span>Safe &nbsp;|&nbsp; Reliable &nbsp;|&nbsp; Sustainable</span>
          </div>
        </aside>

        {/* Right Form Column */}
        <section className="flex flex-col justify-between bg-white p-7 sm:p-14 lg:col-span-7 lg:p-20">
          <div>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 text-sm font-medium text-gray-600 transition-colors hover:text-gray-900"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Login</span>
            </Link>
          </div>

          <div className="mx-auto my-10 w-full max-w-[448px] space-y-8">
            <div className="space-y-2">
              <h2 className="font-sans text-3xl font-bold tracking-[-0.75px] text-gray-900">
                Forgot Password?
              </h2>
              <p className="text-sm leading-5 text-gray-500">
                Enter your registered email address or phone number and we will send you a 6-digit
                recovery code.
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

              {/* Recovery Channel Selector Tabs */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-[0.6px] text-gray-500">
                  RECOVERY METHOD
                </span>
                <div className="grid grid-cols-2 gap-2 rounded-lg border border-gray-200 bg-gray-100/80 p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('email');
                      setErrorMessage(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                      method === 'email'
                        ? 'bg-white text-brand-primary shadow-xs'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Send via Email</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMethod('sms');
                      setErrorMessage(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                      method === 'sms'
                        ? 'bg-white text-brand-primary shadow-xs'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>Send via SMS</span>
                  </button>
                </div>
              </div>

              {method === 'email' ? (
                <div className="space-y-1.5">
                  <label htmlFor="recoveryEmail" className="block text-xs font-medium text-gray-700">
                    Email Address
                  </label>
                  <input
                    id="recoveryEmail"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="h-12 w-full rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-900 shadow-2xs placeholder:text-gray-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label htmlFor="recoveryPhone" className="block text-xs font-medium text-gray-700">
                    Phone Number
                  </label>
                  <input
                    id="recoveryPhone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08160542190"
                    className="h-12 w-full rounded-lg border border-gray-300 bg-white px-4 text-sm text-gray-900 shadow-2xs placeholder:text-gray-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex min-h-12 w-full items-center justify-center rounded-lg bg-brand-primary px-6 py-3.5 text-sm font-medium text-white shadow-md transition-colors hover:bg-[#163e26] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? 'Sending...' : 'Send Recovery Code'}
              </button>

              <div className="flex items-start gap-3 rounded-xl border border-[#064e3b]/10 bg-[#f9faf4] p-4 text-xs leading-5 text-gray-600">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
                <p>
                  If you no longer have access to this email, contact platform admin support at{' '}
                  <a
                    href="mailto:farmtry@gmail.com"
                    className="font-semibold text-brand-primary underline"
                  >
                    farmtry@gmail.com
                  </a>
                  .
                </p>
              </div>
            </form>
          </div>

          <p className="text-center text-xs text-gray-600">
            Remember your password?{' '}
            <Link to="/login" className="font-semibold text-brand-primary hover:underline">
              Log In
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}
