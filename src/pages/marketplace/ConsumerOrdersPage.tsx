import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CreditCard,
  Package,
  QrCode,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { MarketplaceFooter } from '@/components/marketplace/MarketplaceFooter';
import { MarketplaceHeader } from '@/components/marketplace/MarketplaceHeader';
import { OrderPaymentModal } from '@/components/orders/OrderPaymentModal';
import { OrderTrackingStepper, formatOrderStatusLabel } from '@/components/orders/OrderTrackingStepper';
import { QrCodeScannerBox } from '@/components/qr/QrCodeScannerBox';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { useAuth } from '@/context/AuthContext';
import { getSoftErrorMessage, api } from '@/lib/api';
import { formatDate, formatDateTime, formatNgn, normalizeNigerianPhone } from '@/lib/format';
import type { BuyerOrdersResponse, Order, VerifyQrResponse } from '@/types/api';

const STATUS_TABS = [
  { label: 'All Orders', value: '' },
  { label: 'Pending', value: 'pending' },
  { label: 'In Transit', value: 'in_transit' },
  { label: 'Dispatched', value: 'dispatched' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Cancelled', value: 'cancelled' },
];

function getStatusTone(status: string): 'green' | 'gold' | 'red' | 'blue' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'delivered') return 'green';
  if (
    s === 'confirmed' ||
    s === 'processing' ||
    s === 'arrived_at_warehouse' ||
    s === 'dispatched' ||
    s === 'in_transit'
  ) {
    return 'blue';
  }
  if (s === 'pending') return 'gold';
  if (s === 'cancelled') return 'red';
  return 'neutral';
}

