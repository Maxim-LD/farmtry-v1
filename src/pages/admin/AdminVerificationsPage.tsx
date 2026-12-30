import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  MapPin,
  Phone,
  QrCode,
  Search,
  ShieldCheck,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import fallbackProduce from '@/assets/marketplace/fallback-produce.png';
import fallbackWaste from '@/assets/marketplace/fallback-waste.png';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { ApiClientError, api } from '@/lib/api';
import { formatDate, formatDateTime, formatNgn, formatWeightKg, resolveMediaUrl } from '@/lib/format';
import type {
  AdminDashboardData,
  AdminIntakeLogItem,
  AdminIntakeLogsResponse,
  AggregatorKycItem,
  BuyerKycItem,
  DealerKycItem,
  KycQueueResponse,
  RejectActionResponse,
  VerifyIntakeLogPayload,
  VerifyIntakeLogResponse,
} from '@/types/api';

type PrimaryTab = 'logs' | 'kyc';
type KycQueueType = 'aggregators' | 'buyers' | 'dealers';

function isWastePipeline(pipeline: string): boolean {
  return pipeline.trim().toLowerCase() === 'waste';
}

function resolveLogPhoto(log: AdminIntakeLogItem): string {
  const resolved = resolveMediaUrl(log.photoUrl);
  if (resolved) {
    return resolved;
  }
  return isWastePipeline(log.pipeline) ? fallbackWaste : fallbackProduce;
}

function getLogStatusTone(status: string): 'green' | 'gold' | 'red' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'verified') return 'green';
  if (s === 'pending') return 'gold';
  if (s === 'rejected') return 'red';
  return 'neutral';
}

