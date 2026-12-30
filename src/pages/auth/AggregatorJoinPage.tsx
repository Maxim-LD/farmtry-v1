import { useEffect, useState, type SubmitEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { normalizeNigerianPhone } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';
import { BrandLogo } from '@/components/auth/BrandLogo';

const NIGERIA_ZONES = [
  'Oyo / Oke Ogun',
  'Ibadan Central',
  'Lagos',
  'Ogun',
  'Kano',
  'Kaduna',
  'Abuja (FCT)',
  'Benue',
  'Plateau',
  'Niger',
  'Cross River',
  'Rivers',
  'Enugu',
];

export function AggregatorJoinPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [inviteCode, setInviteCode] = useState(
    () => searchParams.get('code')?.trim().toUpperCase() || '',
  );
  const [inviteCodeLocked, setInviteCodeLocked] = useState(
    () => Boolean(searchParams.get('code')?.trim()),
  );
  const [emailLocked, setEmailLocked] = useState(false);
  const [inviteInvalidReason, setInviteInvalidReason] = useState('');
  const [isValidatingInvite, setIsValidatingInvite] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [zoneChoice, setZoneChoice] = useState(NIGERIA_ZONES[0]);
  const [customZone, setCustomZone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const codeParam = searchParams.get('code')?.trim().toUpperCase();
    if (!codeParam) return;

    let active = true;
    setIsValidatingInvite(true);
    setInviteInvalidReason('');
    setInviteCode(codeParam);
    setInviteCodeLocked(true);

    api
      .get<{
        valid: boolean;
        code: string;
        email?: string;
        zone?: string;
        expiresAt: string;
      }>(`/auth/aggregator/invite/${encodeURIComponent(codeParam)}`)
      .then((res) => {
        if (!active || !res.data) return;
        setInviteCode(res.data.code);
        setInviteCodeLocked(true);
        if (res.data.email) {
          setEmail(res.data.email);
          setEmailLocked(true);
        }
        if (res.data.zone) {
          const matchedZone = NIGERIA_ZONES.find(
            (z) => z.toLowerCase() === res.data.zone?.trim().toLowerCase(),
          );
          if (matchedZone) {
            setZoneChoice(matchedZone);
          } else {
            setZoneChoice('__custom__');
            setCustomZone(res.data.zone);
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        const msg =
          err instanceof ApiClientError
            ? err.message
            : 'This invite link is invalid or has expired.';
        setInviteInvalidReason(msg);
      })
      .finally(() => {
        if (active) setIsValidatingInvite(false);
      });

    return () => {
      active = false;
    };
  }, [searchParams]);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage('');

    const normalizedCode = inviteCode.trim().toUpperCase();
    if (!normalizedCode || normalizedCode.length < 4) {
      setErrorMessage('Please enter a valid Field Aggregator invite code.');
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setErrorMessage('Please enter your first and last name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    const resolvedZone = (zoneChoice === '__custom__' ? customZone : zoneChoice).trim();
    if (resolvedZone.length < 2) {
      setErrorMessage('Please select or enter your operational Zone / State.');
      return;
    }

    const normalizedPhone = normalizeNigerianPhone(phone);
    if (normalizedPhone && !/^(?:\+234|234|0)[789][01]\d{8}$/.test(normalizedPhone)) {
      setErrorMessage('Please enter a valid Nigerian phone number (e.g. 08160542190).');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    if (!agreeTerms) {
      setErrorMessage('Please accept the Terms and Conditions to continue.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('/auth/aggregator/register', {
        inviteCode: normalizedCode,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: normalizedPhone || undefined,
        zone: resolvedZone,
      });

      showToast('Aggregator account created! Enter the verification code sent to you.', 'success');
      navigate('/verify-otp', {
        state: {
          email: email.trim().toLowerCase(),
          phone: normalizedPhone || undefined,
          role: 'aggregator',
        },
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to register aggregator account. Please check your invite code and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f8f5] px-4 py-10">
      <div className="w-full max-w-[460px] rounded-2xl border border-[#dce4db] bg-white p-7 shadow-sm sm:p-9">
        <div className="flex flex-col items-center text-center">
          <BrandLogo />
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            Invite-Only Field Onboarding
          </div>
          <h1 className="mt-3 text-xl font-semibold tracking-tight text-slate-900">
            Join as a Field Aggregator
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Aggregators are vetted partners authorized to verify harvests, onboard smallholder farmers, and issue QR tickets.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {inviteInvalidReason && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {inviteInvalidReason}
            </div>
          )}

          {errorMessage && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {errorMessage}
            </div>
          )}

          {/* Invite Code */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="inviteCode"
                className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
              >
                Aggregator Invite Code
              </label>
              {inviteCodeLocked && !inviteInvalidReason && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                  <Lock className="h-3 w-3" />
                  {isValidatingInvite ? 'Verifying...' : 'Locked from Invite'}
                </span>
              )}
            </div>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="inviteCode"
                type="text"
                value={inviteCode}
                readOnly={inviteCodeLocked}
                onChange={(e) => {
                  if (!inviteCodeLocked) setInviteCode(e.target.value.toUpperCase());
                }}
                placeholder="e.g. AGG-7F2A-91BC"
                required
                className={`h-11 w-full rounded-lg border border-[#dce4db] pl-10 pr-4 font-mono text-[13px] uppercase tracking-wider focus:outline-none ${
                  inviteCodeLocked
                    ? 'cursor-not-allowed bg-slate-100 text-slate-600'
                    : 'bg-white text-slate-900 placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15'
                }`}
              />
            </div>
          </div>

          {/* Names */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="firstName"
                className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
              >
                First Name
              </label>
              <input
                id="firstName"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Amina"
                required
                className="h-11 w-full rounded-lg border border-[#dce4db] bg-white px-4 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="lastName"
                className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
              >
                Last Name
              </label>
              <input
                id="lastName"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Bello"
                required
                className="h-11 w-full rounded-lg border border-[#dce4db] bg-white px-4 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              />
            </div>
          </div>

          {/* Operational Zone */}
          <div className="space-y-2">
            <label
              htmlFor="aggregatorZone"
              className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
            >
              Operational Zone / State
            </label>
            <select
              id="aggregatorZone"
              value={zoneChoice}
              onChange={(e) => setZoneChoice(e.target.value)}
              className="h-11 w-full rounded-lg border border-[#dce4db] bg-white px-4 text-[13px] text-slate-900 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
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
                className="h-11 w-full rounded-lg border border-[#dce4db] bg-white px-4 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              />
            )}
          </div>

          {/* Email */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="email"
                className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
              >
                Email Address
              </label>
              {emailLocked && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                  <Lock className="h-3 w-3" />
                  Locked from Invite
                </span>
              )}
            </div>
            <input
              id="email"
              type="email"
              value={email}
              readOnly={emailLocked}
              onChange={(e) => {
                if (!emailLocked) setEmail(e.target.value);
              }}
              placeholder="aggregator@example.com"
              required
              className={`h-11 w-full rounded-lg border border-[#dce4db] px-4 text-[13px] focus:outline-none ${
                emailLocked
                  ? 'cursor-not-allowed bg-slate-100 text-slate-600'
                  : 'bg-white text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:ring-2 focus:ring-brand-primary/15'
              }`}
            />
          </div>

          {/* Phone */}
          <div className="space-y-1.5">
            <label
              htmlFor="phone"
              className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
            >
              Phone Number <span className="font-normal lowercase text-slate-400">(optional)</span>
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="08160542190"
              className="h-11 w-full rounded-lg border border-[#dce4db] bg-white px-4 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
            />
          </div>

          {/* Password */}
          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-xs font-semibold uppercase tracking-[0.6px] text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                required
                className="h-11 w-full rounded-lg border border-[#dce4db] bg-white pl-4 pr-10 text-[13px] text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Terms */}
          <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={agreeTerms}
              onChange={(e) => setAgreeTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-primary focus:ring-brand-primary"
            />
            <span>
              I agree to Farmtry&apos;s{' '}
              <span className="font-semibold text-brand-primary">Field Partner Terms</span> and{' '}
              <span className="font-semibold text-brand-primary">Verification Guidelines</span>.
            </span>
          </label>

          <button
            type="submit"
            disabled={isSubmitting || isValidatingInvite || Boolean(inviteInvalidReason)}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 text-sm font-medium text-white shadow-xs transition-colors hover:bg-[#163e26] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            <span>{isSubmitting ? 'Validating invite & creating account...' : 'Register Aggregator'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 space-y-2 border-t border-slate-100 pt-4 text-center text-xs text-slate-500">
          <p>
            Looking to buy fresh produce or bulk supply?{' '}
            <Link to="/get-started" className="font-semibold text-brand-primary hover:underline">
              Public Sign Up
            </Link>
          </p>
          <p>
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-brand-primary hover:underline">
              Log In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
