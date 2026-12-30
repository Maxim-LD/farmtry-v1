import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import {
  Ban,
  Copy,
  KeyRound,
  Link2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { ApiClientError, api } from '@/lib/api';
import { formatDate, formatDateTime, formatShortRef } from '@/lib/format';
import type { AggregatorInviteItem, AggregatorInvitesResponse } from '@/types/api';

const STATUS_TABS = [
  { label: 'All Invites', value: '' },
  { label: 'Active', value: 'active' },
  { label: 'Used', value: 'used' },
  { label: 'Revoked', value: 'revoked' },
];

function getInviteTone(status: string): 'green' | 'gold' | 'red' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'used') return 'green';
  if (s === 'active' || s === 'pending') return 'gold';
  if (s === 'revoked') return 'red';
  return 'neutral';
}

export function AdminInvitesPage() {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('');
  const [invites, setInvites] = useState<AggregatorInviteItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // Create Invite modal
  const [createOpen, setCreateOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [zone, setZone] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('7');
  const [isCreating, setIsCreating] = useState(false);

  const fetchInvites = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get<AggregatorInvitesResponse>('/admin/invites/aggregator', {
        query: { status: statusFilter || undefined },
      });
      setInvites(res.data?.invites ?? []);
      setTotal(res.data?.total ?? 0);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Unable to load aggregator invites.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void fetchInvites();
  }, [fetchInvites]);

  const handleCreateInvite = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const daysNum = Number(expiresInDays) || 7;
    setIsCreating(true);
    try {
      const res = await api.post<AggregatorInviteItem>('/admin/invites/aggregator', {
        email: email.trim().toLowerCase() || undefined,
        zone: zone.trim() || undefined,
        expiresInDays: Math.min(90, Math.max(1, daysNum)),
      });
      showToast(`Invite code ${res.data?.code ?? ''} created.`, 'success');
      setCreateOpen(false);
      setEmail('');
      setZone('');
      setExpiresInDays('7');
      await fetchInvites();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to generate invite code.',
        'error',
      );
    } finally {
      setIsCreating(false);
    }
  };

  const handleRevoke = async (invite: AggregatorInviteItem) => {
    setRevokingId(invite.id);
    try {
      await api.patch(`/admin/invites/aggregator/${invite.id}/revoke`);
      showToast(`Invite ${invite.code} revoked.`, 'success');
      await fetchInvites();
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Unable to revoke invite.', 'error');
    } finally {
      setRevokingId(null);
    }
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied to clipboard.`, 'success');
    } catch {
      showToast(`${label}: ${text}`, 'info');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#164225]">
            Aggregator Invite Codes
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Control Field Aggregator onboarding with single-use invite codes and pre-assigned zones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchInvites()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setCreateOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Generate Invite Code
          </Button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.label}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#164225] text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <span className="text-xs font-medium text-slate-500">{total} invite(s)</span>
      </div>

      {/* Invites List */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex min-h-[220px] items-center justify-center">
            <Spinner label="Loading invite codes..." />
          </div>
        ) : errorMsg ? (
          <div className="p-8 text-center text-sm text-red-600">{errorMsg}</div>
        ) : invites.length === 0 ? (
          <div className="p-10 text-center">
            <KeyRound className="mx-auto h-9 w-9 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">No invite codes found</p>
            <p className="mt-1 text-xs text-slate-500">
              Generate an invite code to onboard a new verified Field Aggregator.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Invite Code</th>
                  <th className="px-4 py-3">Restricted Email</th>
                  <th className="px-4 py-3">Zone / LGA</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3">Used Info</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invites.map((invite) => {
                  const joinUrl = `${window.location.origin}/aggregator/join?code=${encodeURIComponent(
                    invite.code,
                  )}`;
                  const isPending =
                    invite.status.toLowerCase() === 'active' ||
                    invite.status.toLowerCase() === 'pending';

                  return (
                    <tr key={invite.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5 font-mono font-bold text-[#164225]">
                        {invite.code}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        {invite.email || <span className="text-slate-400">Any email</span>}
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        {invite.zone || <span className="text-slate-400">Any zone</span>}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={getInviteTone(invite.status)}>
                          {invite.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{formatDate(invite.expiresAt)}</td>
                      <td className="px-4 py-3.5 text-slate-500">
                        {invite.usedBy
                          ? `${formatShortRef('AGG', invite.usedBy)} • ${formatDateTime(invite.usedAt)}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void copyText(invite.code, 'Invite code')}
                            title="Copy invite code"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Copy className="h-3 w-3" />
                            Code
                          </button>
                          <button
                            type="button"
                            onClick={() => void copyText(joinUrl, 'Invite link')}
                            title="Copy direct join link"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            <Link2 className="h-3 w-3" />
                            Link
                          </button>
                          {isPending && (
                            <Button
                              variant="outline"
                              size="sm"
                              isLoading={revokingId === invite.id}
                              onClick={() => void handleRevoke(invite)}
                              leftIcon={<Ban className="h-3 w-3 text-red-600" />}
                              className="border-red-200 text-red-700 hover:bg-red-50"
                            >
                              Revoke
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
      </Card>

      {/* Generate Invite Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Generate Field Aggregator Invite"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateInvite} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              Lock to Email Address <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="agent@example.com"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#164225] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              Suggested Operational Zone{' '}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              placeholder="e.g. Oyo / Oke Ogun"
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#164225] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-700">Expires In (Days)</label>
            <input
              type="number"
              min={1}
              max={90}
              value={expiresInDays}
              onChange={(e) => setExpiresInDays(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#164225] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" type="button" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={isCreating}>
              Generate Code
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
