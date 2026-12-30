import { useEffect, useState, type SubmitEvent } from 'react';
import { Building2, CheckCircle2, Edit3, Store } from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { normalizeNigerianPhone } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';
import { PublicIdBadge } from '@/components/ui/Badge';
import { Spinner } from '@/components/ui/Spinner';
import type { BuyerProfile, OrganizationType } from '@/types/api';

const ORG_TYPE_OPTIONS: Array<{ value: OrganizationType; label: string }> = [
  { value: 'factory', label: 'Factory / Industrial Buyer' },
  { value: 'processor', label: 'Food / Agro Processor' },
  { value: 'restaurant', label: 'Restaurant / Hospitality' },
  { value: 'exporter', label: 'Export Company' },
  { value: 'retailer', label: 'Retailer' },
  { value: 'other', label: 'Other' },
];

export function BuyerProfilePage() {
  const { showToast } = useToast();

  const [profile, setProfile] = useState<BuyerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    organizationName: '',
    organizationType: 'other' as OrganizationType,
    contactPerson: '',
    address: '',
    zone: '',
    businessRegNumber: '',
  });

  const syncForm = (p: BuyerProfile) => {
    setForm({
      firstName: p.firstName || '',
      lastName: p.lastName || '',
      phone: p.phone || '',
      organizationName: p.organizationName || '',
      organizationType: (p.organizationType as OrganizationType) || 'other',
      contactPerson: p.contactPerson || '',
      address: p.address === 'Not specified' ? '' : p.address || '',
      zone: p.zone === 'Not specified' ? '' : p.zone || '',
      businessRegNumber: p.businessRegNumber || '',
    });
  };

  useEffect(() => {
    setIsLoading(true);
    api
      .get<BuyerProfile>('/buyer/profile')
      .then((res) => {
        setProfile(res.data);
        syncForm(res.data);
      })
      .catch((err) => {
        showToast(
          err instanceof ApiClientError ? err.message : 'Unable to load profile.',
          'error',
        );
      })
      .finally(() => setIsLoading(false));
  }, [showToast]);

  const handleSave = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const normalizedPhone = normalizeNigerianPhone(form.phone);
    if (normalizedPhone && !/^(?:\+234|234|0)[789][01]\d{8}$/.test(normalizedPhone)) {
      showToast('Please enter a valid Nigerian phone number.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const res = await api.patch<BuyerProfile>('/buyer/profile', {
        firstName: form.firstName.trim() || undefined,
        lastName: form.lastName.trim() || undefined,
        phone: normalizedPhone || undefined,
        organizationName: form.organizationName.trim() || undefined,
        organizationType: form.organizationType,
        contactPerson: form.contactPerson.trim() || undefined,
        address: form.address.trim() || undefined,
        zone: form.zone.trim() || undefined,
        businessRegNumber: form.businessRegNumber.trim() || undefined,
      });
      setProfile(res.data);
      syncForm(res.data);
      setIsEditing(false);
      showToast('Corporate profile updated!', 'success');
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to save profile changes.',
        'error',
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || !profile) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Spinner size="lg" label="Loading company profile..." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">Profile &amp; Settings</h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Manage your corporate credentials and organization profile.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (isEditing) syncForm(profile);
            setIsEditing((prev) => !prev);
          }}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#164225] px-4 text-xs font-semibold text-white hover:bg-brand-deep cursor-pointer"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>{isEditing ? 'Cancel Editing' : 'Edit Profile'}</span>
        </button>
      </div>

      {/* Organization Summary Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-brand-primary">
            <Store className="h-7 w-7" />
          </span>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-lg font-bold text-slate-900">
                {profile.organizationName}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                Verified
              </span>
              <PublicIdBadge publicId={profile.publicId} />
            </div>
            <p className="text-xs capitalize text-slate-500">
              Corporate {profile.organizationType} Buyer &bull; Contact: {profile.contactPerson}
            </p>
          </div>
        </div>

        <div className="text-right">
          <span className="block text-[11px] text-slate-400">Account Status</span>
          <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Active &amp; In Good Standing
          </span>
        </div>
      </div>

      {/* Company Information Card */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-brand-primary" />
            <h3 className="font-heading text-base font-bold text-slate-900">Company Information</h3>
          </div>
          <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            Official Records
          </span>
        </div>

        {!isEditing ? (
          <div className="mt-5 grid grid-cols-1 gap-5 text-xs sm:grid-cols-2">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                COMPANY NAME
              </span>
              <p className="mt-1 text-sm font-semibold text-slate-900">{profile.organizationName}</p>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                CORPORATE EMAIL
              </span>
              <p className="mt-1 text-sm font-semibold text-slate-900">{profile.email}</p>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                PHONE NUMBER
              </span>
              <p className="mt-1 text-sm font-semibold text-slate-900">{profile.phone || '—'}</p>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                HEAD OFFICE LOCATION
              </span>
              <p className="mt-1 text-sm font-semibold text-slate-900">{profile.address}</p>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                OPERATIONAL ZONE
              </span>
              <p className="mt-1 text-sm font-semibold text-slate-900">{profile.zone}</p>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                CAC REGISTRATION NO.
              </span>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {profile.businessRegNumber || '—'}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">First Name</label>
                <input
                  type="text"
                  value={form.firstName}
                  onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Last Name</label>
                <input
                  type="text"
                  value={form.lastName}
                  onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Organization Name
                </label>
                <input
                  type="text"
                  required
                  value={form.organizationName}
                  onChange={(e) => setForm((f) => ({ ...f, organizationName: e.target.value }))}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Organization Type
                </label>
                <select
                  value={form.organizationType}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      organizationType: e.target.value as OrganizationType,
                    }))
                  }
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  {ORG_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Contact Person</label>
                <input
                  type="text"
                  value={form.contactPerson}
                  onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">Phone Number</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="08012345678"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Operational Zone / State
                </label>
                <input
                  type="text"
                  value={form.zone}
                  onChange={(e) => setForm((f) => ({ ...f, zone: e.target.value }))}
                  placeholder="e.g. Oyo"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700">
                  CAC Registration Number
                </label>
                <input
                  type="text"
                  value={form.businessRegNumber}
                  onChange={(e) => setForm((f) => ({ ...f, businessRegNumber: e.target.value }))}
                  placeholder="e.g. RC-1492048"
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Head Office Address
                </label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  syncForm(profile);
                  setIsEditing(false);
                }}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel Changes
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="rounded-xl bg-[#164225] px-5 py-2 text-xs font-semibold text-white hover:bg-brand-deep disabled:opacity-60 cursor-pointer"
              >
                {isSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
