import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Download,
  Package,
  ShoppingBag,
  Truck,
  Wallet,
} from 'lucide-react';
import { OrderPaymentModal } from '@/components/orders/OrderPaymentModal';
import { OrderTrackingStepper, formatOrderStatusLabel } from '@/components/orders/OrderTrackingStepper';
import { api, downloadExcel, getSoftErrorMessage } from '@/lib/api';
import { formatDate, formatDateTime, formatNgn, normalizeNigerianPhone } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import type { BuyerOrdersResponse, Order } from '@/types/api';

const ORDER_TABS = [
  { key: '', label: 'All Orders' },
  { key: 'delivered', label: 'Completed' },
  { key: 'pending', label: 'In Progress' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'cancelled', label: 'Cancelled' },
];

export function BuyerOrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const statusFilter = searchParams.get('status') ?? '';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const limit = 10;

  const [orders, setOrders] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Order Detail / GRN Modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [payTargetOrder, setPayTargetOrder] = useState<Order | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isConfirmingDelivery, setIsConfirmingDelivery] = useState(false);

  // Dispute Form inside Modal
  const [showDisputeForm, setShowDisputeForm] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputePhone, setDisputePhone] = useState('');
  const [disputeNotes, setDisputeNotes] = useState('');
  const [isFilingDispute, setIsFilingDispute] = useState(false);

  const fetchOrders = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.get<BuyerOrdersResponse>('/buyer/orders', {
        query: { status: statusFilter || undefined, page, limit },
      });
      setOrders(res.data?.orders ?? []);
      setTotal(res.data?.total ?? 0);
    } catch (err) {
      setErrorMessage(
        getSoftErrorMessage(err, 'Unable to load purchase history right now.'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  const handleTabChange = (nextStatus: string) => {
    const params = new URLSearchParams();
    if (nextStatus) params.set('status', nextStatus);
    setSearchParams(params);
  };

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      await downloadExcel('/buyer/orders/export', 'farmtry-purchase-history.xlsx');
      showToast('Excel report exported.', 'success');
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Export failed right now.'), 'error');
    } finally {
      setIsExporting(false);
    }
  };

  const openOrderDetail = async (orderId: string) => {
    setIsLoadingDetail(true);
    setShowDisputeForm(false);
    try {
      const res = await api.get<Order>(`/buyer/orders/${orderId}`);
      setSelectedOrder(res.data);
    } catch (err) {
      showToast(
        getSoftErrorMessage(err, 'Could not load order details.'),
        'error',
      );
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setIsCancelling(true);
    try {
      const res = await api.patch<Order>(`/buyer/orders/${orderId}/cancel`);
      setSelectedOrder(res.data);
      showToast('Order cancelled and stock restored.', 'info');
      await fetchOrders();
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to cancel order.'), 'error');
    } finally {
      setIsCancelling(false);
    }
  };

  const handleConfirmDelivery = async (orderId: string) => {
    setIsConfirmingDelivery(true);
    try {
      const res = await api.patch<Order>(`/buyer/orders/${orderId}/confirm-delivery`);
      setSelectedOrder(res.data);
      showToast('Order marked as delivered & commission released.', 'success');
      await fetchOrders();
    } catch (err) {
      showToast(
        getSoftErrorMessage(err, 'Unable to confirm delivery right now.'),
        'error',
      );
    } finally {
      setIsConfirmingDelivery(false);
    }
  };

  const handleFileDispute = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedOrder) return;
    if (disputeReason.trim().length < 10) {
      showToast('Dispute reason must be at least 10 characters.', 'error');
      return;
    }
    const normalized = normalizeNigerianPhone(disputePhone);
    if (!/^(?:\+234|234|0)[789][01]\d{8}$/.test(normalized)) {
      showToast('Enter a valid Nigerian contact phone number.', 'error');
      return;
    }

    setIsFilingDispute(true);
    try {
      await api.post('/buyer/disputes', {
        orderId: selectedOrder.id,
        reason: disputeReason.trim(),
        contactPhone: normalized,
        notes: disputeNotes.trim() || undefined,
      });
      showToast('Dispute filed successfully. Admin team notified.', 'success');
      setShowDisputeForm(false);
      setDisputeReason('');
      setDisputePhone('');
      setDisputeNotes('');
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to file dispute right now.'), 'error');
    } finally {
      setIsFilingDispute(false);
    }
  };

  const totalSpentCurrent = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((acc, o) => acc + o.totalAmount, 0);
  const deliveredCount = orders.filter((o) => o.status === 'delivered').length;
  const fulfillmentRate = orders.length ? Math.round((deliveredCount / orders.length) * 100) : 0;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">Purchase History</h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Track, audit, and export records for all completed and active farm procurements.
          </p>
        </div>

        <button
          type="button"
          disabled={isExporting}
          onClick={() => void handleExportCsv()}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#164225] px-4 text-xs font-semibold text-white hover:bg-brand-deep disabled:opacity-60 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{isExporting ? 'Exporting...' : 'Export CSV'}</span>
        </button>
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xs">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-primary">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              PAGE ORDER VOLUME
            </p>
            <p className="font-heading text-2xl font-bold text-slate-900">
              {formatNgn(totalSpentCurrent)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xs">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-primary">
            <ShoppingBag className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              TOTAL PURCHASE ORDERS
            </p>
            <p className="font-heading text-2xl font-bold text-slate-900">{total} Orders</p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xs">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-brand-primary">
            <Truck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              DELIVERY FULFILLMENT
            </p>
            <p className="font-heading text-2xl font-bold text-slate-900">{fulfillmentRate}%</p>
          </div>
        </div>
      </div>

      {/* Orders Container */}
      <section className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-5">
          <div className="flex flex-wrap gap-2">
            {ORDER_TABS.map((tab) => (
              <button
                key={tab.key || 'all'}
                type="button"
                onClick={() => handleTabChange(tab.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-brand-deep text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-400">Showing {orders.length} of {total}</span>
        </div>

        {isLoading ? (
          <div className="flex min-h-[240px] items-center justify-center">
            <Spinner size="lg" label="Loading orders..." />
          </div>
        ) : errorMessage ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-xs text-red-700">
            {errorMessage}
          </div>
        ) : orders.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No orders match the selected filter.
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const isInProgress =
                order.status === 'pending' ||
                order.status === 'confirmed' ||
                order.status === 'processing' ||
                order.status === 'arrived_at_warehouse' ||
                order.status === 'dispatched' ||
                order.status === 'in_transit';
              const isDelivered = order.status === 'delivered';

              return (
                <div
                  key={order.id}
                  className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
                    isInProgress
                      ? 'border-amber-300 bg-amber-50/40'
                      : 'border-slate-200/80 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                      <Package className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {order.items[0]?.title || 'Marketplace Order'}{' '}
                        <span className="font-normal text-slate-500">
                          &bull; {order.orderNumber || `#${order.id.slice(-8).toUpperCase()}`}
                        </span>
                      </p>
                      <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <Calendar className="h-3 w-3" />
                        <span>{formatDate(order.createdAt)}</span>
                        <span>&bull;</span>
                        <span>{order.items.length} item(s)</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            isDelivered
                              ? 'bg-emerald-50 text-emerald-700'
                              : isInProgress
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {formatOrderStatusLabel(order.status)}
                        </span>
                        {order.status !== 'cancelled' && (
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              order.paymentStatus === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                            }`}
                          >
                            {order.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-heading text-base font-bold text-slate-900">
                        {formatNgn(order.totalAmount)}
                      </p>
                    </div>

                    {order.paymentStatus !== 'paid' && order.status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => setPayTargetOrder(order)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-gold px-3 py-1.5 text-xs font-bold text-brand-deep hover:bg-[#eab308] cursor-pointer"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        <span>Pay Now</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void openOrderDetail(order.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        isInProgress
                          ? 'border-amber-300 bg-white text-amber-900 hover:bg-amber-50'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>View GRN</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs">
            <span className="text-slate-500">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  const p = new URLSearchParams(searchParams);
                  p.set('page', String(page - 1));
                  setSearchParams(p);
                }}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => {
                  const p = new URLSearchParams(searchParams);
                  p.set('page', String(page + 1));
                  setSearchParams(p);
                }}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-semibold disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Order Detail / GRN Modal */}
      <Modal
        isOpen={Boolean(selectedOrder) || isLoadingDetail}
        onClose={() => {
          setSelectedOrder(null);
          setShowDisputeForm(false);
        }}
        title={
          selectedOrder
            ? `Order ${selectedOrder.orderNumber || `#${selectedOrder.id.slice(-8)}`}`
            : 'Loading Order...'
        }
        maxWidthClass="max-w-xl"
      >
        {isLoadingDetail || !selectedOrder ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5">
              <div>
                <span className="text-slate-400">Status</span>
                <p className="font-bold capitalize text-slate-900">
                  {formatOrderStatusLabel(selectedOrder.status)}
                </p>
              </div>
              <div>
                <span className="text-slate-400">Payment Status</span>
                <p className="font-bold capitalize text-slate-900">
                  {selectedOrder.paymentStatus || 'pending'}
                </p>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400">Delivery Address</span>
                <p className="font-medium text-slate-800">{selectedOrder.deliveryAddress}</p>
              </div>
              <div className="col-span-2">
                <span className="text-slate-400">Placed On</span>
                <p className="font-medium text-slate-800">
                  {formatDateTime(selectedOrder.createdAt)}
                </p>
              </div>
            </div>

            <OrderTrackingStepper
              status={selectedOrder.status}
              trackingHistory={selectedOrder.trackingHistory}
            />

            {/* Line Items */}
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 px-4">
              {selectedOrder.items.map((item) => (
                <div key={item.listingId} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-slate-900">{item.title}</p>
                    <p className="text-slate-500">
                      {item.quantity} {item.unit}s &times; {formatNgn(item.unitPrice)}
                    </p>
                  </div>
                  <span className="font-bold text-slate-900">{formatNgn(item.totalPrice)}</span>
                </div>
              ))}
              {(selectedOrder.platformFeeAmount ?? 0) > 0 && (
                <div className="flex items-center justify-between py-2.5 text-slate-600">
                  <span>Platform Service Fee ({selectedOrder.platformFeePercent ?? 5}%)</span>
                  <span className="font-semibold text-slate-900">
                    {formatNgn(selectedOrder.platformFeeAmount)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between py-3 text-sm font-bold text-brand-deep">
                <span>Total</span>
                <span>{formatNgn(selectedOrder.totalAmount)}</span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap justify-between gap-2 pt-1">
              {(selectedOrder.status === 'pending' || selectedOrder.status === 'confirmed') && (
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={() => void handleCancelOrder(selectedOrder.id)}
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60 cursor-pointer"
                >
                  {isCancelling ? 'Cancelling...' : 'Cancel Order'}
                </button>
              )}

              {selectedOrder.status !== 'cancelled' && selectedOrder.paymentStatus !== 'paid' && (
                <button
                  type="button"
                  onClick={() => setPayTargetOrder(selectedOrder)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-gold px-4 py-2 font-bold text-brand-deep hover:bg-[#eab308] cursor-pointer"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  <span>Pay {formatNgn(selectedOrder.totalAmount)} Now</span>
                </button>
              )}

              {selectedOrder.status !== 'delivered' &&
                selectedOrder.status !== 'cancelled' &&
                selectedOrder.paymentStatus === 'paid' && (
                  <button
                    type="button"
                    disabled={isConfirmingDelivery}
                    onClick={() => void handleConfirmDelivery(selectedOrder.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-3.5 py-2 font-semibold text-white hover:bg-brand-deep disabled:opacity-60 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{isConfirmingDelivery ? 'Confirming...' : 'Confirm Delivery'}</span>
                  </button>
                )}

              {selectedOrder.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={() => setShowDisputeForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>{showDisputeForm ? 'Hide Dispute Form' : 'File Dispute'}</span>
                </button>
              )}
            </div>

            {showDisputeForm && (
              <form
                onSubmit={handleFileDispute}
                className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/50 p-4"
              >
                <p className="font-bold text-slate-900">Report Order Issue</p>
                <textarea
                  rows={2}
                  required
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="Describe the issue (min 10 characters)"
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-xs focus:border-brand-primary focus:outline-none"
                />
                <input
                  type="tel"
                  required
                  value={disputePhone}
                  onChange={(e) => setDisputePhone(e.target.value)}
                  placeholder="Contact Phone (e.g. 08160542190)"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-brand-primary focus:outline-none"
                />
                <input
                  type="text"
                  value={disputeNotes}
                  onChange={(e) => setDisputeNotes(e.target.value)}
                  placeholder="Additional notes (optional)"
                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-brand-primary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isFilingDispute}
                  className="rounded-lg bg-[#164225] px-4 py-2 font-semibold text-white hover:bg-brand-deep disabled:opacity-60 cursor-pointer"
                >
                  {isFilingDispute ? 'Submitting...' : 'Submit Dispute'}
                </button>
              </form>
            )}
          </div>
        )}
      </Modal>

      <OrderPaymentModal
        isOpen={Boolean(payTargetOrder)}
        onClose={() => setPayTargetOrder(null)}
        order={payTargetOrder}
        onPaid={(updated) => {
          setPayTargetOrder(null);
          if (selectedOrder?.id === updated.id) {
            setSelectedOrder(updated);
          }
          void fetchOrders();
        }}
      />
    </div>
  );
}
