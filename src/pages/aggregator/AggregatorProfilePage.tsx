import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, LogOut, ShieldCheck } from 'lucide-react';
import { Badge, PublicIdBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ImageUploadField } from '@/components/ui/ImageUploadField';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError, api } from '@/lib/api';
import { getDisplayName, normalizeNigerianPhone } from '@/lib/format';
import type {
  AggregatorDashboardData,
  AggregatorStatusData,
  SubmitAggregatorKycResponse,
} from '@/types/api';

export function AggregatorProfilePage() {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState<AggregatorDashboardData | null>(null);
  const [statusData, setStatusData] = useState<AggregatorStatusData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // KYC submission form
  const [governmentIdType, setGovernmentIdType] = useState<
    'nin' | 'drivers-license' | 'intl_passport'
  >('nin');
  const [governmentIdNumber, setGovernmentIdNumber] = useState('');
  const [guarantorPhone, setGuarantorPhone] = useState('');
  const [zoneInput, setZoneInput] = useState('');
  const [governmentIdPhotoUrl, setGovernmentIdPhotoUrl] = useState('');
  const [isSubmittingKyc, setIsSubmittingKyc] = useState(false);

  const fetchProfileAndStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const [dashRes, statusRes] = await Promise.allSettled([
        api.get<AggregatorDashboardData>('/aggregator/dashboard'),
        api.get<AggregatorStatusData>('/aggregator/status'),
      ]);
      if (dashRes.status === 'fulfilled') {
        setDashboard(dashRes.value.data);
        const existingZone = dashRes.value.data.profile.zone;
        if (existingZone && existingZone !== 'Default') {
          setZoneInput((prev) => prev || existingZone);
        }
      }
      if (statusRes.status === 'fulfilled') setStatusData(statusRes.value.data);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchProfileAndStatus();
  }, [fetchProfileAndStatus]);

  const handleSubmitKyc = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (governmentIdType === 'nin' && !/^\d{11}$/.test(governmentIdNumber.trim())) {
      showToast('NIN must be exactly 11 digits.', 'error');
      return;
    }

    const cleanGuarantor = normalizeNigerianPhone(guarantorPhone);
    if (!cleanGuarantor) {
      showToast('Enter your guarantor phone number.', 'error');
      return;
    }

    if (!governmentIdPhotoUrl.trim()) {
      showToast('Please upload your Government ID image or PDF before submitting.', 'error');
      return;
    }

    setIsSubmittingKyc(true);
    try {
      const res = await api.post<SubmitAggregatorKycResponse>('/aggregator/kyc', {
        governmentIdType,
        ...(governmentIdNumber.trim() ? { governmentIdNumber: governmentIdNumber.trim() } : {}),
        guarantorPhone: cleanGuarantor,
        ...(zoneInput.trim().length >= 2 ? { zone: zoneInput.trim() } : {}),
        governmentIdPhotoUrl: governmentIdPhotoUrl.trim(),
      });

      showToast(res.data.message || 'KYC submitted successfully!', 'success');
      await fetchProfileAndStatus();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to submit KYC documents.',
        'error',
      );
    } finally {
      setIsSubmittingKyc(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" label="Loading profile & KYC status..." />
      </div>
    );
  }

  const profile = dashboard?.profile;
  const kycStatus = (statusData?.kycStatus || profile?.kycStatus || 'pending').toLowerCase();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-bold text-brand-primary">Profile &amp; KYC</h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Your field aggregator credentials, verification checklist, and commission tier.
        </p>
      </div>

      {/* Profile Header */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-heading text-xl font-bold text-slate-900">
              {profile ? `${profile.firstName} ${profile.lastName}` : getDisplayName(user)}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {profile?.email || user?.email} • {profile?.phone || user?.phone || 'No phone'}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <PublicIdBadge publicId={profile?.publicId || user?.publicId} />
              <Badge
                tone={
                  kycStatus === 'approved' ? 'green' : kycStatus === 'rejected' ? 'red' : 'gold'
                }
              >
                KYC: {kycStatus.toUpperCase()}
              </Badge>
            </div>
          </div>

          <div className="rounded-2xl bg-brand-light px-4 py-3 text-right">
            <p className="text-[11px] font-semibold text-slate-500 uppercase">Zone &amp; Tier</p>
            <p className="mt-0.5 font-heading text-base font-bold text-brand-primary">
              {profile?.zone || 'Default'}
            </p>
            <p className="text-xs text-slate-600">
              {profile?.commissionRatePercent ?? 3.5}% commission rate
            </p>
          </div>
        </div>
      </Card>

      {/* KYC Checklist Status Card */}
      {statusData && (
        <Card className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-brand-primary" />
              <div>
                <h2 className="font-heading text-base font-bold text-slate-900">
                  KYC Verification Status
                </h2>
                <p className="text-xs text-slate-500">
                  Ref: <strong className="font-mono">{statusData.referenceNumber}</strong> •
                  Window: {statusData.expectedReviewWindow}
                </p>
              </div>
            </div>
          </div>

          {statusData.rejectionReason && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              <strong>Rejection Reason:</strong> {statusData.rejectionReason}
            </div>
          )}

          <div className="space-y-2.5">
            {statusData.reviewSteps.map((step) => (
              <div
                key={step.label}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs"
              >
                <span className="font-medium text-slate-800">{step.label}</span>
                {step.done ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-brand-primary">
                    <CheckCircle2 className="h-4 w-4 text-brand-leaf" /> Done
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                    <Clock className="h-4 w-4" /> Pending
                  </span>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Submit / Resubmit KYC Form when not yet approved */}
      {kycStatus !== 'approved' && (
        <Card className="space-y-4 p-5 sm:p-6">
          <div>
            <h2 className="font-heading text-base font-bold text-slate-900">
              Submit Verification Documents
            </h2>
            <p className="text-xs text-slate-500">
              Upload your valid Government ID and guarantor phone for Admin KYC review.
            </p>
          </div>

          <form onSubmit={handleSubmitKyc} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="gov-id-type" className="block text-sm font-medium text-slate-700">
                  Government ID Type
                </label>
                <select
                  id="gov-id-type"
                  value={governmentIdType}
                  onChange={(e) =>
                    setGovernmentIdType(
                      e.target.value as 'nin' | 'drivers-license' | 'intl_passport',
                    )
                  }
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                >
                  <option value="nin">National Identification Number (NIN)</option>
                  <option value="drivers-license">Driver&apos;s Licence</option>
                  <option value="intl_passport">International Passport</option>
                </select>
              </div>

              <Input
                label="ID Number"
                placeholder={governmentIdType === 'nin' ? '11-digit NIN' : 'Document ID number'}
                value={governmentIdNumber}
                onChange={(e) => setGovernmentIdNumber(e.target.value)}
                required={governmentIdType === 'nin'}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Guarantor Phone Number"
                type="tel"
                placeholder="08031234567"
                value={guarantorPhone}
                onChange={(e) => setGuarantorPhone(e.target.value)}
                required
              />
              <Input
                label="Operational Zone / LGA"
                placeholder="e.g. Oyo / Oke Ogun"
                hint="Updates your zone if currently set to Default"
                value={zoneInput}
                onChange={(e) => setZoneInput(e.target.value)}
              />
            </div>

            <ImageUploadField
              label="Upload Government ID Document"
              value={governmentIdPhotoUrl}
              onChange={setGovernmentIdPhotoUrl}
              folder="kyc"
              allowPdf
              helperText="Clear photo or scan of your valid ID for Admin verification."
            />

            <Button
              type="submit"
              variant="primary"
              fullWidth
              isLoading={isSubmittingKyc}
              className="h-11 bg-brand-primary"
            >
              Submit KYC for Admin Review
            </Button>
          </form>
        </Card>
      )}

      {/* Logout Button */}
      <Button
        variant="outline"
        fullWidth
        onClick={handleLogout}
        leftIcon={<LogOut className="h-4 w-4" />}
        className="border-red-200 text-red-700 hover:bg-red-50"
      >
        Log Out
      </Button>
    </div>
  );
}
