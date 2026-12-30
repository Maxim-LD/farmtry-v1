import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Download,
  Heart,
  Package,
  QrCode,
  RefreshCw,
  Search,
  ShoppingBag,
  Truck,
  Wallet,
} from 'lucide-react';
import { api, ApiClientError, downloadExcel } from '@/lib/api';
import { formatDate, formatNgn } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/ui/Toast';
import { Spinner } from '@/components/ui/Spinner';
import type { BuyerDashboardData, BuyerMatchesResponse, SupplyMatch } from '@/types/api';

export function BuyerDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [dashboard, setDashboard] = useState<BuyerDashboardData | null>(null);
  const [pendingMatches, setPendingMatches] = useState<SupplyMatch[]>([]);
  const [pendingMatchesTotal, setPendingMatchesTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [dashRes, matchesRes] = await Promise.all([
        api.get<BuyerDashboardData>('/buyer/dashboard'),
        api.get<BuyerMatchesResponse>('/buyer/matches', {
          query: { status: 'pending', limit: 5 },
        }),
      ]);
      setDashboard(dashRes.data);
      setPendingMatches(matchesRes.data?.matches ?? []);
      setPendingMatchesTotal(matchesRes.data?.total ?? 0);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load dashboard metrics. Ensure local backend is running.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      await downloadExcel('/buyer/orders/export', 'farmtry-purchase-history.xlsx');
      showToast('Purchase history Excel downloaded.', 'success');
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Excel export failed.', 'error');
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[380px] items-center justify-center">
        <Spinner size="lg" label="Loading buyer dashboard..." />
      </div>
    );
  }

  if (errorMessage || !dashboard) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-10 text-center">
        <AlertCircle className="h-8 w-8 text-red-600" />
        <p className="text-sm font-semibold text-red-900">Could not load Buyer Dashboard</p>
        <p className="text-xs text-red-700">{errorMessage}</p>
        <button
          type="button"
          onClick={() => void loadDashboard()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const { profile, stats, recentOrders } = dashboard;
  const firstName =
    profile.firstName || profile.contactPerson?.split(' ')[0] || user?.firstName || 'Buyer';
  const maxOrderAmt = Math.max(1, ...recentOrders.map((o) => o.totalAmount));

  return (
    <div className="space-y-6">
      {/* Greeting & Date Pill */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-brand-primary sm:text-[28px]">
            Welcome {firstName}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
            Here is what is happening with your orders and deliveries today.
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-2xs">
          <Calendar className="h-3.5 w-3.5 text-brand-primary" />
          <span>{formatDate(new Date().toISOString())}</span>
        </span>
      </div>

      {/* Pending Matches Banner */}
      {pendingMatchesTotal > 0 && (
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200 bg-[#f0fdf4] p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-leaf text-white">
              <Heart className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-heading text-sm font-bold text-brand-deep">
                  {pendingMatchesTotal} New {pendingMatchesTotal === 1 ? 'Match' : 'Matches'}{' '}
                  Awaiting Your Confirmation
                </p>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  Action Required
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                {pendingMatches
                  .slice(0, 2)
                  .map((m) => `${m.category} (${m.quantityKg} kg in ${m.zone})`)
                  .join(' & ')}{' '}
                matched to your sourcing criteria.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2">
            <Link
              to="/buyer/matches"
              className="rounded-xl bg-[#164225] px-4 py-2 text-xs font-semibold text-white hover:bg-brand-deep"
            >
              Review &amp; Accept ({pendingMatchesTotal})
            </Link>
            <Link
              to="/buyer/matches"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              View All Matches
            </Link>
          </div>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Wallet className="h-4 w-4 text-brand-primary" />
            <span>Total Spent</span>
          </div>
          <p className="mt-3 font-heading text-2xl font-bold text-slate-900">
            {formatNgn(stats.totalSpent)}
          </p>
          <p className="mt-2 text-xs text-slate-500">{stats.totalOrders} total orders placed</p>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Package className="h-4 w-4 text-brand-primary" />
            <span>Active Orders</span>
          </div>
          <p className="mt-3 font-heading text-2xl font-bold text-slate-900">
            {stats.pendingOrders}
          </p>
          <Link
            to="/buyer/orders"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
          >
            <span>View Orders</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Truck className="h-4 w-4 text-brand-primary" />
            <span>Completed Deliveries</span>
          </div>
          <p className="mt-3 font-heading text-2xl font-bold text-slate-900">
            {stats.completedOrders}
          </p>
          <Link
            to="/buyer/orders?status=delivered"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
          >
            <span>View Details</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <ShoppingBag className="h-4 w-4 text-brand-primary" />
            <span>Saved &amp; Cart</span>
          </div>
          <p className="mt-3 font-heading text-2xl font-bold text-slate-900">
            {stats.savedItemCount} saved
          </p>
          <Link
            to="/buyer/listings"
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
          >
            <span>{stats.cartItemCount} in cart &bull; Browse</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* 3 Quick Action Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Link
          to="/buyer/listings"
          className="flex items-center gap-3.5 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-2xs transition-colors hover:border-brand-primary/40"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-primary">
            <Search className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Browse Verified Listings</p>
            <p className="text-xs text-slate-500">Fresh produce &amp; agri-waste supply</p>
          </div>
        </Link>

        <Link
          to="/buyer/qr-scanner"
          className="flex items-center gap-3.5 rounded-2xl border border-slate-200/70 bg-white p-4 shadow-2xs transition-colors hover:border-brand-primary/40"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-primary">
            <QrCode className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">Scan Receiving QR Code</p>
            <p className="text-xs text-slate-500">Confirm warehouse delivery arrival</p>
          </div>
        </Link>

        <button
          type="button"
          disabled={isExporting}
          onClick={() => void handleExportCsv()}
          className="flex items-center gap-3.5 rounded-2xl border border-slate-200/70 bg-white p-4 text-left shadow-2xs transition-colors hover:border-brand-primary/40 disabled:opacity-60 cursor-pointer"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-primary">
            <Download className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {isExporting ? 'Exporting CSV...' : 'Download Purchase Reports'}
            </p>
            <p className="text-xs text-slate-500">Orders, tax &amp; audit statements</p>
          </div>
        </button>
      </div>

      {/* Bottom 2-Col Chart + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-2xs lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-heading text-base font-bold text-slate-900">
                Recent Order Spending
              </h2>
              <p className="text-xs text-slate-500">Order value distribution across recent lots</p>
            </div>
            <span className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600">
              Last {recentOrders.length} Orders
            </span>
          </div>

          {recentOrders.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-xs text-slate-400">
              No recent order activity yet.
            </div>
          ) : (
            <div className="mt-8 flex h-56 items-end justify-around gap-3 border-b border-slate-100 pb-2">
              {recentOrders.slice(0, 6).map((order) => {
                const pct = Math.max(12, Math.round((order.totalAmount / maxOrderAmt) * 100));
                return (
                  <div key={order.id} className="flex flex-1 flex-col items-center gap-2 h-full justify-end">
                    <span className="text-[10px] font-semibold text-slate-600">
                      {formatNgn(order.totalAmount)}
                    </span>
                    <div
                      className="w-full max-w-10 rounded-t-lg bg-brand-primary transition-all"
                      style={{ height: `${pct}%` }}
                      title={`${order.orderNumber || order.id}: ${formatNgn(order.totalAmount)}`}
                    />
                    <span className="truncate max-w-full text-[10px] text-slate-400">
                      {order.orderNumber ? `#${order.orderNumber.slice(-4)}` : formatDate(order.createdAt)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-2xs lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-bold text-slate-900">Recent Activity</h2>
            <Link
              to="/buyer/orders"
              className="text-xs font-semibold text-brand-primary hover:underline"
            >
              View All &rarr;
            </Link>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {recentOrders.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">No orders placed yet.</p>
            ) : (
              recentOrders.map((order) => (
                <div key={order.id} className="flex items-center justify-between gap-3 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand-primary">
                      <Package className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {order.items[0]?.title || order.orderNumber || 'Order'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        <span className="capitalize">{order.status}</span> &bull;{' '}
                        {formatNgn(order.totalAmount)}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-400">
                    {formatDate(order.createdAt)}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
