import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  Plus,
  QrCode,
  Receipt,
  Search,
  Ticket,
  Wallet,
} from 'lucide-react';
import {
  ORDER_TRACKING_STAGES,
  OrderTrackingStepper,
  formatOrderStatusLabel,
} from '@/components/orders/OrderTrackingStepper';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { ApiClientError, api } from '@/lib/api';
import {
  exportRowsToExcel,
  formatDate,
  formatDateTime,
  formatNgn,
  formatShortRef,
} from '@/lib/format';
import type {
  AdminAnalyticsData,
  AdminDashboardData,
  AdminOrderItem,
  AdminOrdersResponse,
  UpdateOrderStatusResponse,
} from '@/types/api';

const ORDER_STATUS_TABS = [
  { label: 'All Orders', value: '' },
  { label: 'Pending', value: 'pending' },
  { label: 'Confirmed', value: 'confirmed' },
  { label: 'Processing', value: 'processing' },
  { label: 'At Warehouse', value: 'arrived_at_warehouse' },
  { label: 'Dispatched', value: 'dispatched' },
  { label: 'In Transit', value: 'in_transit' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Cancelled', value: 'cancelled' },
];

function getOrderStatusTone(status: string): 'green' | 'gold' | 'red' | 'blue' | 'neutral' {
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

function getPaymentStatusTone(status: string): 'green' | 'gold' | 'red' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'paid') return 'green';
  if (s === 'pending') return 'gold';
  if (s === 'refunded' || s === 'failed') return 'red';
  return 'neutral';
}

