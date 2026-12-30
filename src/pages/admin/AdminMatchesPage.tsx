import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GitCompareArrows,
  Layers,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { ApiClientError, api } from '@/lib/api';
import { formatDateTime, formatShortRef, formatWeightKg } from '@/lib/format';
import type {
  AdminAnalyticsData,
  AdminAutoMatchResponse,
  AdminIntakeLogItem,
  AdminIntakeLogsResponse,
  AdminMatchItem,
  AdminMatchMetrics,
  AdminMatchesResponse,
} from '@/types/api';

const MATCH_STATUS_TABS = [
  { label: 'All Batches', value: '' },
  { label: 'Pending', value: 'pending' },
  { label: 'Accepted', value: 'accepted' },
  { label: 'Completed', value: 'completed' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Failed', value: 'failed' },
];

function getMatchStatusTone(status: string): 'green' | 'gold' | 'red' | 'blue' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'completed') return 'green';
  if (s === 'accepted') return 'blue';
  if (s === 'pending') return 'gold';
  if (s === 'rejected' || s === 'failed') return 'red';
  return 'neutral';
}

function getUrgencyTone(tier: string): 'red' | 'gold' | 'green' {
  const t = tier.toLowerCase();
  if (t === 'high') return 'red';
  if (t === 'medium') return 'gold';
  return 'green';
}

