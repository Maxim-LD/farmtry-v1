import { useState, type SubmitEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Clock, Eye, EyeOff } from 'lucide-react';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { ApiClientError } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { BrandLogo } from '@/components/auth/BrandLogo';
import googleGIcon from '@/assets/auth/google-g.svg';

export function LoginPage() {
  const { login } = useAuth();
  const { syncGuestData } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const navState =
    (location.state as { from?: { pathname?: string; search?: string }; reason?: string } | null) ??
    null;
  const fromPath = navState?.from?.pathname
    ? `${navState.from.pathname}${navState.from.search ?? ''}`
    : undefined;
  const isCheckoutRedirect =
    navState?.reason === 'checkout' || navState?.from?.pathname === '/checkout';

  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showGoogleModal, setShowGoogleModal] = useState(false);

  const roleHint = searchParams.get('role');
  const headingTitle =
    roleHint === 'consumer'
      ? 'Consumer Login'
      : roleHint === 'buyer'
        ? 'Corporate Buyer Login'
        : roleHint === 'aggregator'
          ? 'Aggregator Login'
          : 'Log In';

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setNeedsVerification(false);

    if (!emailOrPhone.trim()) {
      setErrorMessage('Please enter your email address or phone number.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await login({ emailOrPhone: emailOrPhone.trim(), password });
      const synced = await syncGuestData(user);
      if (synced.cartSynced > 0 || synced.wishlistSynced > 0) {
        const parts: string[] = [];
        if (synced.cartSynced > 0) {
          parts.push(`${synced.cartSynced} cart item${synced.cartSynced === 1 ? '' : 's'}`);
        }
        if (synced.wishlistSynced > 0) {
          parts.push(`${synced.wishlistSynced} saved item${synced.wishlistSynced === 1 ? '' : 's'}`);
        }
        showToast(`Welcome back! Carried over ${parts.join(' and ')} to your account.`, 'success');
      } else {
        showToast('Welcome back to FarmTry!', 'success');
      }
      navigate(fromPath || getDefaultRouteForRole(user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
        if (/verif|otp|pending/i.test(err.message)) {
          setNeedsVerification(true);
        }
      } else {
        setErrorMessage('Unable to sign in right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-deep px-4 py-10">
      <div className="flex w-full max-w-[600px] flex-col justify-between rounded-2xl bg-white p-7 shadow-xl sm:p-14">
        <div>
          <div className="flex items-center justify-between gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs font-bold text-gray-500 transition-colors hover:text-gray-800"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Home</span>
            </Link>
            <Link to="/" className="inline-flex items-center gap-2">
              <BrandLogo size="sm" />
              <span className="font-sans text-sm font-bold text-brand-primary">FarmTry</span>
            </Link>
          </div>

          <div className="mx-auto mt-10 max-w-[448px]">
            <h1 className="font-sans text-[28px] font-bold leading-8 tracking-[-0.7px] text-gray-900">
              {headingTitle}
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Enter your details to access your account.
            </p>

            {isCheckoutRedirect && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
                Sign in or create an account to complete payment for your saved items. Your cart and
                wishlist will be carried over automatically.
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  <p>{errorMessage}</p>
                  {needsVerification && (
                    <Link
                      to="/verify-otp"
                      state={{
                        email: emailOrPhone.includes('@') ? emailOrPhone.trim() : undefined,
                        phone: !emailOrPhone.includes('@') ? emailOrPhone.trim() : undefined,
                        from: navState?.from,
                        reason: navState?.reason,
                      }}
                      className="mt-1 inline-block font-semibold text-[#163e26] underline"
                    >
                      Verify your account with OTP →
                    </Link>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="emailOrPhone" className="block text-xs text-gray-700">
                  Email or Phone Number
                </label>
                <input
                  id="emailOrPhone"
                  type="text"
                  autoComplete="username"
                  value={emailOrPhone}
                  onChange={(e) => setEmailOrPhone(e.target.value)}
                  placeholder="you@email.com or 08012345678"
                  className="h-11 w-full rounded-lg border border-gray-200 bg-white px-3.5 text-sm text-gray-900 shadow-2xs placeholder:text-gray-400 focus:border-[#163e26] focus:outline-none focus:ring-2 focus:ring-[#163e26]/15"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="loginPassword" className="block text-xs text-gray-700">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="loginPassword"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="h-11 w-full rounded-lg border border-gray-200 bg-white pl-3.5 pr-10 text-sm text-gray-900 shadow-2xs placeholder:text-gray-400 focus:border-[#163e26] focus:outline-none focus:ring-2 focus:ring-[#163e26]/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500 hover:text-gray-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 pb-2 text-xs">
                <label className="flex cursor-pointer items-center gap-2 text-gray-600">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300 text-[#163e26] focus:ring-[#163e26] cursor-pointer"
                  />
                  <span>Remember me</span>
                </label>
                <Link to="/forgot-password" className="text-gray-700 hover:underline">
                  Forgot password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex h-11 w-full items-center justify-center rounded-lg bg-[#163e26] px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-deep disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? 'Signing in...' : 'Log In'}
              </button>

              <div className="relative flex items-center justify-center py-1">
                <div className="w-full border-t border-gray-200" />
                <span className="absolute bg-white px-3 text-[11px] uppercase tracking-[0.55px] text-gray-400">
                  OR CONTINUE WITH
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowGoogleModal(true)}
                className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-gray-200 bg-white px-4 text-xs font-medium text-gray-700 shadow-2xs transition-colors hover:bg-gray-50 cursor-pointer"
              >
                <img src={googleGIcon} alt="" className="h-4 w-4" />
                <span>Continue with Google</span>
              </button>
            </form>
          </div>
        </div>

        <p className="mt-10 text-center text-xs text-gray-500">
          Don&apos;t have an account?{' '}
          <Link
            to="/get-started"
            state={navState ?? undefined}
            className="font-bold text-[#163e26] hover:underline"
          >
            Create an Account
          </Link>
        </p>
      </div>

      <Modal
        isOpen={showGoogleModal}
        onClose={() => setShowGoogleModal(false)}
        title="Service in Progress"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-semibold">Google Sign-In is coming soon</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                Single Sign-On via Google OAuth is currently in progress. Please sign in using your
                registered email address or phone number and password.
              </p>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowGoogleModal(false)}
              className="rounded-lg bg-[#163e26] px-4 py-2 text-sm font-medium text-white hover:bg-brand-deep cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
