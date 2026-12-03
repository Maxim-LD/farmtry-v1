import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Leaf,
  Recycle,
  Search,
  Sprout,
  UserCheck,
  UserX,
  Wallet,
} from 'lucide-react';
import { Badge, PublicIdBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { getSoftErrorMessage, api } from '@/lib/api';
import { formatDate, formatDateTime, formatNgn, formatWeightKg, getDisplayName } from '@/lib/format';
import type {
  AdminAnalyticsData,
  AdminUserActionResponse,
  AdminUserItem,
  AdminUsersResponse,
} from '@/types/api';

const FARMER_STATUS_TABS = [
  { label: 'All Farmers', value: '' },
  { label: 'Active', value: 'active' },
  { label: 'Pending', value: 'pending' },
  { label: 'Suspended', value: 'suspended' },
];

function getStatusTone(status: string): 'green' | 'gold' | 'red' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'active') return 'green';
  if (s === 'pending') return 'gold';
  if (s === 'suspended' || s === 'rejected') return 'red';
  return 'neutral';
}

function getInitials(firstName?: string, lastName?: string): string {
  const f = (firstName ?? '').trim().charAt(0);
  const l = (lastName ?? '').trim().charAt(0);
  return `${f}${l}`.toUpperCase() || 'FM';
}