export function AdminMatchesPage() {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 15;

  const [metrics, setMetrics] = useState<AdminMatchMetrics>({
    totalMatches: 0,
    acceptedOrCompleted: 0,
    failedOrRejected: 0,
    successRatePercent: 0,
  });
  const [matches, setMatches] = useState<AdminMatchItem[]>([]);
  const [total, setTotal] = useState(0);
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reassign Buyer modal
  const [reassignTarget, setReassignTarget] = useState<AdminMatchItem | null>(null);
  const [targetBuyerId, setTargetBuyerId] = useState('');
  const [isReassigning, setIsReassigning] = useState(false);

  // Trigger Auto-Match modal
  const [autoMatchOpen, setAutoMatchOpen] = useState(false);
  const [verifiedLogs, setVerifiedLogs] = useState<AdminIntakeLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [selectedLogId, setSelectedLogId] = useState('');
  const [isRunningAutoMatch, setIsRunningAutoMatch] = useState(false);

  const fetchMatches = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (statusFilter) params.set('status', statusFilter);

      const res = await api.get<AdminMatchesResponse>(`/admin/matches?${params.toString()}`);
      setMetrics(res.data.metrics);
      setMatches(res.data.matches ?? []);
      setTotal(res.data.total ?? 0);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Unable to load matching engine records.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void fetchMatches();
  }, [fetchMatches]);

  useEffect(() => {
    api
      .get<AdminAnalyticsData>('/admin/analytics')
      .then((res) => setAnalytics(res.data))
      .catch(() => {});
  }, []);

  const knownBuyerIds = useMemo(() => {
    const ids = new Set<string>();
    for (const m of matches) {
      if (m.buyerId) ids.add(m.buyerId);
    }
    return Array.from(ids);
  }, [matches]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matches;
    return matches.filter(
      (m) =>
        m.category.toLowerCase().includes(q) ||
        m.zone.toLowerCase().includes(q) ||
        m.pipeline.toLowerCase().includes(q) ||
        formatShortRef('#BTC', m.id).toLowerCase().includes(q) ||
        formatShortRef('BUY', m.buyerId).toLowerCase().includes(q),
    );
  }, [matches, searchQuery]);

  const openAutoMatchModal = async () => {
    setAutoMatchOpen(true);
    setLoadingLogs(true);
    try {
      const res = await api.get<AdminIntakeLogsResponse>('/admin/logs?status=verified&limit=20');
      const items = res.data.logs ?? [];
      setVerifiedLogs(items);
      if (items.length > 0 && !selectedLogId) {
        setSelectedLogId(items[0].id);
      }
    } catch {
      showToast('Unable to fetch verified intake logs.', 'error');
    } finally {
      setLoadingLogs(false);
    }
  };

  const handleRunAutoMatch = async () => {
    const cleanId = selectedLogId.trim();
    if (!cleanId) {
      showToast('Select or enter a verified Intake Log ID first.', 'error');
      return;
    }

    setIsRunningAutoMatch(true);
    try {
      const res = await api.post<AdminAutoMatchResponse>(`/admin/matches/auto/${cleanId}`);
      showToast(
        `Auto-matching completed: ${res.data.matchesCount} buyer match(es) created.`,
        'success',
      );
      setAutoMatchOpen(false);
      await fetchMatches();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to execute auto-matching.',
        'error',
      );
    } finally {
      setIsRunningAutoMatch(false);
    }
  };

  const handleConfirmReassign = async () => {
    if (!reassignTarget) return;
    const cleanBuyerId = targetBuyerId.trim();
    if (!/^[a-f\d]{24}$/i.test(cleanBuyerId)) {
      showToast('Enter a valid 24-character Corporate Buyer Profile ID.', 'error');
      return;
    }

    setIsReassigning(true);
    try {
      const res = await api.patch<AdminMatchItem>(`/admin/matches/${reassignTarget.id}/reassign`, {
        buyerId: cleanBuyerId,
      });
      showToast(
        `Batch reassigned to ${formatShortRef('BUY', res.data.buyerId)} and reset to pending.`,
        'success',
      );
      setReassignTarget(null);
      setTargetBuyerId('');
      await fetchMatches();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to reassign supply match.',
        'error',
      );
    } finally {
      setIsReassigning(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const zones = analytics?.geographicBreakdown ?? [];
  const maxZoneKg = Math.max(1, ...zones.map((z) => z.totalKg || 0));

  // SVG Donut math for Engine Health
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    circumference - (Math.min(100, Math.max(0, metrics.successRatePercent)) / 100) * circumference;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
              Matching Engine
            </h1>
            <Badge tone="green">Autonomous v2.4 Active</Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Supervise algorithmic crop-to-buyer matching and manually reassign unfulfilled batches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void fetchMatches()}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void openAutoMatchModal()}
            leftIcon={<Sparkles className="h-4 w-4" />}
          >
            Run Auto-Match
          </Button>
        </div>
      </div>

      {/* Alert Banner when failed/rejected matches need attention */}
      {metrics.failedOrRejected > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <p className="text-xs font-bold tracking-wider text-red-800 uppercase">
                Unfulfilled Batches Requiring Attention
              </p>
              <p className="mt-0.5 text-sm text-red-700">
                {metrics.failedOrRejected} batch match(es) are rejected or failed and can be
                reassigned to another approved Corporate Buyer.
              </p>
            </div>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              setStatusFilter('rejected');
              setPage(1);
            }}
          >
            Filter Rejected Queue
          </Button>
        </div>
      )}

      {/* 4 KPI Cards (strictly backed metrics) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Algorithm Match Rate</p>
              <p className="mt-2 font-heading text-3xl font-bold text-[#164225]">
                {metrics.successRatePercent}%
              </p>
            </div>
            <span className="rounded-xl bg-brand-light p-2.5 text-[#164225]">
              <GitCompareArrows className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand-leaf"
              style={{ width: `${metrics.successRatePercent}%` }}
            />
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Failed / Rejected</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">
                {metrics.failedOrRejected}
              </p>
            </div>
            <span className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
              <AlertCircle className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">Awaiting manual buyer reassignment</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Accepted / Completed</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">
                {metrics.acceptedOrCompleted}
              </p>
            </div>
            <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">Confirmed buyer offtake allocations</p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Dispatched Matches</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">
                {metrics.totalMatches}
              </p>
            </div>
            <span className="rounded-xl bg-sky-50 p-2.5 text-sky-700">
              <Layers className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500">Across {zones.length} active intake zones</p>
        </Card>
      </div>

      {/* Engine Health Ring + Regional Hub Throughput */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="flex flex-col items-center justify-between p-6 lg:col-span-4">
          <div className="w-full">
            <h2 className="font-heading text-lg font-semibold text-slate-900">
              Engine Health &amp; Acceptance
            </h2>
            <p className="text-xs text-slate-500">
              Real-time ratio of accepted/completed matches over all generated proposals
            </p>
          </div>

          <div className="relative my-6 flex items-center justify-center">
            <svg className="h-36 w-36 -rotate-90" viewBox="0 0 132 132">
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke="#E2E8F0"
                strokeWidth="12"
              />
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke="#F9A825"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="absolute text-center">
              <p className="font-heading text-2xl font-bold text-slate-900">
                {metrics.successRatePercent}%
              </p>
              <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                Success Rate
              </p>
            </div>
          </div>

          <div className="grid w-full grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
            <div>
              <p className="font-heading text-lg font-bold text-slate-900">
                {metrics.acceptedOrCompleted}
              </p>
              <p className="text-[11px] text-slate-500">Accepted</p>
            </div>
            <div>
              <p className="font-heading text-lg font-bold text-red-600">
                {metrics.failedOrRejected}
              </p>
              <p className="text-[11px] text-slate-500">Unresolved</p>
            </div>
            <div>
              <p className="font-heading text-lg font-bold text-[#164225]">
                {metrics.totalMatches}
              </p>
              <p className="text-[11px] text-slate-500">Total</p>
            </div>
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-lg font-semibold text-slate-900">
                Regional Hub Intake Volume
              </h2>
              <p className="text-xs text-slate-500">
                Aggregated field intake weight feeding the matching engine by geographic zone
              </p>
            </div>
          </div>

          {zones.length === 0 ? (
            <div className="my-8 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              No zone intake logs recorded yet.
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6 items-end pt-4">
              {zones.slice(0, 6).map((zone) => {
                const heightPct = Math.max(12, Math.round(((zone.totalKg || 0) / maxZoneKg) * 100));
                return (
                  <div key={zone.zone} className="flex flex-col items-center gap-2">
                    <span className="text-[11px] font-semibold text-slate-600">
                      {formatWeightKg(zone.totalKg)}
                    </span>
                    <div className="flex h-36 w-full max-w-[44px] items-end justify-center rounded-xl bg-slate-100 p-1">
                      <div
                        className="w-full rounded-lg bg-[#164225] transition-all"
                        style={{ height: `${heightPct}%` }}
                        title={`${zone.zone}: ${zone.logsCount} logs (${formatWeightKg(zone.totalKg)})`}
                      />
                    </div>
                    <div className="text-center">
                      <p className="line-clamp-1 text-xs font-semibold text-slate-800">{zone.zone}</p>
                      <p className="text-[10px] text-slate-400">{zone.logsCount} logs</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Matches Table */}
      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {MATCH_STATUS_TABS.map((tab) => {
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

          <div className="relative w-full lg:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search batch, crop, or zone..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#164225] focus:outline-none"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        {isLoading ? (
          <div className="flex min-h-[220px] items-center justify-center">
            <Spinner size="md" label="Loading buyer matches..." />
          </div>
        ) : filteredMatches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center">
            <GitCompareArrows className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">No supply matches found</p>
            <p className="mt-1 text-xs text-slate-500">
              Verified intake logs trigger automatic buyer matching, or use Run Auto-Match above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Batch Ref</th>
                  <th className="px-5 py-3.5">Produce / Waste</th>
                  <th className="px-5 py-3.5">Zone</th>
                  <th className="px-5 py-3.5">Quantity</th>
                  <th className="px-5 py-3.5">Urgency</th>
                  <th className="px-5 py-3.5">Buyer &amp; Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredMatches.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-mono text-xs font-bold text-[#164225]">
                      {formatShortRef('#BTC', m.id)}
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900">{m.category}</p>
                      <p className="text-xs capitalize text-slate-500">
                        {m.pipeline.replace(/-/g, ' ')}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-slate-700">{m.zone}</td>
                    <td className="px-5 py-4 font-medium text-slate-900">
                      {formatWeightKg(m.quantityKg)}
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={getUrgencyTone(m.urgencyTier)}>
                        {m.urgencyTier.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <Badge tone={getMatchStatusTone(m.status)}>{m.status.toUpperCase()}</Badge>
                          <span className="font-mono text-[11px] text-slate-500">
                            {formatShortRef('BUY', m.buyerId)}
                          </span>
                        </div>
                        {m.scheduledPickupAt && (
                          <span className="text-[11px] text-slate-500">
                            Pickup: {formatDateTime(m.scheduledPickupAt)}
                          </span>
                        )}
                        {m.rejectionReason && (
                          <span className="text-[11px] text-red-600">
                            Reason: {m.rejectionReason}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setReassignTarget(m);
                          setTargetBuyerId('');
                        }}
                        leftIcon={<UserPlus className="h-3.5 w-3.5" />}
                      >
                        Reassign Buyer
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <span>
            Showing page <strong className="text-slate-800">{page}</strong> of{' '}
            <strong className="text-slate-800">{totalPages}</strong> ({total} matches)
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

      {/* Run Auto-Match Modal */}
      <Modal
        isOpen={autoMatchOpen}
        onClose={() => setAutoMatchOpen(false)}
        title="Run Auto-Match on Verified Intake Log"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4 text-sm">
          <p className="text-xs text-slate-500">
            Select a verified field intake log to match against eligible Corporate Buyers by zone
            and organization type.
          </p>

          {loadingLogs ? (
            <Spinner size="sm" label="Loading verified logs..." />
          ) : verifiedLogs.length > 0 ? (
            <div className="space-y-1.5">
              <label htmlFor="automatch-log" className="block text-xs font-semibold text-slate-700">
                Verified Intake Log
              </label>
              <select
                id="automatch-log"
                value={selectedLogId}
                onChange={(e) => setSelectedLogId(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#164225] focus:outline-none"
              >
                {verifiedLogs.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.category} ({formatWeightKg(l.weightKg)}) — {formatShortRef('LOG', l.id)}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <Input
              label="Verified Intake Log ID"
              placeholder="Enter 24-character verified log ID"
              value={selectedLogId}
              onChange={(e) => setSelectedLogId(e.target.value)}
            />
          )}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setAutoMatchOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={isRunningAutoMatch}
              onClick={handleRunAutoMatch}
            >
              Execute Auto-Match
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reassign Match Buyer Modal */}
      <Modal
        isOpen={Boolean(reassignTarget)}
        onClose={() => setReassignTarget(null)}
        title="Reassign Supply Match to Buyer"
        maxWidthClass="max-w-md"
      >
        {reassignTarget && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <p className="font-semibold text-slate-900">
                {reassignTarget.category} ({formatWeightKg(reassignTarget.quantityKg)}) •{' '}
                {reassignTarget.zone}
              </p>
              <p className="mt-1 text-slate-500">
                Current Buyer: {formatShortRef('BUY', reassignTarget.buyerId)} • Status:{' '}
                {reassignTarget.status}
              </p>
            </div>

            {knownBuyerIds.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-700">
                  Recent Corporate Buyer Profiles
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {knownBuyerIds
                    .filter((id) => id !== reassignTarget.buyerId)
                    .map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTargetBuyerId(id)}
                        className={`rounded-lg border px-2.5 py-1 font-mono text-xs cursor-pointer ${
                          targetBuyerId === id
                            ? 'border-[#164225] bg-brand-light font-semibold text-[#164225]'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {formatShortRef('BUY', id)}
                      </button>
                    ))}
                </div>
              </div>
            )}

            <Input
              label="Target Corporate Buyer Profile ID"
              placeholder="e.g. 67f01a2b..."
              hint="Paste the target Corporate Buyer profile ID (resetting match status to pending)."
              value={targetBuyerId}
              onChange={(e) => setTargetBuyerId(e.target.value)}
            />

            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setReassignTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={isReassigning}
                onClick={handleConfirmReassign}
              >
                Reassign Match
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
