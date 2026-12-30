import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  MoreHorizontal,
  Search,
  ShieldAlert,
  UserCheck,
  UserCog,
  Users,
  UserX,
} from 'lucide-react';
import { Badge, PublicIdBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { toBackendRole } from '@/context/AuthContext';
import { ApiClientError, api } from '@/lib/api';
import { formatDate, formatDateTime, getDisplayName } from '@/lib/format';
import type {
  AdminAnalyticsData,
  AdminUserActionResponse,
  AdminUserItem,
  AdminUsersResponse,
  BackendUserRole,
} from '@/types/api';

const ROLE_TABS: Array<{ label: string; value: string }> = [
  { label: 'All Users', value: '' },
  { label: 'Aggregators', value: 'aggregator' },
  { label: 'Corporate Buyers', value: 'buyer' },
  { label: 'Consumers', value: 'consumer' },
  { label: 'Farmers', value: 'farmer' },
  { label: 'Dealers', value: 'dealer' },
  { label: 'Admins', value: 'admin' },
];

const ASSIGNABLE_ROLES: Array<{
  value: BackendUserRole;
  label: string;
  description: string;
}> = [
  {
    value: 'aggregator',
    label: 'Field Aggregator',
    description: 'Field intake logging, farmer registry & hub dispatch',
  },
  {
    value: 'buyer',
    label: 'Corporate Buyer',
    description: 'Bulk procurement, supply matching & QR GRN verification',
  },
  {
    value: 'consumer',
    label: 'Retail Consumer',
    description: 'Marketplace shopping, wishlist & direct checkout',
  },
  {
    value: 'farmer',
    label: 'Registered Farmer',
    description: 'Dual-wallet settlements & SMS Agri-Wallet voucher redemption',
  },
  {
    value: 'dealer',
    label: 'Agro-Input Dealer',
    description: 'Agri-Wallet voucher redemption & input supply fulfillment',
  },
  {
    value: 'admin',
    label: 'Platform Admin',
    description: 'KYC approvals, intake verifications, users & dispute resolution',
  },
  {
    value: 'super-admin',
    label: 'Super Admin',
    description: 'Full platform governance, role assignment & system oversight',
  },
];

function getStatusBadgeTone(status: string): 'green' | 'gold' | 'red' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'active') return 'green';
  if (s === 'pending') return 'gold';
  if (s === 'suspended' || s === 'rejected') return 'red';
  return 'neutral';
}

