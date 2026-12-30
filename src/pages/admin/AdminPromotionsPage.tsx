import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { CheckCircle2, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { ApiClientError, api } from '@/lib/api';
import { formatDate, formatNgn, formatShortRef } from '@/lib/format';
import type { PromotionCampaignItem, PromotionsResponse } from '@/types/api';

const STATUS_TABS = [
  { label: 'All Campaigns', value: '' },
  { label: 'Pending Review', value: 'pending' },
  { label: 'Active', value: 'active' },
  { label: 'Expired', value: 'expired' },
  { label: 'Rejected', value: 'rejected' },
];

const TYPE_LABELS: Record<string, string> = {
  sponsored_listing: 'Sponsored Listing',
  featured_product: 'Featured Product',
  promotional_campaign: 'Promotional Campaign',
};

function getPromotionTone(status: string): 'green' | 'gold' | 'red' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'active') return 'green';
  if (s === 'pending') return 'gold';
  if (s === 'rejected') return 'red';
  return 'neutral';
}

export function AdminPromotionsPage() {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('');
  const [campaigns, setCampaigns] = useState<PromotionCampaignItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<PromotionCampaignItem | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  const fetchCampaigns = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get<PromotionsResponse>('/admin/promotions', {
        query: { status: statusFilter || undefined },
      });
      setCampaigns(res.data?.campaigns ?? []);
      setTotal(res.data?.total ?? 0);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Unable to load promotion campaigns.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void fetchCampaigns();
  }, [fetchCampaigns]);

  const handleApprove = async (campaign: PromotionCampaignItem) => {
    setApprovingId(campaign.id);
    try {
      await api.patch(`/admin/promotions/${campaign.id}/approve`);
      showToast('Promotion campaign approved and activated.', 'success');
      await fetchCampaigns();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to approve promotion.',
        'error',
      );
    } finally {
      setApprovingId(null);
    }
  };

  const handleRejectSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (rejectReason.trim().length < 5) {
      showToast('Please enter a rejection reason (min. 5 characters).', 'error');
      return;
    }

    setIsRejecting(true);
    try {
      await api.patch(`/admin/promotions/${rejectTarget.id}/reject`, {
        reason: rejectReason.trim(),
      });
      showToast('Promotion campaign rejected.', 'success');
      setRejectTarget(null);
      setRejectReason('');
      await fetchCampaigns();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to reject promotion.',
        'error',
      );
    } finally {
      setIsRejecting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#164225]">
            Sponsored Promotions &amp; Ads
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review field-verified aggregator promotion requests. Payments never override listing verification.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void fetchCampaigns()}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh
        </Button>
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
        <span className="text-xs font-medium text-slate-500">{total} campaign(s)</span>
      </div>

      {/* Campaigns Table */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex min-h-[220px] items-center justify-center">
            <Spinner label="Loading campaigns..." />
          </div>
        ) : errorMsg ? (
          <div className="p-8 text-center text-sm text-red-600">{errorMsg}</div>
        ) : campaigns.length === 0 ? (
          <div className="p-10 text-center">
            <Sparkles className="mx-auto h-9 w-9 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">No campaigns found</p>
            <p className="mt-1 text-xs text-slate-500">
              Submitted aggregator sponsored listing campaigns will appear here for review.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Campaign Type</th>
                  <th className="px-4 py-3">Listing / Aggregator</th>
                  <th className="px-4 py-3">Fee &amp; Duration</th>
                  <th className="px-4 py-3">Performance</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.map((c) => {
                  const isPending = c.status.toLowerCase() === 'pending';
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {TYPE_LABELS[c.type] ?? c.type}
                        </p>
                        <p className="text-[11px] text-slate-400">Priority {c.priority}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-[11px] text-slate-700">
                        <div>{formatShortRef('LST', c.listingId)}</div>
                        <div className="text-slate-400">{formatShortRef('AGG', c.aggregatorId)}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-[#164225]">{formatNgn(c.amountPaid)}</p>
                        <p className="text-[11px] text-slate-500">{c.durationDays} day(s)</p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        <div>{c.impressions} impressions</div>
                        <div className="text-[11px] text-slate-400">{c.clicks} clicks</div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {c.startsAt && c.endsAt
                          ? `${formatDate(c.startsAt)} → ${formatDate(c.endsAt)}`
                          : `Requested ${formatDate(c.createdAt)}`}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={getPromotionTone(c.status)}>{c.status.toUpperCase()}</Badge>
                        {c.rejectionReason && (
                          <p className="mt-1 max-w-[180px] text-[11px] text-red-600">
                            {c.rejectionReason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          {isPending ? (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                isLoading={approvingId === c.id}
                                onClick={() => void handleApprove(c)}
                                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                              >
                                Approve
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setRejectTarget(c);
                                  setRejectReason('');
                                }}
                                leftIcon={<XCircle className="h-3.5 w-3.5 text-red-600" />}
                                className="border-red-200 text-red-700 hover:bg-red-50"
                              >
                                Reject
                              </Button>
                            </>
                          ) : (
                            <span className="text-[11px] text-slate-400">Reviewed</span>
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

      {/* Reject Reason Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title="Reject Promotion Campaign"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRejectSubmit} className="space-y-4 text-xs">
          <p className="text-slate-600">
            Provide a clear reason for rejecting this campaign request.
          </p>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Rejection Reason</label>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Listing verification requires updated warehouse photos."
              required
              className="w-full rounded-lg border border-slate-200 p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#164225] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setRejectTarget(null)}
            >
              Cancel
            </Button>
            <Button variant="danger" size="sm" type="submit" isLoading={isRejecting}>
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
