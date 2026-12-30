import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Handshake,
  MapPin,
  QrCode,
  TrendingUp,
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
import {
  formatDateTime,
  formatShortRef,
  formatWeightKg,
  normalizeNigerianPhone,
} from '@/lib/format';
import type {
  AggregatorDisputeResponse,
  AggregatorLog,
  AggregatorMatchItem,
  AggregatorMatchesResponse,
} from '@/types/api';

function getMatchStatusBadge(status: string): {
  label: string;
  tone: 'green' | 'gold' | 'red' | 'blue' | 'neutral';
} {
  const s = status.toLowerCase();
  if (s === 'completed') return { label: 'COMPLETED', tone: 'green' };
  if (s === 'accepted') return { label: 'PICKUP SCHEDULED', tone: 'blue' };
  if (s === 'pending') return { label: 'AWAITING BUYER', tone: 'gold' };
  if (s === 'rejected' || s === 'failed') return { label: s.toUpperCase(), tone: 'red' };
  return { label: s.toUpperCase(), tone: 'neutral' };
}

export function AggregatorMatchesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const { kycStatus, isKycApproved, isCheckingKyc } = useAggregatorKyc();

  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [matches, setMatches] = useState<AggregatorMatchItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedMatch, setSelectedMatch] = useState<AggregatorMatchItem | null>(null);
  const [ticketLog, setTicketLog] = useState<AggregatorLog | null>(null);
  const [loadingTicketId, setLoadingTicketId] = useState<string | null>(null);

  // Report dispute modal
  const [disputeMatch, setDisputeMatch] = useState<AggregatorMatchItem | null>(null);
  const [reason, setReason] = useState('');
  const [contactPhone, setContactPhone] = useState(user?.phone ?? '');
  const [isReporting, setIsReporting] = useState(false);

  const fetchMatches = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get<AggregatorMatchesResponse>('/aggregator/matches?limit=50');
      setMatches(res.data.matches ?? []);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to load buyer matches.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMatches();
  }, [fetchMatches]);

  const activeMatches = useMemo(
    () =>
      matches.filter((m) => {
        const s = m.status.toLowerCase();
        return s === 'pending' || s === 'accepted';
      }),
    [matches],
  );

  const historyMatches = useMemo(
    () =>
      matches.filter((m) => {
        const s = m.status.toLowerCase();
        return s === 'completed' || s === 'rejected' || s === 'failed';
      }),
    [matches],
  );

  const completedWeightKg = useMemo(
    () =>
      historyMatches
        .filter((m) => m.status.toLowerCase() === 'completed')
        .reduce((sum, m) => sum + (m.quantityKg || 0), 0),
    [historyMatches],
  );

  const displayed = tab === 'active' ? activeMatches : historyMatches;

  const handleShowQrTicket = async (match: AggregatorMatchItem) => {
    setLoadingTicketId(match.id);
    try {
      const res = await api.get<AggregatorLog>(`/aggregator/logs/${match.logId}`);
      setTicketLog(res.data);
    } catch (err) {
      showToast(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to fetch handover QR ticket for this batch.',
        'error',
      );
    } finally {
      setLoadingTicketId(null);
    }
  };

  const handleSubmitDispute = async () => {
    if (!disputeMatch) return;
    if (reason.trim().length < 10) {
      showToast('Issue description must be at least 10 characters.', 'error');
      return;
    }
    const phone = normalizeNigerianPhone(contactPhone);
    if (!/^(?:\+234|234|0)[789][01]\d{8}$/.test(phone)) {
      showToast('Enter a valid Nigerian contact phone number.', 'error');
      return;
    }

    setIsReporting(true);
    try {
      const res = await api.post<AggregatorDisputeResponse>('/aggregator/disputes', {
        logId: disputeMatch.logId,
        reason: reason.trim(),
        reportedWeightKg: disputeMatch.quantityKg,
        contactPhone: phone,
      });
      showToast(res.data.message || 'Issue reported to mediation team.', 'success');
      setDisputeMatch(null);
      setReason('');
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Unable to submit issue.', 'error');
    } finally {
      setIsReporting(false);
    }
  };

  if (!isCheckingKyc && !isKycApproved) {
    return <AggregatorKycLock kycStatus={kycStatus} actionLabel="buyer matches and pickups" />;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-bold text-brand-primary">Matches</h1>
        <p className="mt-0.5 text-xs text-slate-500">
          Track corporate buyer allocations, scheduled pickups, and handover QR tickets.
        </p>
      </div>

      {/* Active / History Tabs matching Buyer Matches.png & Match History.png */}
      <div className="grid grid-cols-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('active')}
          className={`border-b-2 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
            tab === 'active'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Active ({activeMatches.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('history')}
          className={`border-b-2 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
            tab === 'history'
              ? 'border-brand-primary text-brand-primary'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          History ({historyMatches.length})
        </button>
      </div>

      {tab === 'history' && (
        <div className="flex items-center justify-between rounded-2xl bg-brand-primary p-5 text-white shadow-sm">
          <div>
            <p className="text-xs text-emerald-200">Total Completed Matched Volume</p>
            <p className="mt-1 font-heading text-2xl font-bold">
              {formatWeightKg(completedWeightKg)}
            </p>
          </div>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
            <TrendingUp className="h-5 w-5 text-brand-leaf" />
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {isLoading ? (
        <div className="flex min-h-[220px] items-center justify-center">
          <Spinner size="md" label="Loading buyer matches..." />
        </div>
      ) : displayed.length === 0 ? (
        <Card className="p-8 text-center">
          <Handshake className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-800">
            {tab === 'active' ? 'No active buyer matches yet' : 'No completed match history yet'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Once an admin verifies your submitted intake logs, eligible corporate buyers are matched
            automatically.
          </p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {displayed.map((m) => {
            const badge = getMatchStatusBadge(m.status);
            return (
              <Card key={m.id} className="flex flex-col justify-between gap-4 p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                    <span className="font-mono text-[11px] text-slate-400">
                      {formatShortRef('#MTC', m.id)}
                    </span>
                  </div>

                  <h3 className="mt-3 font-heading text-lg font-bold text-brand-primary">
                    {m.category}
                  </h3>

                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-400">Buyer</span>
                      <p className="font-semibold text-slate-900">
                        {m.buyer?.organizationName || formatShortRef('BUY', m.buyerId)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Weight</span>
                      <p className="font-semibold text-slate-900">{formatWeightKg(m.quantityKg)}</p>
                    </div>
                  </div>

                  {m.scheduledPickupAt && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700">
                      <CalendarClock className="h-3.5 w-3.5" />
                      Pickup: {formatDateTime(m.scheduledPickupAt)}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedMatch(m)}
                    className="flex-1"
                  >
                    View Details
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={loadingTicketId === m.id}
                    onClick={() => void handleShowQrTicket(m)}
                    leftIcon={<QrCode className="h-3.5 w-3.5" />}
                    className="flex-1 bg-brand-primary"
                  >
                    QR Ticket
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Match Information Detail Modal (matching Match Details - Maize Husks.png) */}
      <Modal
        isOpen={Boolean(selectedMatch)}
        onClose={() => setSelectedMatch(null)}
        title="Match Information"
        maxWidthClass="max-w-lg"
      >
        {selectedMatch && (
          <div className="space-y-4 text-sm">
            <div className="rounded-2xl border border-slate-200 bg-[#F9FAF6] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading text-xl font-bold text-brand-primary">
                    {selectedMatch.category}
                  </h3>
                  <p className="text-xs capitalize text-slate-500">
                    {selectedMatch.pipeline.replace(/-/g, ' ')} • Urgency: {selectedMatch.urgencyTier}
                  </p>
                </div>
                <Badge tone={getMatchStatusBadge(selectedMatch.status).tone}>
                  {getMatchStatusBadge(selectedMatch.status).label}
                </Badge>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <span className="text-slate-400">Total Weight</span>
                  <p className="mt-0.5 font-heading text-base font-bold text-slate-900">
                    {formatWeightKg(selectedMatch.quantityKg)}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <span className="text-slate-400">Origin Zone</span>
                  <p className="mt-0.5 font-heading text-base font-bold text-slate-900">
                    {selectedMatch.zone}
                  </p>
                </div>
              </div>
            </div>

            {/* 4-Stage Checkpoint Progression */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                Fulfillment Checkpoints
              </p>

              <div className="mt-3 space-y-3 border-l-2 border-slate-200 pl-4 text-xs">
                <div>
                  <p className="flex items-center gap-1.5 font-semibold text-brand-primary">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Match Generated &amp; Allocated
                  </p>
                  <p className="text-slate-500">{formatDateTime(selectedMatch.createdAt)}</p>
                </div>

                <div>
                  <p
                    className={`font-semibold ${
                      selectedMatch.status === 'accepted' || selectedMatch.status === 'completed'
                        ? 'text-brand-primary'
                        : 'text-slate-500'
                    }`}
                  >
                    Buyer Confirmation &amp; Pickup Schedule
                  </p>
                  <p className="text-slate-500">
                    {selectedMatch.scheduledPickupAt
                      ? `Scheduled: ${formatDateTime(selectedMatch.scheduledPickupAt)}`
                      : selectedMatch.status === 'rejected'
                        ? `Declined: ${selectedMatch.rejectionReason || 'Reassignment pending'}`
                        : 'Awaiting corporate buyer confirmation'}
                  </p>
                </div>

                <div>
                  <p
                    className={`font-semibold ${
                      selectedMatch.status === 'accepted' || selectedMatch.status === 'completed'
                        ? 'text-brand-primary'
                        : 'text-slate-400'
                    }`}
                  >
                    Aggregator Handover &amp; QR Tag Verification
                  </p>
                  <p className="text-slate-500">
                    Share handover QR ticket at depot loading
                  </p>
                </div>

                <div>
                  <p
                    className={`font-semibold ${
                      selectedMatch.status === 'completed' ? 'text-brand-primary' : 'text-slate-400'
                    }`}
                  >
                    Buyer Facility Arrival &amp; GRN Sign-Off
                  </p>
                </div>
              </div>
            </div>

            {/* Corporate Buyer Card */}
            <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-xs">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-light text-brand-primary">
                  <Building2 className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-bold text-slate-900">
                    {selectedMatch.buyer?.organizationName ||
                      formatShortRef('BUY', selectedMatch.buyerId)}
                  </p>
                  <p className="text-slate-500">
                    {selectedMatch.buyer?.organizationType
                      ? `${selectedMatch.buyer.organizationType} • `
                      : ''}
                    {selectedMatch.buyer?.contactPerson || 'Verified Corporate Buyer'}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-slate-500">
                <MapPin className="h-3.5 w-3.5" />
                {selectedMatch.buyer?.zone || selectedMatch.zone}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const target = selectedMatch;
                  setSelectedMatch(null);
                  setDisputeMatch(target);
                  setContactPhone(user?.phone ?? '');
                }}
                leftIcon={<AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}
                className="flex-1"
              >
                Report Issue
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleShowQrTicket(selectedMatch)}
                leftIcon={<QrCode className="h-3.5 w-3.5" />}
                className="flex-1 bg-brand-primary"
              >
                Handover QR Ticket
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <QrTicketModal isOpen={Boolean(ticketLog)} onClose={() => setTicketLog(null)} log={ticketLog} />

      {/* Report Dispute Modal */}
      <Modal
        isOpen={Boolean(disputeMatch)}
        onClose={() => setDisputeMatch(null)}
        title="Report Match / Handover Issue"
        maxWidthClass="max-w-md"
      >
        {disputeMatch && (
          <div className="space-y-4 text-sm">
            <p className="text-xs text-slate-600">
              Filing dispute against intake batch for{' '}
              <strong>
                {disputeMatch.category} ({formatWeightKg(disputeMatch.quantityKg)})
              </strong>
              .
            </p>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe the pickup delay, weight variance, or grading issue (min 10 characters)..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
            />
            <Input
              label="Contact Phone"
              type="tel"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setDisputeMatch(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={isReporting}
                onClick={handleSubmitDispute}
              >
                Submit Issue
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