function formatRoleLabel(role: string): string {
  return role.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function getInitials(firstName?: string, lastName?: string): string {
  const f = (firstName ?? '').trim().charAt(0);
  const l = (lastName ?? '').trim().charAt(0);
  return `${f}${l}`.toUpperCase() || 'US';
}

export function AdminUsersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') ?? '');
  const [page, setPage] = useState(1);
  const limit = 15;

  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Action menus & modals
  const [openMenuUserId, setOpenMenuUserId] = useState<string | null>(null);
  const [viewUser, setViewUser] = useState<AdminUserItem | null>(null);

  const [roleModalUser, setRoleModalUser] = useState<AdminUserItem | null>(null);
  const [selectedRole, setSelectedRole] = useState<BackendUserRole>('consumer');
  const [isSavingRole, setIsSavingRole] = useState(false);

  const [suspendUser, setSuspendUser] = useState<AdminUserItem | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [isSuspending, setIsSuspending] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  useEffect(() => {
    const q = searchParams.get('q') ?? '';
    if (q !== searchQuery) {
      setSearchQuery(q);
    }
    // Sync only when URL query changes from header search
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (roleFilter) params.set('role', roleFilter);
      if (statusFilter) params.set('status', statusFilter);

      const res = await api.get<AdminUsersResponse>(`/admin/users?${params.toString()}`);
      setUsers(res.data.users ?? []);
      setTotal(res.data.total ?? 0);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to load user directory.');
    } finally {
      setIsLoading(false);
    }
  }, [page, roleFilter, statusFilter]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    api
      .get<AdminAnalyticsData>('/admin/analytics')
      .then((res) => setAnalytics(res.data))
      .catch(() => {});
  }, []);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const fullName = `${u.firstName} ${u.lastName}`.toLowerCase();
      return (
        fullName.includes(q) ||
        (u.email ?? '').toLowerCase().includes(q) ||
        (u.phone ?? '').toLowerCase().includes(q) ||
        (u.publicId ?? '').toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(total, page * limit);

  const handleOpenRoleModal = (u: AdminUserItem) => {
    setOpenMenuUserId(null);
    setRoleModalUser(u);
    setSelectedRole(toBackendRole(u.role));
  };

  const handleConfirmRoleChange = async () => {
    if (!roleModalUser) return;
    if (toBackendRole(roleModalUser.role) === selectedRole) {
      showToast('Select a different role before saving.', 'info');
      return;
    }

    setIsSavingRole(true);
    try {
      const res = await api.patch<AdminUserActionResponse>(
        `/admin/users/${roleModalUser.id}/role`,
        { role: selectedRole },
      );
      showToast(res.data.message || res.message, 'success');
      setRoleModalUser(null);
      await fetchUsers();
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Unable to update user role.', 'error');
    } finally {
      setIsSavingRole(false);
    }
  };

  const handleConfirmSuspend = async () => {
    if (!suspendUser) return;
    const trimmed = suspendReason.trim();
    if (trimmed.length > 0 && trimmed.length < 5) {
      showToast('Suspension reason must be at least 5 characters when provided.', 'error');
      return;
    }

    setIsSuspending(true);
    try {
      const res = await api.patch<AdminUserActionResponse>(
        `/admin/users/${suspendUser.id}/suspend`,
        trimmed ? { reason: trimmed } : {},
      );
      showToast(res.data.message || 'User suspended.', 'success');
      setSuspendUser(null);
      setSuspendReason('');
      await fetchUsers();
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Unable to suspend user.', 'error');
    } finally {
      setIsSuspending(false);
    }
  };

  const handleActivateUser = async (u: AdminUserItem) => {
    setOpenMenuUserId(null);
    setActivatingId(u.id);
    try {
      const res = await api.patch<AdminUserActionResponse>(`/admin/users/${u.id}/activate`);
      showToast(res.data.message || 'User account activated.', 'success');
      await fetchUsers();
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Unable to activate user.', 'error');
    } finally {
      setActivatingId(null);
    }
  };

  return (
    <div className="space-y-6" onClick={() => openMenuUserId && setOpenMenuUserId(null)}>
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-widest text-[#164225] uppercase">
            Access & Governance
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
            Users Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Search accounts, assign ecosystem roles, or suspend compromised credentials.
          </p>
        </div>
        <Badge tone="neutral">{total} total accounts</Badge>
      </div>

      {/* Filters Bar */}
      <Card className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap gap-2">
          {ROLE_TABS.map((tab) => {
            const active = roleFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => {
                  setRoleFilter(tab.value);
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

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                const next = e.target.value;
                setSearchQuery(next);
                if (!next && searchParams.has('q')) {
                  searchParams.delete('q');
                  setSearchParams(searchParams, { replace: true });
                }
              }}
              placeholder="Filter current page by name, email, phone, or Public ID..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#164225] focus:outline-none focus:ring-2 focus:ring-[#164225]/15"
            />
          </div>

          <select
            aria-label="Filter users by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#164225] focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </Card>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Users Table */}
      <Card className="overflow-hidden p-0">
        {isLoading ? (
          <div className="flex min-h-[260px] items-center justify-center">
            <Spinner size="md" label="Loading users..." />
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">No matching users found</p>
            <p className="mt-1 text-xs text-slate-500">
              Try adjusting your role filter, status filter, or search term.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3.5">Name</th>
                  <th className="px-6 py-3.5">Email / Phone</th>
                  <th className="px-6 py-3.5">Role</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Joined On</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const fullName = getDisplayName(u);
                  const isSuspended = u.status.toLowerCase() === 'suspended';
                  const isMenuOpen = openMenuUserId === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-[#164225]">
                            {getInitials(u.firstName, u.lastName)}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{fullName}</p>
                            <div className="mt-0.5">
                              <PublicIdBadge publicId={u.publicId} />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-slate-800">{u.email || '—'}</p>
                        <p className="text-xs text-slate-500">{u.phone || 'No phone on file'}</p>
                      </td>
                      <td className="px-6 py-4">
                        <Badge tone="neutral">{formatRoleLabel(u.role)}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <Badge tone={getStatusBadgeTone(u.status)}>
                          {u.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500">
                        {formatDate(u.createdAt)}
                      </td>
                      <td className="relative px-6 py-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuUserId(isMenuOpen ? null : u.id);
                            }}
                            aria-label={`Actions for ${fullName}`}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-100 cursor-pointer"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </button>
                        </div>

                        {isMenuOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-6 z-20 mt-1 w-48 rounded-xl border border-slate-200 bg-white py-1.5 text-left shadow-xl"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuUserId(null);
                                setViewUser(u);
                              }}
                              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5 text-slate-400" />
                              View user details
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenRoleModal(u)}
                              className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              <UserCog className="h-3.5 w-3.5 text-[#164225]" />
                              Change role
                            </button>
                            {isSuspended || u.status.toLowerCase() === 'pending' ? (
                              <button
                                type="button"
                                disabled={activatingId === u.id}
                                onClick={() => void handleActivateUser(u)}
                                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                Activate user
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuUserId(null);
                                  setSuspendReason('');
                                  setSuspendUser(u);
                                }}
                                className="flex w-full items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                              >
                                <UserX className="h-3.5 w-3.5" />
                                Suspend user
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-3.5 text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-800">{startIdx}</strong>–
            <strong className="text-slate-800">{endIdx}</strong> of{' '}
            <strong className="text-slate-800">{total}</strong> users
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

      {/* Bottom 3 Ecosystem Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Field Aggregators</p>
          <p className="mt-1.5 font-heading text-2xl font-bold text-slate-900">
            {analytics?.users.totalAggregators ?? '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Field intake & dispatch agents</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Corporate & Retail Buyers</p>
          <p className="mt-1.5 font-heading text-2xl font-bold text-slate-900">
            {analytics
              ? analytics.users.totalBuyers + analytics.users.totalConsumers
              : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {analytics?.users.totalBuyers ?? 0} corporate •{' '}
            {analytics?.users.totalConsumers ?? 0} retail
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Farmers & Agro-Dealers</p>
          <p className="mt-1.5 font-heading text-2xl font-bold text-slate-900">
            {analytics
              ? analytics.users.totalFarmers + analytics.users.totalDealers
              : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {analytics?.users.totalFarmers ?? 0} farmers • {analytics?.users.totalDealers ?? 0}{' '}
            dealers
          </p>
        </Card>
      </div>

      {/* View User Modal */}
      <Modal
        isOpen={Boolean(viewUser)}
        onClose={() => setViewUser(null)}
        title="User Account Details"
        maxWidthClass="max-w-lg"
      >
        {viewUser && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#164225] text-sm font-bold text-white">
                {getInitials(viewUser.firstName, viewUser.lastName)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-heading text-base font-bold text-slate-900">
                  {getDisplayName(viewUser)}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <PublicIdBadge publicId={viewUser.publicId} />
                  <Badge tone="neutral">{formatRoleLabel(viewUser.role)}</Badge>
                  <Badge tone={getStatusBadgeTone(viewUser.status)}>
                    {viewUser.status.toUpperCase()}
                  </Badge>
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-white p-4 text-xs">
              <div>
                <dt className="text-slate-400">Email</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{viewUser.email || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Phone</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{viewUser.phone || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Joined On</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {formatDateTime(viewUser.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Last Login</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {formatDateTime(viewUser.lastLoginAt)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const target = viewUser;
                  setViewUser(null);
                  handleOpenRoleModal(target);
                }}
              >
                Change Role
              </Button>
              {viewUser.status.toLowerCase() === 'suspended' ? (
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={activatingId === viewUser.id}
                  onClick={async () => {
                    await handleActivateUser(viewUser);
                    setViewUser(null);
                  }}
                >
                  Activate Account
                </Button>
              ) : (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    const target = viewUser;
                    setViewUser(null);
                    setSuspendReason('');
                    setSuspendUser(target);
                  }}
                >
                  Suspend Account
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Change User Role Modal (matching roless.png) */}
      <Modal
        isOpen={Boolean(roleModalUser)}
        onClose={() => setRoleModalUser(null)}
        title="Change User Role"
        maxWidthClass="max-w-lg"
      >
        {roleModalUser && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#164225] text-xs font-bold text-white">
                  {getInitials(roleModalUser.firstName, roleModalUser.lastName)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {getDisplayName(roleModalUser)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {roleModalUser.email || roleModalUser.phone}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <PublicIdBadge publicId={roleModalUser.publicId} />
              </div>
            </div>

            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {ASSIGNABLE_ROLES.map((option) => {
                const isSelected = selectedRole === option.value;
                return (
                  <label
                    key={option.value}
                    className={`flex items-start gap-3 rounded-xl border p-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#164225] bg-brand-light'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="target-role"
                      value={option.value}
                      checked={isSelected}
                      onChange={() => setSelectedRole(option.value)}
                      className="mt-1 h-4 w-4 accent-[#164225]"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-900">{option.label}</span>
                        {toBackendRole(roleModalUser.role) === option.value && (
                          <span className="text-[11px] font-medium text-[#164225]">Current</span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">{option.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Changing a user&apos;s role immediately invalidates all of their active login
                sessions.
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={() => setRoleModalUser(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={isSavingRole}
                onClick={handleConfirmRoleChange}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Save Role
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Suspend User Modal */}
      <Modal
        isOpen={Boolean(suspendUser)}
        onClose={() => setSuspendUser(null)}
        title="Suspend User Account"
        maxWidthClass="max-w-md"
      >
        {suspendUser && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>
                Suspending <strong>{getDisplayName(suspendUser)}</strong> will immediately revoke
                all active sessions and block sign-in.
              </span>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="suspend-reason" className="block text-xs font-semibold text-slate-700">
                Suspension Reason (optional, min 5 characters if provided)
              </label>
              <textarea
                id="suspend-reason"
                rows={3}
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="e.g. Unverified bank account mismatch flagged during compliance review"
                className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#164225] focus:outline-none focus:ring-2 focus:ring-[#164225]/15"
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setSuspendUser(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={isSuspending}
                onClick={handleConfirmSuspend}
              >
                Confirm Suspension
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
