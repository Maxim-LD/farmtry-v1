import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  CreditCard,
  Heart,
  MapPin,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import { OrderPaymentModal } from '@/components/orders/OrderPaymentModal';
import { api, getSoftErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import fallbackProduceImg from '@/assets/marketplace/fallback-produce.png';
import fallbackWasteImg from '@/assets/marketplace/fallback-waste.png';
import type { AcceptMatchResponse, BuyerMatchesResponse, Order, SupplyMatch } from '@/types/api';

const STATUS_TABS = [
  { key: '', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'completed', label: 'Completed' },
];

export function BuyerMatchesPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState('');
  const [matches, setMatches] = useState<SupplyMatch[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [pickupDateInput, setPickupDateInput] = useState('');
  const [acceptQtyInput, setAcceptQtyInput] = useState<string>('');
  const [isAccepting, setIsAccepting] = useState(false);
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);
  const [isOpeningOrder, setIsOpeningOrder] = useState(false);

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  const fetchMatches = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.get<BuyerMatchesResponse>('/buyer/matches', {
        query: { status: statusFilter || undefined, limit: 20 },
      });
      const list = res.data?.matches ?? [];
      setMatches(list);
      setSelectedId((prev) => {
        if (prev && list.some((m) => m.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch (err) {
      setErrorMessage(getSoftErrorMessage(err, 'Unable to load supply matches right now.'));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void fetchMatches();
  }, [fetchMatches]);

  const selectedMatch = matches.find((m) => m.id === selectedId) ?? matches[0] ?? null;

  useEffect(() => {
    if (selectedMatch) {
      setAcceptQtyInput(String(selectedMatch.quantityKg));
    }
  }, [selectedMatch?.id, selectedMatch?.quantityKg]);

  const handleAccept = async () => {
    if (!selectedMatch) return;
    const requestedKg = Number(acceptQtyInput || selectedMatch.quantityKg);
    if (!Number.isFinite(requestedKg) || requestedKg <= 0 || requestedKg > selectedMatch.quantityKg) {
      showToast(`Enter an order quantity between 1 and ${selectedMatch.quantityKg} kg.`, 'error');
      return;
    }

    setIsAccepting(true);
    try {
      const res = await api.post<AcceptMatchResponse>(`/buyer/matches/${selectedMatch.id}/accept`, {
        scheduledPickupAt: pickupDateInput ? new Date(pickupDateInput).toISOString() : undefined,
        quantityKg: Math.round(requestedKg),
      });
      showToast('Match accepted and order created! Complete payment below.', 'success');
      setPickupDateInput('');
      if (res.data?.order) {
        setPaymentOrder(res.data.order);
      }
      await fetchMatches();
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to accept match right now.'), 'error');
    } finally {
      setIsAccepting(false);
    }
  };

  const handleOpenMatchOrder = async (orderId: string) => {
    setIsOpeningOrder(true);
    try {
      const res = await api.get<Order>(`/buyer/orders/${orderId}`);
      if (res.data.paymentStatus !== 'paid' && res.data.status !== 'cancelled') {
        setPaymentOrder(res.data);
      } else {
        navigate('/buyer/orders');
      }
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to load the linked order.'), 'error');
    } finally {
      setIsOpeningOrder(false);
    }
  };

  const handleReject = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedMatch) return;
    setIsRejecting(true);
    try {
      await api.post(`/buyer/matches/${selectedMatch.id}/reject`, {
        reason: rejectReason.trim() || undefined,
      });
      showToast('Match declined.', 'info');
      setRejectModalOpen(false);
      setRejectReason('');
      await fetchMatches();
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to decline match right now.'), 'error');
    } finally {
      setIsRejecting(false);
    }
  };

  const statusPillClass = (status: string) => {
    switch (status) {
      case 'accepted':
      case 'completed':
        return 'bg-emerald-50 text-emerald-700';
      case 'rejected':
      case 'failed':
        return 'bg-red-50 text-red-700';
      default:
        return 'bg-amber-50 text-amber-800';
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Link to="/buyer" className="rounded-lg p-1.5 text-slate-600 hover:bg-white">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-heading text-xl font-bold text-slate-900">Match Details</h1>
            <p className="text-xs text-slate-500">
              Review automated produce &amp; farm-waste matches from verified aggregators.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void fetchMatches()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key || 'all'}
            type="button"
            onClick={() => setStatusFilter(tab.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              statusFilter === tab.key
                ? 'bg-brand-deep text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex min-h-[320px] items-center justify-center">
          <Spinner size="lg" label="Loading supply matches..." />
        </div>
      ) : errorMessage ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-xs text-red-700">
          <AlertCircle className="mx-auto mb-2 h-7 w-7 text-red-500" />
          {errorMessage}
        </div>
      ) : matches.length === 0 || !selectedMatch ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <Heart className="h-10 w-10 text-slate-300" />
          <p className="font-heading text-base font-bold text-slate-900">No matches found</p>
          <p className="max-w-sm text-xs text-slate-500">
            When an aggregator logs verified produce or farm waste in your zone, matches appear
            here automatically.
          </p>
          <Link
            to="/buyer/listings"
            className="rounded-lg bg-[#164225] px-4 py-2 text-xs font-semibold text-white"
          >
            Browse Verified Listings
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left 4 Cols: Match Selector List */}
          <div className="space-y-2.5 lg:col-span-4">
            {matches.map((m) => {
              const active = m.id === selectedMatch.id;
              const isWaste = m.pipeline === 'waste';
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedId(m.id)}
                  className={`w-full rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-[#164225] bg-white shadow-sm ring-1 ring-[#164225]/20'
                      : 'border-slate-200/80 bg-white/80 hover:bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-heading text-sm font-bold text-slate-900">{m.category}</p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${statusPillClass(
                        m.status,
                      )}`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {isWaste ? 'Farm Waste' : 'Fresh Produce'} &bull; {m.quantityKg} kg &bull;{' '}
                    {m.zone}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right 8 Cols: Match Details Card */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs lg:col-span-8 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6">
              <div className="flex items-center gap-4">
                <img
                  src={selectedMatch.pipeline === 'waste' ? fallbackWasteImg : fallbackProduceImg}
                  alt={selectedMatch.category}
                  className="h-20 w-20 rounded-xl object-cover bg-slate-100"
                />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-heading text-xl font-bold text-slate-900">
                      {selectedMatch.category}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        selectedMatch.pipeline === 'waste'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {selectedMatch.pipeline === 'waste' ? 'Farm Waste' : 'Fresh Produce'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Match Ref: #{selectedMatch.id.slice(-8).toUpperCase()}
                    {selectedMatch.urgencyTier ? ` • Urgency: ${selectedMatch.urgencyTier}` : ''}
                  </p>
                  <span className="inline-block rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
                    {selectedMatch.quantityKg} kg total
                  </span>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold capitalize ${statusPillClass(
                  selectedMatch.status,
                )}`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {selectedMatch.status}
              </span>
            </div>

            {/* Pickup Schedule & Location */}
            <div className="mt-6 space-y-3.5">
              <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 p-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-brand-primary">
                    <Calendar className="h-4 w-4" />
                  </span>
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      PICKUP SCHEDULE
                    </span>
                    <p className="mt-0.5 text-sm font-bold text-slate-900">
                      {selectedMatch.scheduledPickupAt
                        ? formatDateTime(selectedMatch.scheduledPickupAt)
                        : 'Select preferred pickup window below'}
                    </p>
                  </div>
                </div>

                {selectedMatch.status === 'pending' && (
                  <input
                    type="datetime-local"
                    value={pickupDateInput}
                    onChange={(e) => setPickupDateInput(e.target.value)}
                    aria-label="Scheduled pickup date and time"
                    className="h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-700 focus:border-brand-primary focus:outline-none"
                  />
                )}
              </div>

              <div className="flex items-start gap-3 rounded-xl border border-slate-200/80 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-brand-primary">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    PICKUP LOCATION
                  </span>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">{selectedMatch.zone}</p>
                  <p className="text-xs text-slate-500">
                    Direct Regional Farmtry Hub &bull; Log Ref:{' '}
                    {selectedMatch.logId.slice(-8).toUpperCase()}
                  </p>
                </div>
              </div>

              {/* Match Summary Box */}
              <div className="rounded-xl border border-slate-200/80 p-4 text-xs">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <Receipt className="h-4 w-4 text-brand-primary" />
                  <span>Supply Match Summary</span>
                </div>
                <div className="mt-3 space-y-2 text-slate-600">
                  <div className="flex justify-between">
                    <span>Matched Quantity</span>
                    <span className="font-semibold text-slate-900">
                      {selectedMatch.quantityKg} kg
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Created On</span>
                    <span className="font-semibold text-slate-900">
                      {formatDateTime(selectedMatch.createdAt)}
                    </span>
                  </div>
                  {selectedMatch.rejectionReason && (
                    <div className="flex justify-between text-red-600">
                      <span>Decline Reason</span>
                      <span className="font-semibold">{selectedMatch.rejectionReason}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            {selectedMatch.status === 'pending' && selectedMatch.quantityKg > 0 && (
              <div className="mt-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F9FAF6] p-3.5 text-xs">
                  <div>
                    <label htmlFor="match-accept-qty" className="block font-bold text-slate-800">
                      Quantity to Lock In (kg)
                    </label>
                    <p className="text-[11px] text-slate-500">
                      Up to {selectedMatch.quantityKg} kg remaining in this batch
                    </p>
                  </div>
                  <input
                    id="match-accept-qty"
                    type="number"
                    min={1}
                    max={selectedMatch.quantityKg}
                    value={acceptQtyInput}
                    onChange={(e) => setAcceptQtyInput(e.target.value)}
                    className="h-9 w-28 rounded-lg border border-slate-300 bg-white px-3 text-right text-sm font-bold text-[#164225] focus:border-brand-primary focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setRejectModalOpen(true)}
                    className="h-11 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={isAccepting}
                    onClick={() => void handleAccept()}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#164225] px-5 text-sm font-semibold text-white hover:bg-brand-deep disabled:opacity-60 cursor-pointer"
                  >
                    <span>{isAccepting ? 'Creating Order...' : 'Accept Match & Pay'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {selectedMatch.status === 'accepted' && selectedMatch.orderId && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs">
                <div>
                  <p className="font-bold text-brand-deep">Order Generated for This Match</p>
                  <p className="text-slate-600">
                    Complete order payment or track delivery in Purchase History.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isOpeningOrder}
                  onClick={() => void handleOpenMatchOrder(selectedMatch.orderId!)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#164225] px-4 font-semibold text-white hover:bg-brand-deep disabled:opacity-60 cursor-pointer"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>{isOpeningOrder ? 'Loading...' : 'Pay / View Order'}</span>
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Decline Match Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        title="Decline Supply Match"
      >
        <form onSubmit={handleReject} className="space-y-4">
          <p className="text-xs text-slate-600">
            Optionally share why this match doesn&apos;t fit your schedule or specification so admins
            can reassign it.
          </p>
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Warehouse capacity full until next week"
            className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-brand-primary focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isRejecting}
              className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
            >
              {isRejecting ? 'Declining...' : 'Confirm Decline'}
            </button>
          </div>
        </form>
      </Modal>

      <OrderPaymentModal
        isOpen={Boolean(paymentOrder)}
        onClose={() => setPaymentOrder(null)}
        order={paymentOrder}
        onPaid={() => {
          setPaymentOrder(null);
          navigate('/buyer/orders');
        }}
      />
    </div>
  );
}
