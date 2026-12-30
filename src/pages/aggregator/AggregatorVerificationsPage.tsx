import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Leaf,
  MapPin,
  Phone,
  Plus,
  QrCode,
  Recycle,
} from 'lucide-react';
import { AggregatorKycLock, useAggregatorKyc } from '@/components/aggregator/AggregatorKycLock';
import { QrTicketModal } from '@/components/aggregator/QrTicketModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError, api } from '@/lib/api';
import { formatDateTime, formatWeightKg, normalizeNigerianPhone } from '@/lib/format';
import type {
  AggregatorDisputeResponse,
  AggregatorLog,
  AggregatorLogsResponse,
} from '@/types/api';

export function AggregatorVerificationsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { kycStatus, isKycApproved, isCheckingKyc } = useAggregatorKyc();

  const initialView = searchParams.get('view') === 'verified' ? 'verified' : 'all';
  const [viewMode, setViewMode] = useState<'all' | 'verified'>(initialView);
  const [pipelineFilter, setPipelineFilter] = useState<'all' | 'fresh-produce' | 'waste'>('all');
  const [statusFilter, setStatusFilter] = useState<string>(() =>
    initialView === 'verified' ? 'verified' : searchParams.get('status') || '',
  );

  const [logs, setLogs] = useState<AggregatorLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // QR Ticket Modal
  const [ticketLog, setTicketLog] = useState<AggregatorLog | null>(null);

  // Dispute Modal
  const [disputeLog, setDisputeLog] = useState<AggregatorLog | null>(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [reportedWeightKg, setReportedWeightKg] = useState('');
  const [disputeNotes, setDisputeNotes] = useState('');
  const [contactPhone, setContactPhone] = useState(user?.phone ?? '');
  const [isFilingDispute, setIsFilingDispute] = useState(false);

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({ limit: '50' });
      const effectiveStatus = viewMode === 'verified' ? 'verified' : statusFilter;
      if (effectiveStatus) params.set('status', effectiveStatus);
      if (pipelineFilter !== 'all') params.set('pipeline', pipelineFilter);

      const res = await api.get<AggregatorLogsResponse>(`/aggregator/logs?${params.toString()}`);
      setLogs(res.data.logs ?? []);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to load intake logs.');
    } finally {
      setIsLoading(false);
    }
  }, [viewMode, statusFilter, pipelineFilter]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  const switchMode = (mode: 'all' | 'verified') => {
    setViewMode(mode);
    const next = new URLSearchParams(searchParams);
    if (mode === 'verified') {
      next.set('view', 'verified');
      setStatusFilter('verified');
    } else {
      next.delete('view');
      setStatusFilter('');
    }
    setSearchParams(next, { replace: true });
  };

  const totalsByPipeline = useMemo(() => {
    let produceKg = 0;
    let wasteKg = 0;
    for (const log of logs) {
      if (log.pipeline.trim().toLowerCase() === 'waste') wasteKg += log.weightKg || 0;
      else produceKg += log.weightKg || 0;
    }
    return { produceKg, wasteKg };
  }, [logs]);

  const handleOpenQrTicket = async (log: AggregatorLog) => {
    try {
      const res = await api.get<AggregatorLog>(`/aggregator/logs/${log.id}`);
      setTicketLog(res.data);
    } catch {
      setTicketLog(log);
    }
  };

  const handleOpenDispute = (log: AggregatorLog) => {
    setDisputeLog(log);
    setDisputeReason('');
    setReportedWeightKg(String(log.weightKg));
    setDisputeNotes('');
    setContactPhone(user?.phone || log.farmerPhone || '');
  };

  const handleSubmitDispute = async () => {
    if (!disputeLog) return;
    if (disputeReason.trim().length < 10) {
      showToast('Dispute reason must be at least 10 characters.', 'error');
      return;
    }
    const normalizedPhone = normalizeNigerianPhone(contactPhone);
    if (!/^(?:\+234|234|0)[789][01]\d{8}$/.test(normalizedPhone)) {
      showToast('Enter a valid Nigerian contact phone number (e.g. 08031234567).', 'error');
      return;
    }

    const weightNum = reportedWeightKg.trim() ? Number(reportedWeightKg) : undefined;
    if (weightNum !== undefined && (!Number.isFinite(weightNum) || weightNum <= 0)) {
      showToast('Reported weight must be a positive number.', 'error');
      return;
    }

    setIsFilingDispute(true);
    try {
      const res = await api.post<AggregatorDisputeResponse>('/aggregator/disputes', {
        logId: disputeLog.id,
        reason: disputeReason.trim(),
        ...(weightNum ? { reportedWeightKg: weightNum } : {}),
        ...(disputeNotes.trim() ? { notes: disputeNotes.trim() } : {}),
        contactPhone: normalizedPhone,
      });
      showToast(res.data.message || 'Dispute filed successfully.', 'success');
      setDisputeLog(null);
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to submit dispute.',
        'error',
      );
    } finally {
      setIsFilingDispute(false);
    }
  };

  if (!isCheckingKyc && !isKycApproved) {
    return <AggregatorKycLock kycStatus={kycStatus} actionLabel="intake verifications and QR tickets" />;
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-brand-primary">
            {viewMode === 'verified' ? 'Verified History' : 'Verifications'}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Track produce &amp; agro-waste intake submissions and share handover QR tickets.
          </p>
        </div>

        <Link to="/aggregator/verifications/new">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            className="bg-brand-primary"
          >
            Log Produce / Waste
          </Button>
        </Link>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#ECEEE9] p-1">
        <button
          type="button"
          onClick={() => switchMode('all')}
          className={`rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
            viewMode === 'all' ? 'bg-brand-primary text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Submitted &amp; Pending Logs
        </button>
        <button
          type="button"
          onClick={() => switchMode('verified')}
          className={`rounded-xl py-2 text-xs font-semibold transition-colors cursor-pointer ${
            viewMode === 'verified'
              ? 'bg-brand-primary text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Verified History &amp; QR
        </button>
      </div>

      {/* Verified Summary Cards matching Verified products.png / Verified waste.png */}
      {viewMode === 'verified' && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() =>
              setPipelineFilter((prev) => (prev === 'fresh-produce' ? 'all' : 'fresh-produce'))
            }
            className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
              pipelineFilter === 'fresh-produce'
                ? 'border-brand-primary bg-brand-primary text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Leaf className="h-4 w-4" />
              <span>Fresh Produce</span>
            </div>
            <p className="mt-2 font-heading text-2xl font-bold">
              {formatWeightKg(totalsByPipeline.produceKg)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setPipelineFilter((prev) => (prev === 'waste' ? 'all' : 'waste'))}
            className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
              pipelineFilter === 'waste'
                ? 'border-brand-primary bg-brand-primary text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Recycle className="h-4 w-4 text-brand-gold" />
              <span>Agri-Waste</span>
            </div>
            <p className="mt-2 font-heading text-2xl font-bold text-brand-gold">
              {formatWeightKg(totalsByPipeline.wasteKg)}
            </p>
          </button>
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { label: 'All Pipelines', value: 'all' },
            { label: 'Fresh Produce', value: 'fresh-produce' },
            { label: 'Agri Waste', value: 'waste' },
          ] as const
        ).map((pill) => (
          <button
            key={pill.value}
            type="button"
            onClick={() => setPipelineFilter(pill.value)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              pipelineFilter === pill.value
                ? 'bg-brand-primary text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {pill.label}
          </button>
        ))}

        {viewMode === 'all' && (
          <select
            aria-label="Filter by log status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ml-auto h-8 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="rejected">Rejected</option>
          </select>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Logs Cards */}
      {isLoading ? (
        <div className="flex min-h-[220px] items-center justify-center">
          <Spinner size="md" label="Loading intake logs..." />
        </div>
      ) : logs.length === 0 ? (
        <Card className="p-8 text-center">
          <ClipboardCheck className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-800">No intake logs found</p>
          <p className="mt-1 text-xs text-slate-500">
            Log a fresh produce harvest or agro-waste batch to generate a traceable QR ticket.
          </p>
          <Link to="/aggregator/verifications/new" className="mt-4 inline-block">
            <Button variant="primary" size="sm">
              Log First Batch
            </Button>
          </Link>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {logs.map((log) => {
            const isWaste = log.pipeline.trim().toLowerCase() === 'waste';
            return (
              <Card key={log.id} className="flex flex-col justify-between gap-4 p-4 sm:p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge tone={isWaste ? 'gold' : 'green'}>
                        {isWaste ? 'Agri-Waste' : 'Fresh Produce'}
                      </Badge>
                      <h3 className="mt-2 font-heading text-base font-bold text-slate-900">
                        {log.category}
                      </h3>
                    </div>

                    <Badge
                      tone={
                        log.status === 'verified'
                          ? 'green'
                          : log.status === 'rejected'
                            ? 'red'
                            : 'gold'
                      }
                    >
                      {log.status === 'verified' && <CheckCircle2 className="h-3 w-3" />}
                      {log.status.toUpperCase()}
                    </Badge>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                    <div>
                      <span className="text-slate-400">Quantity</span>
                      <p className="font-bold text-brand-primary">{formatWeightKg(log.weightKg)}</p>
                    </div>
                    <div>
                      <span className="text-slate-400">Condition</span>
                      <p className="font-semibold capitalize text-slate-800">{log.condition}</p>
                    </div>
                    <div className="col-span-2 flex items-center gap-1.5 text-slate-600">
                      <Phone className="h-3 w-3 text-slate-400" />
                      <span>Farmer: {log.farmerPhone}</span>
                    </div>
                    {log.latitude !== undefined && log.longitude !== undefined && (
                      <div className="col-span-2 flex items-center gap-1.5 text-slate-500">
                        <MapPin className="h-3 w-3 text-slate-400" />
                        <span>
                          {log.latitude.toFixed(4)}, {log.longitude.toFixed(4)}
                        </span>
                      </div>
                    )}
                  </div>

                  <p className="mt-2 text-[11px] text-slate-400">
                    Logged {formatDateTime(log.createdAt)}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void handleOpenQrTicket(log)}
                    leftIcon={<QrCode className="h-3.5 w-3.5" />}
                    className="flex-1 bg-brand-primary"
                  >
                    QR Ticket
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpenDispute(log)}
                    leftIcon={<AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}
                  >
                    Dispute
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* QR Ticket Modal */}
      <QrTicketModal isOpen={Boolean(ticketLog)} onClose={() => setTicketLog(null)} log={ticketLog} />

      {/* File Dispute Modal */}
      <Modal
        isOpen={Boolean(disputeLog)}
        onClose={() => setDisputeLog(null)}
        title="Report Batch Dispute"
        maxWidthClass="max-w-md"
      >
        {disputeLog && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
              <p className="font-semibold text-slate-900">
                {disputeLog.category} ({formatWeightKg(disputeLog.weightKg)})
              </p>
              <p className="mt-0.5 text-slate-500">Farmer Phone: {disputeLog.farmerPhone}</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="agg-dispute-reason" className="block text-xs font-semibold text-slate-700">
                Dispute Reason (min 10 characters)
              </label>
              <textarea
                id="agg-dispute-reason"
                rows={3}
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="e.g. Weighbridge discrepancy during buyer pickup loading..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Reported Weight (kg)"
                type="number"
                min={0.1}
                step="0.1"
                value={reportedWeightKg}
                onChange={(e) => setReportedWeightKg(e.target.value)}
              />
              <Input
                label="Contact Phone"
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
              />
            </div>

            <Input
              label="Additional Notes (optional)"
              value={disputeNotes}
              onChange={(e) => setDisputeNotes(e.target.value)}
            />

            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setDisputeLog(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={isFilingDispute}
                onClick={handleSubmitDispute}
              >
                Submit Dispute
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
