import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  Package,
  RefreshCw,
  Scale,
  ShoppingBag,
  Users,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { api } from '@/lib/api';
import { formatDateTime, formatNgn, formatWeightKg } from '@/lib/format';
import type { AdminAnalyticsData, AdminDashboardData, AuditLogItem, AuditLogsResponse } from '@/types/api';

function formatAuditAction(action: string): string {
  return action
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function summarizeAuditDetails(log: AuditLogItem): string {
  const details = log.details ?? {};
  const parts: string[] = [];
  if (typeof details.voucherCode === 'string' && details.voucherCode) {
    parts.push(`Voucher ${details.voucherCode}`);
  }
  if (typeof details.totalValue === 'number') {
    parts.push(`Settled ${formatNgn(details.totalValue)}`);
  }
  if (typeof details.newRole === 'string') {
    parts.push(`Role → ${details.newRole}`);
  }
  if (typeof details.reason === 'string' && details.reason) {
    parts.push(details.reason.slice(0, 60));
  }
  if (typeof details.previousStatus === 'string' && parts.length === 0) {
    parts.push(`Prev status: ${details.previousStatus}`);
  }
  return parts.length > 0 ? parts.join(' • ') : `${log.targetType.toLowerCase()} updated`;
}

export function AdminDashboardPage() {
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async (refresh = false) => {
    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setErrorMsg(null);

    try {
      const [dashRes, analyticsRes, auditRes] = await Promise.allSettled([
        api.get<AdminDashboardData>('/admin/dashboard'),
        api.get<AdminAnalyticsData>('/admin/analytics'),
        api.get<AuditLogsResponse>('/admin/audit-logs?limit=8'),
      ]);

      if (dashRes.status === 'fulfilled') setDashboard(dashRes.value.data);
      if (analyticsRes.status === 'fulfilled') setAnalytics(analyticsRes.value.data);
      if (auditRes.status === 'fulfilled') setAuditLogs(auditRes.value.data.logs ?? []);

      if (
        dashRes.status === 'rejected' &&
        analyticsRes.status === 'rejected' &&
        auditRes.status === 'rejected'
      ) {
        setErrorMsg('Unable to load admin metrics from the server. Please try again.');
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" label="Loading Admin Dashboard..." />
      </div>
    );
  }

  const queues = dashboard?.queues;
  const totalPendingVerifications =
    (queues?.pendingIntakeLogs ?? 0) +
    (queues?.pendingAggregatorKyc ?? 0) +
    (queues?.pendingBuyerKyc ?? 0) +
    (queues?.pendingDealerKyc ?? 0);

  const usersStats = analytics?.users;
  const totalEcosystemUsers =
    (usersStats?.totalFarmers ?? 0) +
    (usersStats?.totalAggregators ?? 0) +
    (usersStats?.totalBuyers ?? 0) +
    (usersStats?.totalDealers ?? 0) +
    (usersStats?.totalConsumers ?? 0);

  const verifiedProduceKg = analytics?.supply.verifiedProduceKg ?? 0;
  const recoveredWasteKg = analytics?.supply.recoveredWasteKg ?? 0;
  const totalVerifiedWeight = Math.max(1, verifiedProduceKg + recoveredWasteKg);
  const producePct = Math.round((verifiedProduceKg / totalVerifiedWeight) * 100);
  const wastePct = Math.round((recoveredWasteKg / totalVerifiedWeight) * 100);
  const zones = analytics?.geographicBreakdown ?? [];
  const maxZoneKg = Math.max(1, ...zones.map((z) => z.totalKg || 0));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-widest text-[#164225] uppercase">
            Platform Overview
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Real-time snapshot of field intake verifications, KYC queues, orders, and ecosystem
            growth.
          </p>
        </div>

        <Button
          variant="outline"
          size="md"
          isLoading={isRefreshing}
          onClick={() => loadData(true)}
          leftIcon={<RefreshCw className="h-4 w-4" />}
        >
          Refresh Metrics
        </Button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* 4 Primary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500">Pending Verifications</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">
                {totalPendingVerifications}
              </p>
            </div>
            <span className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
              <ClipboardCheck className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
            <span>
              {queues?.pendingIntakeLogs ?? 0} logs •{' '}
              {(queues?.pendingAggregatorKyc ?? 0) +
                (queues?.pendingBuyerKyc ?? 0) +
                (queues?.pendingDealerKyc ?? 0)}{' '}
              KYC
            </span>
            <Link
              to="/admin/verifications"
              className="inline-flex items-center gap-1 font-semibold text-[#164225] hover:underline"
            >
              Review <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500">Gross Merchandise Value (GMV)</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">
                {formatNgn(analytics?.financials.gmv ?? analytics?.financials.totalOrderRevenue)}
              </p>
            </div>
            <span className="rounded-xl bg-brand-light p-2.5 text-[#164225]">
              <Wallet className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="font-semibold text-[#164225]">
              Commission: {formatNgn(analytics?.financials.platformRevenue)}
            </span>
            <span className="font-semibold text-amber-700">
              Ad Rev: {formatNgn(analytics?.financials.sponsoredRevenue ?? 0)}
            </span>
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500">Active Supply & Orders</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">
                {dashboard?.listings.active ?? 0}{' '}
                <span className="text-sm font-medium text-slate-500">listings</span>
              </p>
            </div>
            <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
              <ShoppingBag className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4 text-xs text-slate-500">
            Orders: {dashboard?.orders.pending ?? 0} pending • {dashboard?.orders.processing ?? 0} in
            transit • {dashboard?.orders.delivered ?? 0} delivered
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500">Registered Ecosystem</p>
              <p className="mt-2 font-heading text-3xl font-bold text-slate-900">
                {dashboard?.users?.total ?? totalEcosystemUsers}
              </p>
            </div>
            <span className="rounded-xl bg-sky-50 p-2.5 text-sky-700">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500">
            <span className="font-semibold text-sky-700">
              +{dashboard?.users?.newSignupsLast7d ?? usersStats?.newSignupsLast7d ?? 0} signups (7d)
            </span>
            <span>
              24h logins: {dashboard?.users?.activeLoginsLast24h ?? usersStats?.dau ?? 0} • MAU{' '}
              {usersStats?.mau ?? 0}
            </span>
          </div>
        </Card>
      </div>

      {/* BRD Revenue Quality, Marketplace Efficiency & Activation Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Unit Economics
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-heading text-xl font-bold text-slate-900">
              {formatNgn(analytics?.financials.averageOrderValue ?? 0)}
            </span>
            <Badge tone="green">
              {(analytics?.financials.takeRatePercent ?? 0).toFixed(2)}% Take Rate
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Avg Order Value &bull; {analytics?.financials.paidOrdersCount ?? 0} settled orders
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Marketplace Reliability
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-heading text-xl font-bold text-slate-900">
              {(analytics?.efficiency?.orderCancellationRatePercent ?? 0).toFixed(1)}% Cancel
            </span>
            <span className="text-xs font-semibold text-amber-700">
              {(analytics?.efficiency?.disputeRatePercent ?? 0).toFixed(1)}% Dispute
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Repeat buyer rate: {(analytics?.efficiency?.repeatBuyerRatePercent ?? 0).toFixed(1)}%
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Farmer Activation
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-heading text-xl font-bold text-[#164225]">
              {analytics?.activation?.activatedSuppliers ?? 0} Farmers
            </span>
            <span className="text-xs font-semibold text-slate-600">
              {analytics?.activation?.activatedAggregators ?? 0} Aggregators
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Farmers with verified produce/waste intake
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Buyer Activation &amp; Payouts
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-heading text-xl font-bold text-slate-900">
              {analytics?.activation?.activatedBuyers ?? 0} Buyers
            </span>
            <span className="text-xs font-semibold text-emerald-700">
              Comm Due: {formatNgn(analytics?.financials.pendingAggregatorCommissions)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Buyers with at least one completed purchase
          </p>
        </Card>
      </div>

      {/* Middle Section: Supply Pipeline + Action Queues */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-lg font-semibold text-slate-900">
                Supply Pipeline & Regional Zones
              </h2>
              <p className="text-xs text-slate-500">
                Verified field intake tonnage across fresh produce and agro-waste pipelines
              </p>
            </div>
            <Badge tone="green">
              <Package className="h-3.5 w-3.5" />
              {dashboard?.listings.total ?? 0} Total Listings
            </Badge>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Fresh Produce Verified</span>
                <span>{analytics?.supply.produceListings ?? 0} listings</span>
              </div>
              <p className="mt-1.5 font-heading text-xl font-bold text-[#164225]">
                {formatWeightKg(verifiedProduceKg)}
              </p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#164225] transition-all"
                  style={{ width: `${verifiedProduceKg > 0 ? Math.max(6, producePct) : 0}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Agro-Waste Recovered</span>
                <span>{analytics?.supply.wasteListings ?? 0} listings</span>
              </div>
              <p className="mt-1.5 font-heading text-xl font-bold text-amber-700">
                {formatWeightKg(recoveredWasteKg)}
              </p>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-brand-gold transition-all"
                  style={{ width: `${recoveredWasteKg > 0 ? Math.max(6, wastePct) : 0}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase">
              <MapPin className="h-3.5 w-3.5" />
              Geographic Intake Breakdown
            </h3>
            {zones.length === 0 ? (
              <p className="mt-3 rounded-xl border border-dashed border-slate-200 p-4 text-sm text-slate-500">
                No intake logs recorded across zones yet.
              </p>
            ) : (
              <div className="mt-3 space-y-3">
                {zones.slice(0, 5).map((z) => {
                  const pct = Math.round(((z.totalKg || 0) / maxZoneKg) * 100);
                  return (
                    <div key={z.zone} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-800">{z.zone}</span>
                        <span className="text-xs text-slate-500">
                          {z.logsCount} logs •{' '}
                          <strong className="text-slate-800">{formatWeightKg(z.totalKg)}</strong>
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-brand-leaf"
                          style={{ width: `${Math.max(4, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        {/* Action Queues */}
        <Card className="flex flex-col justify-between p-6 lg:col-span-4">
          <div>
            <h2 className="font-heading text-lg font-semibold text-slate-900">Action Queues</h2>
            <p className="text-xs text-slate-500">Items awaiting administrator decision</p>

            <div className="mt-4 divide-y divide-slate-100">
              <Link
                to="/admin/verifications?tab=logs"
                className="flex items-center justify-between py-3 transition-colors hover:bg-slate-50 rounded-lg px-2 -mx-2"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800">Pending Intake Logs</p>
                  <p className="text-xs text-slate-500">Verify & mint farmer settlements</p>
                </div>
                <Badge tone={(queues?.pendingIntakeLogs ?? 0) > 0 ? 'gold' : 'green'}>
                  {queues?.pendingIntakeLogs ?? 0}
                </Badge>
              </Link>

              <Link
                to="/admin/verifications?tab=kyc&queue=aggregators"
                className="flex items-center justify-between py-3 transition-colors hover:bg-slate-50 rounded-lg px-2 -mx-2"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800">Aggregator KYC</p>
                  <p className="text-xs text-slate-500">Field agent onboarding queue</p>
                </div>
                <Badge tone={(queues?.pendingAggregatorKyc ?? 0) > 0 ? 'gold' : 'green'}>
                  {queues?.pendingAggregatorKyc ?? 0}
                </Badge>
              </Link>

              <Link
                to="/admin/verifications?tab=kyc&queue=buyers"
                className="flex items-center justify-between py-3 transition-colors hover:bg-slate-50 rounded-lg px-2 -mx-2"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800">Corporate Buyer KYC</p>
                  <p className="text-xs text-slate-500">Offtaker compliance queue</p>
                </div>
                <Badge tone={(queues?.pendingBuyerKyc ?? 0) > 0 ? 'gold' : 'green'}>
                  {queues?.pendingBuyerKyc ?? 0}
                </Badge>
              </Link>

              <Link
                to="/admin/verifications?tab=kyc&queue=dealers"
                className="flex items-center justify-between py-3 transition-colors hover:bg-slate-50 rounded-lg px-2 -mx-2"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800">Agro-Input Dealer KYC</p>
                  <p className="text-xs text-slate-500">Voucher redemption partner queue</p>
                </div>
                <Badge tone={(queues?.pendingDealerKyc ?? 0) > 0 ? 'gold' : 'green'}>
                  {queues?.pendingDealerKyc ?? 0}
                </Badge>
              </Link>

              <Link
                to="/admin/disputes"
                className="flex items-center justify-between py-3 transition-colors hover:bg-slate-50 rounded-lg px-2 -mx-2"
              >
                <div className="flex items-center gap-2">
                  <Scale className="h-4 w-4 text-slate-400" />
                  <div>
                    <p className="text-sm font-medium text-slate-800">Open Disputes</p>
                    <p className="text-xs text-slate-500">Quality &amp; weight claims</p>
                  </div>
                </div>
                <Badge tone={(queues?.openDisputes ?? 0) > 0 ? 'red' : 'green'}>
                  {queues?.openDisputes ?? 0}
                </Badge>
              </Link>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <Link
              to="/admin/users"
              className="inline-flex flex-1 items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Manage Users
            </Link>
            <Link
              to="/admin/farmers"
              className="inline-flex flex-1 items-center justify-center rounded-xl bg-[#164225] px-3 py-2 text-xs font-semibold text-white hover:bg-brand-deep"
            >
              Farmer Registry
            </Link>
          </div>
        </Card>
      </div>

      {/* Bottom Card: Recent Audit Trail */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#164225]" />
            <h2 className="font-heading text-base font-semibold text-slate-900">
              Recent Governance & Audit Trail
            </h2>
          </div>
          <Badge tone="neutral">Latest {auditLogs.length} events</Badge>
        </div>

        {auditLogs.length === 0 ? (
          <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-brand-leaf" />
            No administrative audit events logged yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="px-6 py-3">Action</th>
                  <th className="px-6 py-3">Target</th>
                  <th className="px-6 py-3">Summary</th>
                  <th className="px-6 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-medium text-slate-900">
                      {formatAuditAction(log.action)}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge tone="neutral">{log.targetType}</Badge>
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">{summarizeAuditDetails(log)}</td>
                    <td className="px-6 py-3.5 text-xs text-slate-500">
                      {formatDateTime(log.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