export function AdminVerificationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const initialTab: PrimaryTab = searchParams.get('tab') === 'kyc' ? 'kyc' : 'logs';
  const rawQueue = searchParams.get('queue');
  const initialQueue: KycQueueType =
    rawQueue === 'buyers' || rawQueue === 'dealers' ? rawQueue : 'aggregators';

  const [primaryTab, setPrimaryTab] = useState<PrimaryTab>(initialTab);
  const [kycQueue, setKycQueue] = useState<KycQueueType>(initialQueue);

  // Dashboard counts for summary pills
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);

  // Intake logs state
  const [logStatus, setLogStatus] = useState<'pending' | 'verified' | 'rejected' | ''>('pending');
  const [logPipeline, setLogPipeline] = useState<'fresh-produce' | 'waste' | ''>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [logPage, setLogPage] = useState(1);
  const logLimit = 12;
  const [logs, setLogs] = useState<AdminIntakeLogItem[]>([]);
  const [logsTotal, setLogsTotal] = useState(0);
  const [isLoadingLogs, setIsLoadingLogs] = useState(true);

  // KYC queues state
  const [aggKyc, setAggKyc] = useState<AggregatorKycItem[]>([]);
  const [buyerKyc, setBuyerKyc] = useState<BuyerKycItem[]>([]);
  const [dealerKyc, setDealerKyc] = useState<DealerKycItem[]>([]);
  const [isLoadingKyc, setIsLoadingKyc] = useState(false);
  const [approvingKycId, setApprovingKycId] = useState<string | null>(null);

  // Verify Intake Log modal state
  const [verifyLog, setVerifyLog] = useState<AdminIntakeLogItem | null>(null);
  const [pricingMode, setPricingMode] = useState<'ratePerKg' | 'amount'>('ratePerKg');
  const [previewMedia, setPreviewMedia] = useState<{ url: string; title: string } | null>(null);
  const [ratePerKg, setRatePerKg] = useState('450');
  const [flatAmount, setFlatAmount] = useState('');
  const [expiresInDays, setExpiresInDays] = useState('30');
  const [publishToMarketplace, setPublishToMarketplace] = useState(true);
  const [listingTitle, setListingTitle] = useState('');
  const [listingUnit, setListingUnit] = useState<'kg' | 'ton' | 'bag' | 'crate' | 'unit'>('kg');
  const [pricePerUnit, setPricePerUnit] = useState('');
  const [listingDescription, setListingDescription] = useState('');
  const [isVerifyingLog, setIsVerifyingLog] = useState(false);

  // Settlement receipt modal after verification
  const [receipt, setReceipt] = useState<VerifyIntakeLogResponse | null>(null);

  // Reject modal (shared for Intake Log & KYC items)
  const [rejectTarget, setRejectTarget] = useState<{
    kind: 'log' | 'kyc';
    id: string;
    label: string;
    queue?: KycQueueType;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await api.get<AdminDashboardData>('/admin/dashboard');
      setDashboard(res.data);
    } catch {
      // Non-blocking
    }
  }, []);

  const loadLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    try {
      const params = new URLSearchParams({
        page: String(logPage),
        limit: String(logLimit),
      });
      if (logStatus) params.set('status', logStatus);
      if (logPipeline) params.set('pipeline', logPipeline);
      if (categoryFilter.trim()) params.set('category', categoryFilter.trim());

      const res = await api.get<AdminIntakeLogsResponse>(`/admin/logs?${params.toString()}`);
      setLogs(res.data.logs ?? []);
      setLogsTotal(res.data.total ?? 0);
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Unable to load intake logs.', 'error');
    } finally {
      setIsLoadingLogs(false);
    }
  }, [logPage, logStatus, logPipeline, categoryFilter, showToast]);

  const loadKycQueues = useCallback(async () => {
    setIsLoadingKyc(true);
    try {
      const [aggRes, buyerRes, dealerRes] = await Promise.allSettled([
        api.get<KycQueueResponse<AggregatorKycItem>>('/admin/kyc/aggregators?limit=50'),
        api.get<KycQueueResponse<BuyerKycItem>>('/admin/kyc/buyers?limit=50'),
        api.get<KycQueueResponse<DealerKycItem>>('/admin/kyc/dealers?limit=50'),
      ]);

      if (aggRes.status === 'fulfilled') setAggKyc(aggRes.value.data.items ?? []);
      if (buyerRes.status === 'fulfilled') setBuyerKyc(buyerRes.value.data.items ?? []);
      if (dealerRes.status === 'fulfilled') setDealerKyc(dealerRes.value.data.items ?? []);
    } finally {
      setIsLoadingKyc(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (primaryTab === 'logs') {
      void loadLogs();
    } else {
      void loadKycQueues();
    }
  }, [primaryTab, loadLogs, loadKycQueues]);

  const switchTab = (tab: PrimaryTab, queue?: KycQueueType) => {
    setPrimaryTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    if (queue) {
      setKycQueue(queue);
      next.set('queue', queue);
    } else if (tab === 'logs') {
      next.delete('queue');
    }
    setSearchParams(next, { replace: true });
  };

  const openVerifyModal = (log: AdminIntakeLogItem) => {
    const defaultRate = isWastePipeline(log.pipeline) ? 180 : 450;
    setVerifyLog(log);
    setPricingMode('ratePerKg');
    setRatePerKg(String(defaultRate));
    setFlatAmount(String(Math.round(defaultRate * log.weightKg)));
    setExpiresInDays('30');
    setPublishToMarketplace(true);
    setListingTitle(`Verified ${log.category} (${log.weightKg}kg)`);
    setListingUnit('kg');
    setPricePerUnit(String(Math.round(defaultRate * 1.1)));
    setListingDescription(
      `Field-verified ${log.pipeline} intake (${log.condition} condition). Harvested and logged via FarmTry aggregator network.`,
    );
  };

  const estimatedTotalValue = useMemo(() => {
    if (!verifyLog) return 0;
    if (pricingMode === 'ratePerKg') {
      const r = Number(ratePerKg);
      return Number.isFinite(r) && r > 0 ? Math.round(r * verifyLog.weightKg) : 0;
    }
    const a = Number(flatAmount);
    return Number.isFinite(a) && a > 0 ? Math.round(a) : 0;
  }, [verifyLog, pricingMode, ratePerKg, flatAmount]);

  const previewSplit = useMemo(() => {
    if (!verifyLog) return { cash: 0, agri: 0, isWaste: false };
    const isWaste = isWastePipeline(verifyLog.pipeline);
    const agri = isWaste ? Math.round(estimatedTotalValue * 0.3) : 0;
    const cash = Math.max(0, estimatedTotalValue - agri);
    return { cash, agri, isWaste };
  }, [verifyLog, estimatedTotalValue]);

  const handleConfirmVerifyLog = async () => {
    if (!verifyLog) return;
    if (estimatedTotalValue <= 0) {
      showToast('Enter a positive rate per kg or total settlement amount.', 'error');
      return;
    }

    const payload: VerifyIntakeLogPayload = {
      expiresInDays: Math.min(365, Math.max(1, Number(expiresInDays) || 30)),
      publishToMarketplace,
    };

    if (pricingMode === 'ratePerKg') {
      payload.ratePerKg = Number(ratePerKg);
    } else {
      payload.amount = Number(flatAmount);
    }

    if (publishToMarketplace) {
      if (listingTitle.trim().length < 3) {
        showToast('Listing title must be at least 3 characters.', 'error');
        return;
      }
      const parsedUnitPrice = Number(pricePerUnit);
      if (Number.isFinite(parsedUnitPrice) && parsedUnitPrice > 0) {
        payload.pricePerUnit = parsedUnitPrice;
      }
      payload.unit = listingUnit;
      payload.listingTitle = listingTitle.trim();
      if (listingDescription.trim().length >= 5) {
        payload.listingDescription = listingDescription.trim();
      }
    }

    setIsVerifyingLog(true);
    try {
      const res = await api.patch<VerifyIntakeLogResponse>(
        `/admin/logs/${verifyLog.id}/verify`,
        payload,
      );
      setVerifyLog(null);
      setReceipt(res.data);
      showToast(res.data.message || 'Intake log verified.', 'success');
      await Promise.all([loadLogs(), loadDashboard()]);
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Unable to verify intake log.', 'error');
    } finally {
      setIsVerifyingLog(false);
    }
  };

  const handleApproveKyc = async (queue: KycQueueType, id: string, label: string) => {
    setApprovingKycId(id);
    try {
      const res = await api.patch<{ auditRef: string; message: string }>(
        `/admin/kyc/${queue}/${id}/approve`,
      );
      showToast(`${label}: ${res.data.message || 'KYC approved.'}`, 'success');
      await Promise.all([loadKycQueues(), loadDashboard()]);
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Unable to approve KYC.', 'error');
    } finally {
      setApprovingKycId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < 10) {
      showToast('Rejection reason must be at least 10 characters.', 'error');
      return;
    }

    setIsRejecting(true);
    try {
      const url =
        rejectTarget.kind === 'log'
          ? `/admin/logs/${rejectTarget.id}/reject`
          : `/admin/kyc/${rejectTarget.queue}/${rejectTarget.id}/reject`;

      const res = await api.patch<RejectActionResponse>(url, { reason: trimmed });
      showToast(res.data.message || 'Item rejected.', 'success');
      setRejectTarget(null);
      setRejectReason('');

      if (rejectTarget.kind === 'log') {
        await Promise.all([loadLogs(), loadDashboard()]);
      } else {
        await Promise.all([loadKycQueues(), loadDashboard()]);
      }
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Unable to complete rejection.', 'error');
    } finally {
      setIsRejecting(false);
    }
  };

  const totalKycPending =
    (dashboard?.queues.pendingAggregatorKyc ?? aggKyc.length) +
    (dashboard?.queues.pendingBuyerKyc ?? buyerKyc.length) +
    (dashboard?.queues.pendingDealerKyc ?? dealerKyc.length);

  const logsTotalPages = Math.max(1, Math.ceil(logsTotal / logLimit));

  return (
    <div className="space-y-6">
      {/* Header & Summary Badges */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-widest text-[#164225] uppercase">
            Agritech Quality &amp; Ledger Control
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
            Verifications Management
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Verify field intake logs to credit dual farmer wallets, mint Agri-Wallet vouchers, and
            approve onboarding KYC.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge tone={(dashboard?.queues.pendingIntakeLogs ?? 0) > 0 ? 'gold' : 'green'}>
            Pending Intake Logs: {dashboard?.queues.pendingIntakeLogs ?? 0}
          </Badge>
          <Badge tone={totalKycPending > 0 ? 'gold' : 'green'}>
            Pending KYC Reviews: {totalKycPending}
          </Badge>
        </div>
      </div>

      {/* Primary Switcher: Intake Logs vs KYC Queues */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => switchTab('logs')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
            primaryTab === 'logs'
              ? 'bg-[#164225] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <QrCode className="h-4 w-4" />
          Field Intake Logs
          <span className="rounded-full bg-black/15 px-2 py-0.5 text-xs">
            {dashboard?.queues.pendingIntakeLogs ?? 0}
          </span>
        </button>

        <button
          type="button"
          onClick={() => switchTab('kyc', kycQueue)}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
            primaryTab === 'kyc'
              ? 'bg-[#164225] text-white'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          KYC Approval Queues
          <span className="rounded-full bg-black/15 px-2 py-0.5 text-xs">{totalKycPending}</span>
        </button>
      </div>

      {/* TAB 1: FIELD INTAKE LOGS */}
      {primaryTab === 'logs' && (
        <div className="space-y-4">
          <Card className="space-y-3 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-2">
                {(['pending', 'verified', 'rejected', ''] as const).map((st) => (
                  <button
                    key={st || 'all'}
                    type="button"
                    onClick={() => {
                      setLogStatus(st);
                      setLogPage(1);
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      logStatus === st
                        ? 'bg-[#164225] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st ? st.charAt(0).toUpperCase() + st.slice(1) : 'All Statuses'}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { label: 'All Pipelines', value: '' },
                    { label: 'Fresh Produce', value: 'fresh-produce' },
                    { label: 'Agro-Waste', value: 'waste' },
                  ] as const
                ).map((pipe) => (
                  <button
                    key={pipe.label}
                    type="button"
                    onClick={() => {
                      setLogPipeline(pipe.value);
                      setLogPage(1);
                    }}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      logPipeline === pipe.value
                        ? 'bg-emerald-100 text-[#164225] border border-[#164225]/30'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {pipe.label}
                  </button>
                ))}

                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setLogPage(1);
                    }}
                    placeholder="Filter by category..."
                    className="h-9 rounded-xl border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#164225] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </Card>

          {isLoadingLogs ? (
            <div className="flex min-h-[240px] items-center justify-center">
              <Spinner size="md" label="Loading intake logs..." />
            </div>
          ) : logs.length === 0 ? (
            <Card className="p-10 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-brand-leaf" />
              <p className="mt-2 text-sm font-semibold text-slate-800">
                No intake logs match these filters
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Pending produce and waste intake submissions from field aggregators appear here.
              </p>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {logs.map((log) => {
                const isWaste = isWastePipeline(log.pipeline);
                const isPending = log.status.toLowerCase() === 'pending';

                return (
                  <Card key={log.id} className="flex flex-col justify-between gap-4 p-5">
                    <div className="flex gap-4">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewMedia({
                            url: resolveLogPhoto(log),
                            title: `${log.category} Batch Photo`,
                          })
                        }
                        title="Click to inspect full-size photo"
                        className="shrink-0 overflow-hidden rounded-xl border border-slate-200 hover:opacity-90 cursor-pointer"
                      >
                        <img
                          src={resolveLogPhoto(log)}
                          alt={log.category}
                          onError={(e) => {
                            e.currentTarget.src = isWaste ? fallbackWaste : fallbackProduce;
                          }}
                          className="h-24 w-24 object-cover"
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone={isWaste ? 'gold' : 'green'}>
                            {isWaste ? 'Agro-Waste (70/30 Split)' : 'Fresh Produce (100% Cash)'}
                          </Badge>
                          <Badge tone={getLogStatusTone(log.status)}>
                            {log.status.toUpperCase()}
                          </Badge>
                        </div>

                        <h3 className="mt-2 font-heading text-lg font-bold text-slate-900">
                          {log.category} • {formatWeightKg(log.weightKg)}
                        </h3>

                        <div className="mt-1.5 space-y-1 text-xs text-slate-600">
                          <p className="flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-slate-400" />
                            Farmer: <strong className="text-slate-800">{log.farmerPhone}</strong>
                            <span className="text-slate-300">•</span>
                            Condition: <span className="capitalize">{log.condition}</span>
                          </p>

                          {(log.latitude !== undefined || log.longitude !== undefined) && (
                            <p className="flex items-center gap-1.5">
                              <MapPin className="h-3.5 w-3.5 text-slate-400" />
                              GPS: {log.latitude?.toFixed(4)}, {log.longitude?.toFixed(4)}
                              {log.urgencyTier && (
                                <span className="ml-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase">
                                  {log.urgencyTier} urgency
                                </span>
                              )}
                            </p>
                          )}

                          <p className="text-[11px] text-slate-400">
                            Logged {formatDateTime(log.createdAt)}
                            {log.qrPayload ? ` • QR: ${log.qrPayload}` : ''}
                          </p>
                        </div>
                      </div>
                    </div>

                    {isPending && (
                      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setRejectReason('');
                            setRejectTarget({
                              kind: 'log',
                              id: log.id,
                              label: `${log.category} (${formatWeightKg(log.weightKg)})`,
                            });
                          }}
                          leftIcon={<XCircle className="h-3.5 w-3.5 text-red-600" />}
                          className="border-red-200 text-red-700 hover:bg-red-50"
                        >
                          Reject
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => openVerifyModal(log)}
                          leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        >
                          Verify &amp; Mint Settlement
                        </Button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}

          {logsTotal > logLimit && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
              <span>
                Page <strong>{logPage}</strong> of <strong>{logsTotalPages}</strong> ({logsTotal}{' '}
                logs)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={logPage <= 1}
                  onClick={() => setLogPage((p) => Math.max(1, p - 1))}
                  leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                >
                  Prev
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={logPage >= logsTotalPages}
                  onClick={() => setLogPage((p) => Math.min(logsTotalPages, p + 1))}
                  rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: KYC APPROVAL QUEUES */}
      {primaryTab === 'kyc' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => switchTab('kyc', 'aggregators')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                kycQueue === 'aggregators'
                  ? 'bg-[#164225] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Truck className="h-3.5 w-3.5" />
              Field Aggregators ({aggKyc.length})
            </button>
            <button
              type="button"
              onClick={() => switchTab('kyc', 'buyers')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                kycQueue === 'buyers'
                  ? 'bg-[#164225] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Corporate Buyers ({buyerKyc.length})
            </button>
            <button
              type="button"
              onClick={() => switchTab('kyc', 'dealers')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                kycQueue === 'dealers'
                  ? 'bg-[#164225] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Store className="h-3.5 w-3.5" />
              Agro-Input Dealers ({dealerKyc.length})
            </button>
          </div>

          {isLoadingKyc ? (
            <div className="flex min-h-[240px] items-center justify-center">
              <Spinner size="md" label="Loading KYC queues..." />
            </div>
          ) : (
            <>
              {kycQueue === 'aggregators' &&
                (aggKyc.length === 0 ? (
                  <Card className="p-10 text-center">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-brand-leaf" />
                    <p className="mt-2 text-sm font-medium text-slate-700">
                      No pending Aggregator KYC applications
                    </p>
                  </Card>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {aggKyc.map((item) => {
                      const label = `${item.firstName} ${item.lastName}`.trim() || item.email || 'Aggregator';
                      return (
                        <Card key={item.id} className="space-y-3 p-5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-heading text-base font-bold text-slate-900">
                                {label}
                              </h3>
                              <p className="text-xs text-slate-500">
                                {item.email} {item.phone ? `• ${item.phone}` : ''}
                              </p>
                            </div>
                            <Badge tone="gold">PENDING KYC</Badge>
                          </div>

                          <dl className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                            <div>
                              <dt className="text-slate-400">Zone</dt>
                              <dd className="font-medium text-slate-800">{item.zone || '—'}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-400">ID Document</dt>
                              <dd className="font-medium text-slate-800">
                                {item.governmentIdType || '—'} {item.governmentIdNumber || ''}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-slate-400">Guarantor Phone</dt>
                              <dd className="font-medium text-slate-800">
                                {item.guarantorPhone || '—'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-slate-400">Submitted</dt>
                              <dd className="font-medium text-slate-800">
                                {formatDate(item.submittedAt)}
                              </dd>
                            </div>
                          </dl>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            {resolveMediaUrl(item.governmentIdPhotoUrl) ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewMedia({
                                    url: resolveMediaUrl(item.governmentIdPhotoUrl)!,
                                    title: `${label} — Government ID Document`,
                                  })
                                }
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#164225] hover:underline cursor-pointer"
                              >
                                Inspect ID Document <ExternalLink className="h-3 w-3" />
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">No ID photo uploaded</span>
                            )}

                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setRejectReason('');
                                  setRejectTarget({
                                    kind: 'kyc',
                                    queue: 'aggregators',
                                    id: item.id,
                                    label,
                                  });
                                }}
                                className="border-red-200 text-red-700 hover:bg-red-50"
                              >
                                Reject
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                isLoading={approvingKycId === item.id}
                                onClick={() => handleApproveKyc('aggregators', item.id, label)}
                              >
                                Approve KYC
                              </Button>
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                ))}

              {kycQueue === 'buyers' &&
                (buyerKyc.length === 0 ? (
                  <Card className="p-10 text-center">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-brand-leaf" />
                    <p className="mt-2 text-sm font-medium text-slate-700">
                      No pending Corporate Buyer KYC applications
                    </p>
                  </Card>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {buyerKyc.map((item) => {
                      const label =
                        item.organizationName ||
                        `${item.firstName} ${item.lastName}`.trim() ||
                        'Corporate Buyer';
                      return (
                        <Card key={item.id} className="space-y-3 p-5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-heading text-base font-bold text-slate-900">
                                {label}
                              </h3>
                              <p className="text-xs text-slate-500">
                                Contact: {item.contactPerson || `${item.firstName} ${item.lastName}`}{' '}
                                • {item.email}
                              </p>
                            </div>
                            <Badge tone="gold">PENDING KYC</Badge>
                          </div>

                          <dl className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                            <div>
                              <dt className="text-slate-400">Organization Type</dt>
                              <dd className="font-medium text-slate-800">
                                {item.organizationType || '—'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-slate-400">CAC / Reg Number</dt>
                              <dd className="font-medium text-slate-800">
                                {item.businessRegNumber || '—'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-slate-400">Zone / Address</dt>
                              <dd className="font-medium text-slate-800">
                                {item.zone || '—'} {item.address ? `• ${item.address}` : ''}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-slate-400">Submitted</dt>
                              <dd className="font-medium text-slate-800">
                                {formatDate(item.submittedAt)}
                              </dd>
                            </div>
                          </dl>

                          <div className="flex justify-end gap-2 pt-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setRejectReason('');
                                setRejectTarget({
                                  kind: 'kyc',
                                  queue: 'buyers',
                                  id: item.id,
                                  label,
                                });
                              }}
                              className="border-red-200 text-red-700 hover:bg-red-50"
                            >
                              Reject
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              isLoading={approvingKycId === item.id}
                              onClick={() => handleApproveKyc('buyers', item.id, label)}
                            >
                              Approve KYC
                            </Button>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                ))}

              {kycQueue === 'dealers' &&
                (dealerKyc.length === 0 ? (
                  <Card className="p-10 text-center">
                    <CheckCircle2 className="mx-auto h-8 w-8 text-brand-leaf" />
                    <p className="mt-2 text-sm font-medium text-slate-700">
                      No pending Agro-Input Dealer KYC applications
                    </p>
                  </Card>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {dealerKyc.map((item) => {
                      const label =
                        item.businessName ||
                        `${item.firstName} ${item.lastName}`.trim() ||
                        'Dealer';
                      return (
                        <Card key={item.id} className="space-y-3 p-5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-heading text-base font-bold text-slate-900">
                                {label}
                              </h3>
                              <p className="text-xs text-slate-500">
                                {item.firstName} {item.lastName} • {item.email}
                              </p>
                            </div>
                            <Badge tone="gold">PENDING KYC</Badge>
                          </div>

                          <dl className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                            <div>
                              <dt className="text-slate-400">Zone</dt>
                              <dd className="font-medium text-slate-800">{item.zone || '—'}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-400">Shop Address</dt>
                              <dd className="font-medium text-slate-800">
                                {item.shopAddress || '—'}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-slate-400">Phone</dt>
                              <dd className="font-medium text-slate-800">{item.phone || '—'}</dd>
                            </div>
                            <div>
                              <dt className="text-slate-400">Submitted</dt>
                              <dd className="font-medium text-slate-800">
                                {formatDate(item.submittedAt)}
                              </dd>
                            </div>
                          </dl>

                          <div className="flex justify-end gap-2 pt-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setRejectReason('');
                                setRejectTarget({
                                  kind: 'kyc',
                                  queue: 'dealers',
                                  id: item.id,
                                  label,
                                });
                              }}
                              className="border-red-200 text-red-700 hover:bg-red-50"
                            >
                              Reject
                            </Button>
                            <Button
                              variant="primary"
                              size="sm"
                              isLoading={approvingKycId === item.id}
                              onClick={() => handleApproveKyc('dealers', item.id, label)}
                            >
                              Approve KYC
                            </Button>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                ))}
            </>
          )}
        </div>
      )}

      {/* Verify Intake Log & Mint Settlement Modal */}
      <Modal
        isOpen={Boolean(verifyLog)}
        onClose={() => setVerifyLog(null)}
        title="Verify Intake Log & Mint Settlement"
        maxWidthClass="max-w-lg"
      >
        {verifyLog && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div className="flex items-center justify-between font-semibold text-slate-900">
                <span>
                  {verifyLog.category} ({formatWeightKg(verifyLog.weightKg)})
                </span>
                <Badge tone={previewSplit.isWaste ? 'gold' : 'green'}>
                  {previewSplit.isWaste ? 'Waste Pipeline' : 'Fresh Produce'}
                </Badge>
              </div>
              <p className="mt-1 text-slate-500">
                Farmer Phone: {verifyLog.farmerPhone} • Condition: {verifyLog.condition}
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPricingMode('ratePerKg')}
                className={`flex-1 rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                  pricingMode === 'ratePerKg'
                    ? 'border-[#164225] bg-brand-light text-[#164225]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                Rate per kg (₦/kg)
              </button>
              <button
                type="button"
                onClick={() => setPricingMode('amount')}
                className={`flex-1 rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                  pricingMode === 'amount'
                    ? 'border-[#164225] bg-brand-light text-[#164225]'
                    : 'border-slate-200 text-slate-600'
                }`}
              >
                Flat Total Amount (₦)
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {pricingMode === 'ratePerKg' ? (
                <Input
                  label="Rate per kg (₦)"
                  type="number"
                  min={1}
                  value={ratePerKg}
                  onChange={(e) => setRatePerKg(e.target.value)}
                />
              ) : (
                <Input
                  label="Total Settlement Amount (₦)"
                  type="number"
                  min={1}
                  value={flatAmount}
                  onChange={(e) => setFlatAmount(e.target.value)}
                />
              )}

              <Input
                label="Voucher Expiry (Days)"
                type="number"
                min={1}
                max={365}
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(e.target.value)}
                disabled={!previewSplit.isWaste}
              />
            </div>

            {/* Dual Wallet Settlement Preview */}
            <div className="rounded-xl border border-brand-leaf/30 bg-brand-light p-4 text-xs">
              <p className="font-semibold text-[#164225]">Dual-Wallet Settlement Preview</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <div>
                  <span className="text-slate-500">Total Value</span>
                  <p className="font-bold text-slate-900">{formatNgn(estimatedTotalValue)}</p>
                </div>
                <div>
                  <span className="text-slate-500">
                    Cash Wallet ({previewSplit.isWaste ? '70%' : '100%'})
                  </span>
                  <p className="font-bold text-emerald-800">{formatNgn(previewSplit.cash)}</p>
                </div>
                <div>
                  <span className="text-slate-500">
                    Agri-Voucher ({previewSplit.isWaste ? '30%' : '0%'})
                  </span>
                  <p className="font-bold text-amber-800">{formatNgn(previewSplit.agri)}</p>
                </div>
              </div>
            </div>

            {/* Optional Publish to Marketplace */}
            <div className="space-y-3 rounded-xl border border-slate-200 p-3.5">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishToMarketplace}
                  onChange={(e) => setPublishToMarketplace(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#164225]"
                />
                Publish verified intake directly to B2B/B2C Marketplace
              </label>

              {publishToMarketplace && (
                <div className="space-y-3 pt-1">
                  <Input
                    label="Marketplace Listing Title"
                    value={listingTitle}
                    onChange={(e) => setListingTitle(e.target.value)}
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Selling Price per Unit (₦)"
                      type="number"
                      min={1}
                      value={pricePerUnit}
                      onChange={(e) => setPricePerUnit(e.target.value)}
                    />
                    <div className="space-y-1.5">
                      <label htmlFor="listing-unit" className="block text-sm font-medium text-slate-700">
                        Unit
                      </label>
                      <select
                        id="listing-unit"
                        value={listingUnit}
                        onChange={(e) =>
                          setListingUnit(e.target.value as 'kg' | 'ton' | 'bag' | 'crate' | 'unit')
                        }
                        className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-[#164225] focus:outline-none"
                      >
                        <option value="kg">kg</option>
                        <option value="bag">bag</option>
                        <option value="crate">crate</option>
                        <option value="ton">ton</option>
                        <option value="unit">unit</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={() => setVerifyLog(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={isVerifyingLog}
                onClick={handleConfirmVerifyLog}
              >
                Verify &amp; Credit Wallets
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Settlement Receipt Modal */}
      <Modal
        isOpen={Boolean(receipt)}
        onClose={() => setReceipt(null)}
        title="Intake Verification Receipt"
        maxWidthClass="max-w-md"
      >
        {receipt && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#164225]" />
              <p className="text-xs font-medium">{receipt.message}</p>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div>
                <dt className="text-slate-400">Cash Wallet Credited</dt>
                <dd className="mt-0.5 font-bold text-slate-900">
                  {formatNgn(receipt.cashWalletCredited)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Agri-Wallet Voucher</dt>
                <dd className="mt-0.5 font-bold text-amber-800">
                  {formatNgn(receipt.agriWalletCredited)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Aggregator Pending Comm.</dt>
                <dd className="mt-0.5 font-semibold text-slate-800">
                  {formatNgn(receipt.commissionEarned)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Audit Reference</dt>
                <dd className="mt-0.5 font-mono text-[11px] font-semibold text-slate-800">
                  {receipt.auditRef}
                </dd>
              </div>
            </dl>

            {receipt.voucherCode && (
              <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                <div>
                  <p className="text-[11px] font-medium text-amber-800 uppercase">Minted Voucher</p>
                  <p className="font-mono text-sm font-bold text-amber-950">{receipt.voucherCode}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(receipt.voucherCode!);
                    showToast('Voucher code copied.', 'success');
                  }}
                  leftIcon={<Copy className="h-3.5 w-3.5" />}
                >
                  Copy
                </Button>
              </div>
            )}

            <div className="flex justify-end">
              <Button variant="primary" size="sm" onClick={() => setReceipt(null)}>
                Done
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Intake Log / KYC Modal */}
      <Modal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        title={rejectTarget?.kind === 'log' ? 'Reject Intake Log' : 'Reject KYC Application'}
        maxWidthClass="max-w-md"
      >
        {rejectTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-xs text-slate-600">
              Provide a clear rejection reason for <strong>{rejectTarget.label}</strong> (minimum 10
              characters required by audit compliance).
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Uploaded ID image is blurry or weight scale reading does not match crate photo..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-[#164225] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setRejectTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={isRejecting}
                onClick={handleConfirmReject}
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* KYC & Batch Photo Inspection Lightbox Modal */}
      <Modal
        isOpen={Boolean(previewMedia)}
        onClose={() => setPreviewMedia(null)}
        title={previewMedia?.title || 'Document Preview'}
        maxWidthClass="max-w-2xl"
      >
        {previewMedia && (
          <div className="space-y-4">
            {previewMedia.url.toLowerCase().endsWith('.pdf') ? (
              <iframe
                src={previewMedia.url}
                title={previewMedia.title}
                className="h-[65vh] w-full rounded-xl border border-slate-200"
              />
            ) : (
              <div className="flex max-h-[65vh] items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img
                  src={previewMedia.url}
                  alt={previewMedia.title}
                  className="max-h-[62vh] w-auto rounded-lg object-contain"
                />
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <a
                href={previewMedia.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#164225] hover:underline"
              >
                Open Original in New Tab <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <Button variant="outline" size="sm" onClick={() => setPreviewMedia(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
