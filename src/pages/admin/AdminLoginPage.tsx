import { useState, type SubmitEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '@/components/auth/BrandLogo';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { isAdminRole, useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/api';

const ADMIN_HIGHLIGHTS = [
  'View Platform Analytics & Supply Volumes',
  'Manage Users, Farmers & Access Roles',
  'Verify Field Intake Logs & Issue Vouchers',
  'Monitor Transactions & KYC Approvals',
];

export function AdminLoginPage() {
  const { user, login, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (user && isAdminRole(user.role)) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    const identifier = emailOrPhone.trim();
    if (!identifier || !password) {
      setErrorMsg('Please enter your administrator email or phone number and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const loggedIn = await login({ emailOrPhone: identifier, password });
      if (!isAdminRole(loggedIn.role)) {
        await logout();
        setErrorMsg(
          'Access denied. This portal is restricted to FarmTry Administrators and Super Admins.',
        );
        return;
      }

      showToast('Signed in to FarmTry Admin Console.', 'success');
      navigate('/admin', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to sign in right now. Please check your connection and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F4F6F3] p-4 sm:p-6 lg:p-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl lg:grid-cols-12">
        {/* Left Dark Green Branded Panel */}
        <section className="flex flex-col justify-between bg-brand-deep p-8 text-white sm:p-10 lg:col-span-5">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                <BrandLogo size="md" />
              </div>
              <div>
                <p className="font-heading text-lg font-bold tracking-tight text-white">Farmtry</p>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold tracking-widest text-brand-gold uppercase">
                  <ShieldCheck className="h-3 w-3" />
                  Admin Portal
                </span>
              </div>
            </div>

            <div className="mt-10">
              <h1 className="font-heading text-3xl font-bold leading-tight text-white sm:text-4xl">
                Welcome back, Admin.
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-emerald-100/80">
                Sign in to oversee field verifications, enterprise settlements, and supply chain
                operations across FarmTry.
              </p>
            </div>

            <ul className="mt-8 space-y-3.5">
              {ADMIN_HIGHLIGHTS.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-emerald-50/90">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-leaf" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-10 border-t border-white/10 pt-5 text-xs tracking-wider text-emerald-200/70">
            Secure &nbsp;|&nbsp; Trusted &nbsp;|&nbsp; Efficient
          </div>
        </section>

        {/* Right Login Form Panel */}
        <section className="flex flex-col justify-center bg-white p-8 sm:p-12 lg:col-span-7">
          <div className="mx-auto w-full max-w-md">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-[#164225]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>

            <div className="mt-6">
              <h2 className="font-heading text-2xl font-bold text-slate-900">Admin Login</h2>
              <p className="mt-1.5 text-sm text-slate-500">
                Enter your authorized administrator credentials to access the console.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <Input
                label="Email Address"
                name="emailOrPhone"
                type="text"
                autoComplete="username"
                placeholder="admin@farmtry.ng"
                value={emailOrPhone}
                onChange={(e) => setEmailOrPhone(e.target.value)}
                leftIcon={<Mail className="h-4 w-4" />}
                required
              />

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold tracking-wider text-slate-700 uppercase"
                >
                  Password
                </label>
                <Input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  leftIcon={<Lock className="h-4 w-4" />}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  required
                />
              </div>

              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#164225]"
                  />
                  <span>Remember me</span>
                </label>

                <Link
                  to="/forgot-password"
                  className="font-medium text-[#164225] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>

              <Button
                type="submit"
                fullWidth
                isLoading={isSubmitting}
                className="h-12 bg-[#164225] text-white hover:bg-brand-deep"
              >
                Log In
              </Button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-400">
              All admin actions are recorded in the FarmTry audit ledger.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
