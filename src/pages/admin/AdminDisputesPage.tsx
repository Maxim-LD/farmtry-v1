import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Phone,
  Scale,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { ApiClientError, api } from '@/lib/api';
import {
  exportRowsToExcel,
  formatDate,
  formatDateTime,
  formatNgn,
  formatShortRef,
  formatWeightKg,
} from '@/lib/format';
import type {
  AdminDisputeItem,
  AdminDisputesResponse,
  DisputeActionResponse,
} from '@/types/api';

const DISPUTE_TABS = [
  { label: 'All Cases', value: '' },
  { label: 'Open', value: 'open' },
  { label: 'Under Review', value: 'under_review' },
  { label: 'Resolved', value: 'resolved' },
  { label: 'Dismissed', value: 'dismissed' },
];

function getDisputeStatusTone(status: string): 'green' | 'gold' | 'red' | 'blue' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'resolved') return 'green';
  if (s === 'open') return 'red';
  if (s === 'under_review') return 'gold';
  if (s === 'dismissed') return 'neutral';
  return 'blue';
}

export function AdminDisputesPage() {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 15;

  const [disputes, setDisputes] = useState<AdminDisputeItem[]>([]);
  const [total, setTotal] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Mediation action state
  const [notes, setNotes] = useState('');
  const [customRefundAmount, setCustomRefundAmount] = useState('');
  const [submittingAction, setSubmittingAction] = useState<
    'refund' | 'resolve' | 'dismiss' | null
  >(null);

  const fetchDisputes = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (statusFilter) params.set('status', statusFilter);

      const res = await api.get<AdminDisputesResponse>(`/admin/disputes?${params.toString()}`);
      const list = res.data.disputes ?? [];
      setDisputes(list);
      setTotal(res.data.total ?? 0);
      setSelectedId((prev) => {
        if (prev && list.some((d) => d.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to load disputes.');
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void fetchDisputes();
  }, [fetchDisputes]);

  const filteredDisputes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return disputes;
    return disputes.filter(
      (d) =>
        d.reason.toLowerCase().includes(q) ||
        d.contactPhone.toLowerCase().includes(q) ||
        d.raisedByRole.toLowerCase().includes(q) ||
        formatShortRef('#DSP', d.id).toLowerCase().includes(q),
    );
  }, [disputes, searchQuery]);

  const selectedDispute = useMemo(
    () =>
      filteredDisputes.find((d) => d.id === selectedId) ??
      disputes.find((d) => d.id === selectedId) ??
      filteredDisputes[0] ??
      null,
    [filteredDisputes, disputes, selectedId],
  );

  // Reset mediation notes when switching disputes
  useEffect(() => {
    setNotes('');
    setCustomRefundAmount('');
  }, [selectedDispute?.id]);

  const stats = useMemo(() => {
    let activeCount = 0;
    let resolvedCount = 0;
    let refundedSum = 0;
    for (const d of disputes) {
      const s = d.status.toLowerCase();
      if (s === 'open' || s === 'under_review') activeCount += 1;
      if (s === 'resolved') resolvedCount += 1;
      if (d.refundStatus === 'refunded' && typeof d.refundAmount === 'number') {
        refundedSum += d.refundAmount;
      }
    }
    return { activeCount, resolvedCount, refundedSum };
  }, [disputes]);

  const handleExportCsv = () => {
    if (filteredDisputes.length === 0) {
      showToast('No disputes on the current view to export.', 'info');
      return;
    }
    exportRowsToExcel(
      `farmtry-disputes-page-${page}.xlsx`,
      [
        'Ticket Ref',
        'Raised By',
        'Contact Phone',
        'Reason',
        'Reported Weight (kg)',
        'Status',
        'Refund Status',
        'Refund Amount (NGN)',
        'Created At',
      ],
      filteredDisputes.map((d) => [
        formatShortRef('#DSP', d.id),
        d.raisedByRole,
        d.contactPhone,
        d.reason,
        d.reportedWeightKg ?? '',
        d.status,
        d.refundStatus,
        d.refundAmount ?? '',
        formatDateTime(d.createdAt),
      ]),
      'Disputes',
    );
    showToast('Dispute case log CSV exported.', 'success');
  };

  const handleResolve = async (issueRefund: boolean) => {
    if (!selectedDispute) return;
    const parsedRefund = customRefundAmount.trim() ? Number(customRefundAmount) : undefined;
    if (issueRefund && parsedRefund !== undefined && (!Number.isFinite(parsedRefund) || parsedRefund <= 0)) {
      showToast('Custom refund amount must be greater than zero.', 'error');
      return;
    }

    setSubmittingAction(issueRefund ? 'refund' : 'resolve');
    try {
      const res = await api.patch<DisputeActionResponse>(
        `/admin/disputes/${selectedDispute.id}/resolve`,
        {
          notes: notes.trim() || undefined,
          issueRefund,
          ...(issueRefund && parsedRefund ? { refundAmount: parsedRefund } : {}),
        },
      );
      showToast(`${res.data.message} (Audit: ${res.data.auditRef})`, 'success');
      setNotes('');
      setCustomRefundAmount('');
      await fetchDisputes();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to resolve dispute.',
        'error',
      );
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleDismiss = async () => {
    if (!selectedDispute) return;
    setSubmittingAction('dismiss');
    try {
      const res = await api.patch<DisputeActionResponse>(
        `/admin/disputes/${selectedDispute.id}/dismiss`,
        { notes: notes.trim() || undefined },
      );
      showToast(`${res.data.message} (Audit: ${res.data.auditRef})`, 'success');
      setNotes('');
      await fetchDisputes();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to dismiss dispute.',
        'error',
      );
    } finally {
      setSubmittingAction(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const canMediate =
    selectedDispute &&
    (selectedDispute.status.toLowerCase() === 'open' ||
      selectedDispute.status.toLowerCase() === 'under_review');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold tracking-widest text-[#164225] uppercase">
              Payment Protection &amp; Compliance
            </span>
            <Badge tone={stats.activeCount > 0 ? 'gold' : 'green'}>
              {stats.activeCount} Active Cases
            </Badge>
          </div>
          <h1 className="mt-1 font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
            Dispute Resolution
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Review buyer and aggregator claims, inspect case history, and process settlement
            releases or refunds.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleExportCsv}
          leftIcon={<Download className="h-4 w-4" />}
        >
          Export Case Log
        </Button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Disputes</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">{total}</p>
            </div>
            <span className="rounded-xl bg-slate-100 p-2.5 text-slate-700">
              <Scale className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">Recorded across buyers &amp; aggregators</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Active Mediation Queue</p>
              <p className="mt-2 font-heading text-3xl font-bold text-red-700">
                {stats.activeCount}
              </p>
            </div>
            <span className="rounded-xl bg-red-50 p-2.5 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">Open or under review on this page</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Resolved Cases</p>
              <p className="mt-2 font-heading text-3xl font-bold text-[#164225]">
                {stats.resolvedCount}
              </p>
            </div>
            <span className="rounded-xl bg-brand-light p-2.5 text-[#164225]">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">Settled with audit trail</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Refunded Volume</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">
                {formatNgn(stats.refundedSum)}
              </p>
            </div>
            <span className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
              <ShieldCheck className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">Processed buyer order refunds</p>
        </Card>
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Filter + Tickets List */}
        <Card className="flex flex-col justify-between space-y-4 p-5 xl:col-span-7">
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tickets by ref, reason, role, or contact phone..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#164225] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {DISPUTE_TABS.map((tab) => {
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
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          {isLoading ? (
            <div className="flex min-h-[260px] items-center justify-center">
              <Spinner size="md" label="Loading dispute tickets..." />
            </div>
          ) : filteredDisputes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-brand-leaf" />
              <p className="mt-2 text-sm font-medium text-slate-700">
                No disputes match these filters
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-100">
              {filteredDisputes.map((d) => {
                const isSelected = selectedDispute?.id === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelectedId(d.id)}
                    className={`flex w-full items-start justify-between gap-4 p-4 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-brand-light' : 'bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#164225]">
                          {formatShortRef('#DSP', d.id)}
                        </span>
                        <Badge tone="neutral">{d.raisedByRole.toUpperCase()}</Badge>
                        <Badge tone={getDisputeStatusTone(d.status)}>
                          {d.status.replace(/_/g, ' ').toUpperCase()}
                        </Badge>
                      </div>
                      <p className="font-medium text-slate-900 line-clamp-1">{d.reason}</p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {d.contactPhone}
                        </span>
                        {d.reportedWeightKg !== undefined && (
                          <span>Weight: {formatWeightKg(d.reportedWeightKg)}</span>
                        )}
                        <span>Opened {formatDate(d.createdAt)}</span>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {d.refundStatus === 'refunded' && d.refundAmount ? (
                        <p className="text-xs font-bold text-red-700">
                          Refunded {formatNgn(d.refundAmount)}
                        </p>
                      ) : (
                        <span className="text-xs font-semibold text-[#164225]">Inspect →</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>
              Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({total} cases)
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

        {/* Right: Sticky Case Mediation Panel */}
        <Card className="space-y-5 p-5 sm:p-6 xl:col-span-5 xl:sticky xl:top-20 xl:self-start">
          {!selectedDispute ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Select a dispute ticket from the list to inspect case details and mediate.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <p className="font-heading text-xl font-bold text-slate-900">
                    Case {formatShortRef('#DSP', selectedDispute.id)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {selectedDispute.orderId
                      ? `Linked Order: ${formatShortRef('#ORD', selectedDispute.orderId)}`
                      : selectedDispute.logId
                        ? `Linked Intake Log: ${formatShortRef('LOG', selectedDispute.logId)}`
                        : 'Platform Claim'}
                  </p>
                </div>
                <Badge tone={getDisputeStatusTone(selectedDispute.status)}>
                  {selectedDispute.status.replace(/_/g, ' ').toUpperCase()}
                </Badge>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <div>
                  <dt className="text-slate-400">Raised By</dt>
                  <dd className="mt-0.5 font-semibold capitalize text-slate-900">
                    {selectedDispute.raisedByRole}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Contact Phone</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {selectedDispute.contactPhone}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Reported Weight</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">
                    {selectedDispute.reportedWeightKg !== undefined
                      ? formatWeightKg(selectedDispute.reportedWeightKg)
                      : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Refund Status</dt>
                  <dd className="mt-0.5 font-semibold capitalize text-slate-900">
                    {selectedDispute.refundStatus}
                    {selectedDispute.refundAmount
                      ? ` (${formatNgn(selectedDispute.refundAmount)})`
                      : ''}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">Claim Reason</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">{selectedDispute.reason}</dd>
                </div>
                {selectedDispute.notes && (
                  <div className="col-span-2">
                    <dt className="text-slate-400">Initial Notes</dt>
                    <dd className="mt-0.5 text-slate-700">{selectedDispute.notes}</dd>
                  </div>
                )}
              </dl>

              {/* Chronological Timeline */}
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <Clock className="h-3.5 w-3.5" />
                  Case Timeline
                </p>
                <div className="mt-3 space-y-2.5 border-l-2 border-slate-200 pl-3.5">
                  <div className="text-xs">
                    <p className="font-semibold text-slate-800">
                      Dispute Logged ({selectedDispute.raisedByRole})
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {formatDateTime(selectedDispute.createdAt)}
                    </p>
                  </div>

                  {selectedDispute.caseHistory.map((entry, idx) => (
                    <div key={`${entry.createdAt}-${idx}`} className="text-xs">
                      <p className="font-semibold capitalize text-[#164225]">
                        {entry.action.replace(/_/g, ' ')} ({entry.actorRole})
                      </p>
                      {entry.notes && <p className="text-slate-600">{entry.notes}</p>}
                      <p className="text-[11px] text-slate-400">
                        {formatDateTime(entry.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Admin Mediation Controls */}
              {canMediate ? (
                <div className="space-y-3 border-t border-slate-100 pt-4">
                  <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    Admin Mediation Actions
                  </p>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="dispute-notes"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Arbitrator Settlement Note (optional)
                    </label>
                    <textarea
                      id="dispute-notes"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Record inspection outcome or refund rationale..."
                      className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 focus:border-[#164225] focus:outline-none"
                    />
                  </div>

                  <Input
                    label="Custom Refund Amount in ₦ (leave blank for full linked order refund)"
                    type="number"
                    min={1}
                    placeholder="Optional partial refund amount"
                    value={customRefundAmount}
                    onChange={(e) => setCustomRefundAmount(e.target.value)}
                  />

                  <div className="space-y-2 pt-1">
                    <Button
                      variant="primary"
                      fullWidth
                      isLoading={submittingAction === 'refund'}
                      disabled={submittingAction !== null}
                      onClick={() => void handleResolve(true)}
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                    >
                      Approve Refund &amp; Resolve
                    </Button>

                    <Button
                      variant="outline"
                      fullWidth
                      isLoading={submittingAction === 'resolve'}
                      disabled={submittingAction !== null}
                      onClick={() => void handleResolve(false)}
                      leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    >
                      Resolve Without Refund (Release to Supplier)
                    </Button>

                    <Button
                      variant="ghost"
                      fullWidth
                      isLoading={submittingAction === 'dismiss'}
                      disabled={submittingAction !== null}
                      onClick={() => void handleDismiss()}
                      leftIcon={<XCircle className="h-4 w-4 text-slate-500" />}
                      className="border border-slate-200"
                    >
                      Dismiss Dispute
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-brand-leaf/30 bg-brand-light p-3.5 text-xs text-[#164225]">
                  This case has been finalized ({selectedDispute.status}) and recorded in the audit
                  ledger.
                </div>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