export function AdminFarmersPage() {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 15;

  const [farmers, setFarmers] = useState<AdminUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [viewFarmer, setViewFarmer] = useState<AdminUserItem | null>(null);
  const [editTarget, setEditTarget] = useState<AdminUserItem | null>(null);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editFarmName, setEditFarmName] = useState('');
  const [editFarmLocation, setEditFarmLocation] = useState('');
  const [editZone, setEditZone] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [suspendTarget, setSuspendTarget] = useState<AdminUserItem | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [isSuspending, setIsSuspending] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  const openEditFarmer = (farmer: AdminUserItem) => {
    setEditTarget(farmer);
    setEditFirstName(farmer.firstName === 'Farmer' ? '' : farmer.firstName);
    setEditLastName(farmer.firstName === 'Farmer' ? '' : farmer.lastName);
    setEditFarmName(farmer.farmName ?? '');
    setEditFarmLocation(farmer.farmLocation ?? '');
    setEditZone(farmer.zone ?? '');
  };

  const handleSaveEdit = async () => {
    if (!editTarget) return;
    if (!editFirstName.trim() || !editLastName.trim()) {
      showToast('Enter both first and last name.', 'error');
      return;
    }
    setIsSavingEdit(true);
    try {
      await api.patch(`/admin/farmers/${editTarget.id}`, {
        firstName: editFirstName.trim(),
        lastName: editLastName.trim(),
        farmName: editFarmName.trim(),
        ...(editFarmLocation.trim() ? { farmLocation: editFarmLocation.trim() } : {}),
        ...(editZone.trim() ? { zone: editZone.trim() } : {}),
      });
      showToast('Farmer details updated.', 'success');
      setEditTarget(null);
      await fetchFarmers();
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to update farmer details.'), 'error');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const fetchFarmers = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        role: 'farmer',
        page: String(page),
        limit: String(limit),
      });
      if (statusFilter) params.set('status', statusFilter);

      const res = await api.get<AdminUsersResponse>(`/admin/users?${params.toString()}`);
      setFarmers(res.data.users ?? []);
      setTotal(res.data.total ?? 0);
    } catch (err) {
      setErrorMsg(getSoftErrorMessage(err, 'Unable to load registered farmers.'));
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void fetchFarmers();
  }, [fetchFarmers]);

  useEffect(() => {
    api
      .get<AdminAnalyticsData>('/admin/analytics')
      .then((res) => setAnalytics(res.data))
      .catch(() => {});
  }, []);

  const filteredFarmers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return farmers;
    return farmers.filter((f) => {
      const name = `${f.firstName} ${f.lastName}`.toLowerCase();
      return (
        name.includes(q) ||
        (f.phone ?? '').toLowerCase().includes(q) ||
        (f.email ?? '').toLowerCase().includes(q) ||
        (f.publicId ?? '').toLowerCase().includes(q)
      );
    });
  }, [farmers, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(total, page * limit);

  const handleActivate = async (farmer: AdminUserItem) => {
    setActivatingId(farmer.id);
    try {
      const res = await api.patch<AdminUserActionResponse>(`/admin/users/${farmer.id}/activate`);
      showToast(res.data.message || 'Farmer account activated.', 'success');
      await fetchFarmers();
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Failed to activate farmer.'), 'error');
    } finally {
      setActivatingId(null);
    }
  };

  const handleConfirmSuspend = async () => {
    if (!suspendTarget) return;
    const trimmed = suspendReason.trim();
    if (trimmed.length > 0 && trimmed.length < 5) {
      showToast('Reason must be at least 5 characters when provided.', 'error');
      return;
    }

    setIsSuspending(true);
    try {
      const res = await api.patch<AdminUserActionResponse>(
        `/admin/users/${suspendTarget.id}/suspend`,
        trimmed ? { reason: trimmed } : {},
      );
      showToast(res.data.message || 'Farmer account suspended.', 'success');
      setSuspendTarget(null);
      setSuspendReason('');
      await fetchFarmers();
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Failed to suspend farmer.'), 'error');
    } finally {
      setIsSuspending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-xs font-semibold tracking-widest text-[#164225] uppercase">
          Registry Management
        </p>
        <h1 className="mt-1 font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
          Registered Farmers
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Directory of smallholder and commercial farmers registered for dual-wallet settlements.
        </p>
      </div>

      {/* 4 KPI Cards (from backed analytics endpoints) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Registered Farmers</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">
                {analytics?.users.totalFarmers ?? total}
              </p>
            </div>
            <span className="rounded-xl bg-[#F2F8F3] p-2.5 text-[#164225]">
              <Sprout className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">Active & SMS-onboarded growers</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Avg. Farmer Wallet Balance</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">
                {formatNgn(analytics?.financials.avgFarmerEarnings)}
              </p>
            </div>
            <span className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
              <Wallet className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">Mean balance across registered growers</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Verified Produce Logged</p>
              <p className="mt-2 font-heading text-3xl font-bold text-[#164225]">
                {formatWeightKg(analytics?.supply.verifiedProduceKg)}
              </p>
            </div>
            <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
              <Leaf className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">Settled at 100% Cash Wallet</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Recovered Waste Logged</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">
                {formatWeightKg(analytics?.supply.recoveredWasteKg)}
              </p>
            </div>
            <span className="rounded-xl bg-sky-50 p-2.5 text-sky-700">
              <Recycle className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">70% Cash / 30% Agri-Wallet voucher</p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {FARMER_STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#164225] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search farmer name, phone, or ID..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#164225] focus:outline-none focus:ring-2 focus:ring-[#164225]/15"
          />
        </div>
      </Card>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Farmers Table */}
      <Card className="overflow-hidden p-0">
        {isLoading ? (
          <div className="flex min-h-[260px] items-center justify-center">
            <Spinner size="md" label="Loading farmer registry..." />
          </div>
        ) : filteredFarmers.length === 0 ? (
          <div className="p-10 text-center">
            <Sprout className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">No farmers found</p>
            <p className="mt-1 text-xs text-slate-500">
              Farmers onboarded through field aggregators will appear in this registry.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3.5">Farmer</th>
                  <th className="px-6 py-3.5">Phone / Contact</th>
                  <th className="px-6 py-3.5">Email</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Registered On</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFarmers.map((farmer) => {
                  const fullName = getDisplayName(farmer);
                  const isIncomplete = farmer.firstName === 'Farmer' || !farmer.farmName;
                  const isSuspended = farmer.status.toLowerCase() === 'suspended';
                  const isPending = farmer.status.toLowerCase() === 'pending';

                  return (
                    <tr key={farmer.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F2F8F3] text-xs font-bold text-[#164225]">
                            {getInitials(farmer.firstName, farmer.lastName)}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="font-semibold text-slate-900">{fullName}</p>
                              {isIncomplete && <Badge tone="gold">Needs Details</Badge>}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                              <PublicIdBadge publicId={farmer.publicId} />
                              {farmer.farmName && (
                                <span className="text-[11px] font-medium text-[#164225]">
                                  {farmer.farmName}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-800">
                        {farmer.phone || '—'}
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        <p>{farmer.zone || 'Nigeria'}</p>
                        <p className="text-[11px] text-slate-400">{farmer.email || 'SMS Only'}</p>
                      </td>
                      <td className="px-6 py-4">
                        <Badge tone={getStatusTone(farmer.status)}>
                          {farmer.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500">
                        {formatDate(farmer.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEditFarmer(farmer)}
                            leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewFarmer(farmer)}
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                          >
                            View
                          </Button>

                          {isSuspended || isPending ? (
                            <Button
                              variant="secondary"
                              size="sm"
                              isLoading={activatingId === farmer.id}
                              onClick={() => handleActivate(farmer)}
                              leftIcon={<UserCheck className="h-3.5 w-3.5" />}
                            >
                              Activate
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSuspendReason('');
                                setSuspendTarget(farmer);
                              }}
                              leftIcon={<UserX className="h-3.5 w-3.5 text-red-600" />}
                              className="border-red-200 text-red-700 hover:bg-red-50"
                            >
                              Suspend
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-3.5 text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-800">{startIdx}</strong>–
            <strong className="text-slate-800">{endIdx}</strong> of{' '}
            <strong className="text-slate-800">{total}</strong> farmers
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
            >
              Prev
            </Button>
            <span className="px-2 font-medium text-slate-700">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>

      {/* Farmer Details Modal */}
      <Modal
        isOpen={Boolean(viewFarmer)}
        onClose={() => setViewFarmer(null)}
        title="Farmer Registry Profile"
        maxWidthClass="max-w-md"
      >
        {viewFarmer && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#164225] text-sm font-bold text-white">
                {getInitials(viewFarmer.firstName, viewFarmer.lastName)}
              </div>
              <div>
                <p className="font-heading text-base font-bold text-slate-900">
                  {getDisplayName(viewFarmer)}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <PublicIdBadge publicId={viewFarmer.publicId} />
                  <Badge tone={getStatusTone(viewFarmer.status)}>
                    {viewFarmer.status.toUpperCase()}
                  </Badge>
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-white p-4 text-xs">
              <div>
                <dt className="text-slate-400">Phone Number</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{viewFarmer.phone || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Email</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{viewFarmer.email || 'SMS Only'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Registered On</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {formatDateTime(viewFarmer.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Last Activity</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {formatDateTime(viewFarmer.lastLoginAt)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Farm Name / Zone</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {viewFarmer.farmName || 'Unassigned'} • {viewFarmer.zone || 'Nigeria'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Escrow / Settled Wallet</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {formatNgn(viewFarmer.pendingBalance)} escrow • {formatNgn(viewFarmer.walletBalance)} settled
                </dd>
              </div>
            </dl>
          </div>
        )}
      </Modal>

      {/* Edit Farmer Modal */}
      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Farmer & Farm Details"
        maxWidthClass="max-w-md"
      >
        {editTarget && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="First Name"
                value={editFirstName}
                onChange={(e) => setEditFirstName(e.target.value)}
                required
              />
              <Input
                label="Last Name"
                value={editLastName}
                onChange={(e) => setEditLastName(e.target.value)}
                required
              />
            </div>
            <Input
              label="Farm / Cooperative Name"
              value={editFarmName}
              onChange={(e) => setEditFarmName(e.target.value)}
              placeholder="e.g. Oke Ogun Cooperative Farm"
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Farm Location"
                value={editFarmLocation}
                onChange={(e) => setEditFarmLocation(e.target.value)}
              />
              <Input
                label="Operational Zone"
                value={editZone}
                onChange={(e) => setEditZone(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" size="sm" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={isSavingEdit}
                onClick={() => void handleSaveEdit()}
              >
                Save Changes
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Suspend Farmer Modal */}
      <Modal
        isOpen={Boolean(suspendTarget)}
        onClose={() => setSuspendTarget(null)}
        title="Suspend Farmer Account"
        maxWidthClass="max-w-md"
      >
        {suspendTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-slate-600">
              Suspending <strong>{getDisplayName(suspendTarget)}</strong> will block account logins
              and settlements until reactivated.
            </p>
            <div className="space-y-1.5">
              <label htmlFor="farmer-suspend-reason" className="block text-xs font-semibold text-slate-700">
                Reason (optional, min 5 chars if provided)
              </label>
              <textarea
                id="farmer-suspend-reason"
                rows={3}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Reason for suspending this farmer profile..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-[#164225] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setSuspendTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={isSuspending}
                onClick={handleConfirmSuspend}
              >
                Suspend Farmer
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