export function ConsumerOrdersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [expandedTrackId, setExpandedTrackId] = useState<string | null>(null);

  // Confirm Delivery modal
  const [confirmTarget, setConfirmTarget] = useState<Order | null>(null);
  const [confirmMode, setConfirmMode] = useState<'direct' | 'qr'>('direct');
  const [qrPayload, setQrPayload] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);

  // Payment modal
  const [payTarget, setPayTarget] = useState<Order | null>(null);

  // Cancel order
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // Report Dispute modal
  const [disputeTarget, setDisputeTarget] = useState<Order | null>(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputePhone, setDisputePhone] = useState(user?.phone ?? '');
  const [disputeNotes, setDisputeNotes] = useState('');
  const [isFilingDispute, setIsFilingDispute] = useState(false);

  const fetchOrders = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get<BuyerOrdersResponse>('/buyer/orders', {
        query: {
          status: statusFilter || undefined,
          limit: 30,
        },
      });
      setOrders(res.data.orders ?? []);
      setTotal(res.data.total ?? 0);
    } catch (err) {
      setErrorMsg(getSoftErrorMessage(err, 'Unable to load your orders right now.'));
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const handleOpenConfirm = (order: Order) => {
    setConfirmTarget(order);
    setConfirmMode('direct');
    setQrPayload('');
  };

  const handleConfirmDelivery = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!confirmTarget) return;

    setIsConfirming(true);
    try {
      if (confirmMode === 'direct') {
        await api.patch<Order>(`/buyer/orders/${confirmTarget.id}/confirm-delivery`);
        showToast('Delivery confirmed! Thank you for shopping with FarmTry.', 'success');
      } else {
        const cleanQr = qrPayload.trim();
        if (!cleanQr) {
          showToast('Enter the batch QR payload printed on your package or ticket.', 'error');
          setIsConfirming(false);
          return;
        }
        const res = await api.post<VerifyQrResponse>('/buyer/verify-qr', {
          qrPayload: cleanQr,
          orderId: confirmTarget.id,
        });
        showToast(res.data.message || 'QR verified and delivery confirmed.', 'success');
      }

      setConfirmTarget(null);
      await fetchOrders();
    } catch (err) {
      showToast(
        getSoftErrorMessage(err, 'Unable to confirm order delivery right now.'),
        'error',
      );
    } finally {
      setIsConfirming(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    try {
      await api.patch<Order>(`/buyer/orders/${orderId}/cancel`);
      showToast('Order cancelled and stock restored.', 'info');
      await fetchOrders();
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to cancel order right now.'), 'error');
    } finally {
      setCancellingId(null);
    }
  };

  const handleFileDispute = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!disputeTarget) return;
    if (disputeReason.trim().length < 10) {
      showToast('Dispute reason must be at least 10 characters.', 'error');
      return;
    }
    const cleanPhone = normalizeNigerianPhone(disputePhone);
    if (!/^(?:\+234|234|0)[789][01]\d{8}$/.test(cleanPhone)) {
      showToast('Enter a valid Nigerian contact phone number.', 'error');
      return;
    }

    setIsFilingDispute(true);
    try {
      await api.post('/buyer/disputes', {
        orderId: disputeTarget.id,
        reason: disputeReason.trim(),
        contactPhone: cleanPhone,
        notes: disputeNotes.trim() || undefined,
      });
      showToast('Dispute submitted. Our team will review it shortly.', 'success');
      setDisputeTarget(null);
      setDisputeReason('');
      setDisputeNotes('');
    } catch (err) {
      showToast(
        getSoftErrorMessage(err, 'Unable to submit dispute right now.'),
        'error',
      );
    } finally {
      setIsFilingDispute(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#f9faf4] text-[#191c19]">
      <MarketplaceHeader />

      <main className="mx-auto w-full max-w-[1040px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-wider text-brand-primary uppercase">
              Order Tracking &amp; Receipt
            </p>
            <h1 className="mt-1 font-heading text-2xl font-bold text-[#023616] sm:text-3xl">
              My Orders
            </h1>
            <p className="mt-1 text-sm text-[#414941]">
              Track your produce deliveries, confirm receipt on arrival, or report an issue.
            </p>
          </div>

          <Link to="/">
            <Button variant="outline" size="sm" leftIcon={<ShoppingBag className="h-4 w-4" />}>
              Continue Shopping
            </Button>
          </Link>
        </div>

        {/* Status Filter Pills */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === tab.value
                    ? 'bg-brand-primary text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500">{total} total order(s)</span>
        </div>

        {errorMsg && (
          <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        {isLoading ? (
          <div className="flex min-h-[280px] items-center justify-center">
            <Spinner size="lg" label="Loading your orders..." />
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-2xs">
            <Package className="mx-auto h-10 w-10 text-slate-300" />
            <h2 className="mt-3 font-heading text-lg font-bold text-[#023616]">
              No orders found
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Browse fresh produce and agro-waste listings to place your first order.
            </p>
            <Link to="/" className="mt-4 inline-block">
              <Button variant="primary" size="sm">
                Browse Marketplace
              </Button>
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {orders.map((order) => {
              const st = order.status.toLowerCase();
              const isDelivered = st === 'delivered';
              const isCancelled = st === 'cancelled';
              const canConfirm = !isDelivered && !isCancelled;
              const canCancel = st === 'pending' || st === 'confirmed';

              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#023616]">
                          #{order.orderNumber || order.id.slice(-8).toUpperCase()}
                        </span>
                        <Badge tone={getStatusTone(order.status)}>
                          {formatOrderStatusLabel(order.status).toUpperCase()}
                        </Badge>
                        <Badge tone={order.paymentStatus === 'paid' ? 'green' : 'neutral'}>
                          {(order.paymentStatus || 'pending').toUpperCase()}
                        </Badge>
                      </div>
                      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          Placed {formatDate(order.createdAt)}
                        </span>
                        <span>&bull;</span>
                        <span>Deliver to: {order.deliveryAddress}</span>
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-[11px] font-medium text-slate-400">Order Total</p>
                      <p className="font-heading text-xl font-bold text-[#023616]">
                        {formatNgn(order.totalAmount)}
                      </p>
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="divide-y divide-slate-100 py-2 text-xs">
                    {order.items.map((item) => (
                      <div
                        key={item.listingId}
                        className="flex items-center justify-between py-2"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{item.title}</p>
                          <p className="text-slate-500">
                            {item.quantity} {item.unit} &times; {formatNgn(item.unitPrice)}
                          </p>
                        </div>
                        <span className="font-semibold text-slate-900">
                          {formatNgn(item.totalPrice)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Footer Actions */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <div className="text-xs">
                      {isDelivered ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                          <CheckCircle2 className="h-4 w-4" />
                          Delivery confirmed{' '}
                          {order.qrVerifiedAt ? `on ${formatDateTime(order.qrVerifiedAt)}` : ''}
                        </span>
                      ) : isCancelled ? (
                        <span className="text-slate-500">Order cancelled</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-amber-700">
                          <Truck className="h-4 w-4" />
                          Confirm delivery once your produce arrives
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setExpandedTrackId((prev) => (prev === order.id ? null : order.id))
                        }
                        leftIcon={<Truck className="h-3.5 w-3.5 text-brand-primary" />}
                      >
                        {expandedTrackId === order.id ? 'Hide Tracking' : 'Track Order'}
                      </Button>

                      {canCancel && (
                        <Button
                          variant="outline"
                          size="sm"
                          isLoading={cancellingId === order.id}
                          onClick={() => void handleCancelOrder(order.id)}
                          className="border-red-200 text-red-700 hover:bg-red-50"
                        >
                          Cancel Order
                        </Button>
                      )}

                      {!isCancelled && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDisputeTarget(order);
                            setDisputeReason('');
                            setDisputeNotes('');
                            setDisputePhone(user?.phone ?? '');
                          }}
                          leftIcon={<AlertTriangle className="h-3.5 w-3.5 text-amber-600" />}
                        >
                          Report Issue
                        </Button>
                      )}

                      {canConfirm && order.paymentStatus !== 'paid' && (
                        <Button
                          variant="gold"
                          size="sm"
                          onClick={() => setPayTarget(order)}
                          leftIcon={<CreditCard className="h-4 w-4" />}
                        >
                          Pay Now
                        </Button>
                      )}

                      {canConfirm && order.paymentStatus === 'paid' && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleOpenConfirm(order)}
                          leftIcon={<CheckCircle2 className="h-4 w-4" />}
                          className="bg-brand-primary"
                        >
                          Confirm Delivery
                        </Button>
                      )}
                    </div>
                  </div>

                  {expandedTrackId === order.id && (
                    <div className="mt-4">
                      <OrderTrackingStepper
                        status={order.status}
                        trackingHistory={order.trackingHistory}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      <MarketplaceFooter />

      {/* Confirm Delivery Modal (Direct Receipt or Optional QR Scan) */}
      <Modal
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        title="Confirm Order Delivery"
        maxWidthClass="max-w-md"
      >
        {confirmTarget && (
          <form onSubmit={handleConfirmDelivery} className="space-y-4 text-sm">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <p className="font-mono font-bold text-[#023616]">
                #{confirmTarget.orderNumber || confirmTarget.id.slice(-8).toUpperCase()}
              </p>
              <p className="mt-1 text-slate-600">
                Total: <strong>{formatNgn(confirmTarget.totalAmount)}</strong> •{' '}
                {confirmTarget.items.length} item(s)
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 text-xs">
              <button
                type="button"
                onClick={() => setConfirmMode('direct')}
                className={`rounded-lg py-2 font-semibold cursor-pointer ${
                  confirmMode === 'direct' ? 'bg-brand-primary text-white' : 'text-slate-600'
                }`}
              >
                Confirm Receipt
              </button>
              <button
                type="button"
                onClick={() => setConfirmMode('qr')}
                className={`inline-flex items-center justify-center gap-1 rounded-lg py-2 font-semibold cursor-pointer ${
                  confirmMode === 'qr' ? 'bg-brand-primary text-white' : 'text-slate-600'
                }`}
              >
                <QrCode className="h-3.5 w-3.5" />
                Verify QR Ticket
              </button>
            </div>

            {confirmMode === 'direct' ? (
              <p className="rounded-xl border border-brand-leaf/30 bg-brand-light p-3.5 text-xs leading-relaxed text-brand-deep">
                By confirming delivery, you acknowledge that all items in this order have arrived in
                good condition.
              </p>
            ) : (
              <div className="space-y-3">
                <QrCodeScannerBox
                  compact
                  isBusy={isConfirming}
                  onDetected={(decoded) => {
                    setQrPayload(decoded);
                    showToast('QR code read! Tap Mark as Delivered to confirm.', 'success');
                  }}
                />
                <Input
                  label="Dispatch QR Ticket Code"
                  placeholder="Scan QR above or enter ticket code"
                  value={qrPayload}
                  onChange={(e) => setQrPayload(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setConfirmTarget(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isConfirming}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Mark as Delivered
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Dispute Modal */}
      <Modal
        isOpen={Boolean(disputeTarget)}
        onClose={() => setDisputeTarget(null)}
        title="Report Delivery Issue"
        maxWidthClass="max-w-md"
      >
        {disputeTarget && (
          <form onSubmit={handleFileDispute} className="space-y-4 text-sm">
            <p className="text-xs text-slate-600">
              Reporting an issue for order{' '}
              <strong className="font-mono">#{disputeTarget.orderNumber}</strong>.
            </p>
            <textarea
              rows={3}
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Describe missing items, quality issues, or weight discrepancy (min 10 chars)..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm text-slate-900 focus:border-brand-primary focus:outline-none"
              required
            />
            <Input
              label="Contact Phone"
              type="tel"
              placeholder="08031234567"
              value={disputePhone}
              onChange={(e) => setDisputePhone(e.target.value)}
              required
            />
            <Input
              label="Notes (optional)"
              value={disputeNotes}
              onChange={(e) => setDisputeNotes(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setDisputeTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="danger" size="sm" isLoading={isFilingDispute}>
                Submit Dispute
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <OrderPaymentModal
        isOpen={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        order={payTarget}
        onPaid={() => {
          setPayTarget(null);
          void fetchOrders();
        }}
      />
    </div>
  );
}