export function AdminTransactionsPage() {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const limit = 15;

  const [orders, setOrders] = useState<AdminOrderItem[]>([]);
  const [total, setTotal] = useState(0);
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderItem | null>(null);
  const [nextTrackingStatus, setNextTrackingStatus] = useState('confirmed');
  const [trackingLocation, setTrackingLocation] = useState('');
  const [trackingNote, setTrackingNote] = useState('');
  const [isUpdatingTracking, setIsUpdatingTracking] = useState(false);

  useEffect(() => {
    if (selectedOrder) {
      setNextTrackingStatus(selectedOrder.status);
      setTrackingLocation('');
      setTrackingNote('');
    }
  }, [selectedOrder?.id]);

  const handleUpdateOrderTracking = async () => {
    if (!selectedOrder) return;
    setIsUpdatingTracking(true);
    try {
      const res = await api.patch<UpdateOrderStatusResponse>(
        `/admin/orders/${selectedOrder.id}/status`,
        {
          status: nextTrackingStatus,
          location: trackingLocation.trim() || undefined,
          note: trackingNote.trim() || undefined,
        },
      );
      showToast(res.data?.message || 'Order tracking stage updated.', 'success');
      setSelectedOrder({
        ...selectedOrder,
        status: res.data?.status ?? nextTrackingStatus,
        trackingHistory: res.data?.trackingHistory ?? selectedOrder.trackingHistory,
      });
      await fetchOrders();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to update tracking stage.',
        'error',
      );
    } finally {
      setIsUpdatingTracking(false);
    }
  };

  const fetchOrders = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
      });
      if (statusFilter) params.set('status', statusFilter);
      if (paymentFilter) params.set('paymentStatus', paymentFilter);

      const res = await api.get<AdminOrdersResponse>(`/admin/orders?${params.toString()}`);
      setOrders(res.data.orders ?? []);
      setTotal(res.data.total ?? 0);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to load platform orders.');
    } finally {
      setIsLoading(false);
    }
  }, [page, statusFilter, paymentFilter]);

  useEffect(() => {
    void fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    Promise.allSettled([
      api.get<AdminAnalyticsData>('/admin/analytics'),
      api.get<AdminDashboardData>('/admin/dashboard'),
    ]).then(([analyticsRes, dashRes]) => {
      if (analyticsRes.status === 'fulfilled') setAnalytics(analyticsRes.value.data);
      if (dashRes.status === 'fulfilled') setDashboard(dashRes.value.data);
    });
  }, []);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        (o.deliveryAddress ?? '').toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q) ||
        o.paymentStatus.toLowerCase().includes(q),
    );
  }, [orders, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(total, page * limit);

  const handleExportCsv = () => {
    if (filteredOrders.length === 0) {
      showToast('No orders on the current view to export.', 'info');
      return;
    }
    exportRowsToExcel(
      `farmtry-transactions-page-${page}.xlsx`,
      [
        'Order Number',
        'Buyer Ref',
        'Amount (NGN)',
        'Currency',
        'Order Status',
        'Payment Status',
        'Delivery Address',
        'QR Verified At',
        'Created At',
      ],
      filteredOrders.map((o) => [
        o.orderNumber,
        formatShortRef('BUY', o.buyerId),
        o.totalAmount,
        o.currency || 'NGN',
        o.status,
        o.paymentStatus,
        o.deliveryAddress || 'Hub Pickup',
        o.qrVerifiedAt ? formatDateTime(o.qrVerifiedAt) : '',
        formatDateTime(o.createdAt),
      ]),
    );
    showToast('Transactions ledger CSV exported.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* 4 Primary Backed KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Platform Revenue (5% Fee)
              </p>
              <p className="mt-2 font-heading text-2xl font-bold text-[#164225]">
                {formatNgn(analytics?.financials.platformRevenue)}
              </p>
            </div>
            <span className="rounded-xl bg-brand-light p-2.5 text-[#164225]">
              <Wallet className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-600">
            Gross Settled: {formatNgn(analytics?.financials.totalOrderRevenue)} ({analytics?.financials.paidOrdersCount ?? 0} paid)
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Orders In Progress
              </p>
              <p className="mt-2 font-heading text-2xl font-bold text-slate-900">
                {(dashboard?.orders.pending ?? 0) + (dashboard?.orders.processing ?? 0)}
              </p>
            </div>
            <span className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
              <Clock className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">
            {dashboard?.orders.pending ?? 0} pending • {dashboard?.orders.processing ?? 0} awaiting delivery
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Delivered Orders
              </p>
              <p className="mt-2 font-heading text-2xl font-bold text-slate-900">
                {dashboard?.orders.delivered ?? 0}
              </p>
            </div>
            <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">
            Out of {dashboard?.orders.total ?? total} total platform orders
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Voucher Redemptions
              </p>
              <p className="mt-2 font-heading text-2xl font-bold text-slate-900">
                {formatNgn(analytics?.financials.voucherRedemptionTotal)}
              </p>
            </div>
            <span className="rounded-xl bg-sky-50 p-2.5 text-sky-700">
              <Ticket className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">Redeemed at agro-dealer partners</p>
        </Card>
      </div>

      {/* Main Transactions Card */}
      <Card className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-2xl font-bold text-slate-900">Transactions</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Track and manage all platform orders and payment statuses.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              leftIcon={<Download className="h-4 w-4" />}
            >
              Export Ledger
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled
              title="Manual payout preview only — disbursements are automated on intake verification"
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Manual Payout
            </Button>
          </div>
        </div>

        {/* Search & Payment Filter */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by Order #, delivery destination, or status..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#164225] focus:outline-none focus:ring-2 focus:ring-[#164225]/15"
            />
          </div>

          <select
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#164225] focus:outline-none"
          >
            <option value="">All Payment Statuses</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="refunded">Refunded</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        {/* Order Status Pills */}
        <div className="flex flex-wrap gap-2">
          {ORDER_STATUS_TABS.map((tab) => {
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
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        {/* Table */}
        {isLoading ? (
          <div className="flex min-h-[240px] items-center justify-center">
            <Spinner size="md" label="Loading orders ledger..." />
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-10 text-center">
            <Receipt className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm font-medium text-slate-700">No orders match these filters</p>
            <p className="mt-1 text-xs text-slate-500">
              Platform checkout and bulk offtake orders appear here in real time.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3.5">Order #</th>
                  <th className="px-5 py-3.5">Delivery Destination</th>
                  <th className="px-5 py-3.5">Buyer Ref</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5">Payment</th>
                  <th className="px-5 py-3.5">Fulfillment</th>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-mono text-xs font-bold text-[#164225]">
                      {order.orderNumber}
                    </td>
                    <td className="px-5 py-4 text-slate-700">
                      <span className="line-clamp-1 max-w-[220px]">
                        {order.deliveryAddress || 'Hub Pickup / Standard Dispatch'}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-500">
                      {formatShortRef('BUY', order.buyerId)}
                    </td>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {formatNgn(order.totalAmount)}
                    </td>
                    <td className="px-5 py-4">
                      <Badge tone={getPaymentStatusTone(order.paymentStatus)}>
                        {order.paymentStatus.toUpperCase()}
                      </Badge>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5">
                        <Badge tone={getOrderStatusTone(order.status)}>
                          {order.status.toUpperCase()}
                        </Badge>
                        {order.qrVerifiedAt && (
                          <span title={`QR verified ${formatDateTime(order.qrVerifiedAt)}`}>
                            <QrCode className="h-3.5 w-3.5 text-brand-leaf" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500">
                      {formatDate(order.createdAt)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedOrder(order)}
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-800">{startIdx}</strong>–
            <strong className="text-slate-800">{endIdx}</strong> of{' '}
            <strong className="text-slate-800">{total}</strong> orders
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
            <span className="px-2 font-medium text-slate-700">
              Page {page} of {totalPages}
            </span>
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

      {/* Order Detail Modal */}
      <Modal
        isOpen={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title="Transaction & Order Record"
        maxWidthClass="max-w-xl"
      >
        {selectedOrder && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-xs text-slate-400">Order Reference</p>
                <p className="font-mono text-base font-bold text-[#164225]">
                  {selectedOrder.orderNumber}
                </p>
              </div>
              <p className="font-heading text-xl font-bold text-slate-900">
                {formatNgn(selectedOrder.totalAmount)}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-white p-4 text-xs">
              <div>
                <dt className="text-slate-400">Fulfillment Status</dt>
                <dd className="mt-1">
                  <Badge tone={getOrderStatusTone(selectedOrder.status)}>
                    {formatOrderStatusLabel(selectedOrder.status).toUpperCase()}
                  </Badge>
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Payment Status</dt>
                <dd className="mt-1">
                  <Badge tone={getPaymentStatusTone(selectedOrder.paymentStatus)}>
                    {selectedOrder.paymentStatus.toUpperCase()}
                  </Badge>
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Buyer Reference</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-800">
                  {formatShortRef('BUY', selectedOrder.buyerId)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Platform Service Fee</dt>
                <dd className="mt-0.5 font-semibold text-[#164225]">
                  {formatNgn(selectedOrder.platformFeeAmount)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Created At</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {formatDateTime(selectedOrder.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Commission Release</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {selectedOrder.commissionReleasedAt
                    ? formatDateTime(selectedOrder.commissionReleasedAt)
                    : 'Pending delivery'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-400">Delivery Address</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {selectedOrder.deliveryAddress || 'Hub Pickup / Standard Dispatch'}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-slate-400">QR GRN Verification</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {selectedOrder.qrVerifiedAt
                    ? `Verified ${formatDateTime(selectedOrder.qrVerifiedAt)}`
                    : 'Awaiting buyer QR scan at delivery'}
                </dd>
              </div>
            </dl>

            <OrderTrackingStepper
              status={selectedOrder.status}
              trackingHistory={selectedOrder.trackingHistory}
              compact
            />

            {selectedOrder.status !== 'cancelled' && selectedOrder.status !== 'delivered' && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold uppercase tracking-wider text-slate-600">
                    Update Tracking Stage
                  </p>
                  <span className="text-[11px] text-slate-500">
                    Delivery is confirmed by buyer or consumer
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Next Stage
                    </label>
                    <select
                      value={nextTrackingStatus}
                      onChange={(e) => setNextTrackingStatus(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-brand-primary focus:outline-none"
                    >
                      <option value="pending">Pending Confirmation</option>
                      {ORDER_TRACKING_STAGES.filter((s) => s.key !== 'delivered').map((stage) => (
                        <option key={stage.key} value={stage.key}>
                          {stage.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Hub / Location (Optional)
                    </label>
                    <input
                      type="text"
                      value={trackingLocation}
                      onChange={(e) => setTrackingLocation(e.target.value)}
                      placeholder="e.g. Ibadan Aggregation Hub"
                      className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Update Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={trackingNote}
                      onChange={(e) => setTrackingNote(e.target.value)}
                      placeholder="e.g. Produce quality-checked and loaded onto truck"
                      className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-brand-primary focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={isUpdatingTracking}
                    onClick={() => void handleUpdateOrderTracking()}
                  >
                    Save Stage Update
                  </Button>
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setSelectedOrder(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
