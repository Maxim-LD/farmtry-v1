import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Download,
  Leaf,
  Recycle,
  RefreshCw,
  Users,
  Wallet,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { ApiClientError, api } from '@/lib/api';
import { exportRowsToExcel, formatDateTime, formatNgn, formatWeightKg } from '@/lib/format';
import type {
  AdminAnalyticsData,
  AdminDashboardData,
  AuditLogItem,
  AuditLogsResponse,
} from '@/types/api';

type ReportsTab = 'overview' | 'supply' | 'users' | 'audit';

function formatAuditAction(action: string): string {
  return action
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function AdminReportsPage() {
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<ReportsTab>('overview');
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Audit log pagination & filter
  const [auditTargetType, setAuditTargetType] = useState('');
  const [auditPage, setAuditPage] = useState(1);
  const auditLimit = 15;
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [analyticsRes, dashRes] = await Promise.allSettled([
        api.get<AdminAnalyticsData>('/admin/analytics'),
        api.get<AdminDashboardData>('/admin/dashboard'),
      ]);
      if (analyticsRes.status === 'fulfilled') setAnalytics(analyticsRes.value.data);
      else setErrorMsg('Unable to load analytics metrics.');
      if (dashRes.status === 'fulfilled') setDashboard(dashRes.value.data);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadAuditLogs = useCallback(async () => {
    setLoadingAudit(true);
    try {
      const params = new URLSearchParams({
        page: String(auditPage),
        limit: String(auditLimit),
      });
      if (auditTargetType) params.set('targetType', auditTargetType);

      const res = await api.get<AuditLogsResponse>(`/admin/audit-logs?${params.toString()}`);
      setAuditLogs(res.data.logs ?? []);
      setAuditTotal(res.data.total ?? 0);
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to load audit logs.',
        'error',
      );
    } finally {
      setLoadingAudit(false);
    }
  }, [auditPage, auditTargetType, showToast]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    void loadAuditLogs();
  }, [loadAuditLogs]);

  const handleExportCsv = () => {
    if (activeTab === 'audit') {
      if (auditLogs.length === 0) {
        showToast('No audit events on this page to export.', 'info');
        return;
      }
      exportRowsToExcel(
        `farmtry-audit-logs-page-${auditPage}.xlsx`,
        ['Action', 'Target Type', 'Details JSON', 'Timestamp'],
        auditLogs.map((l) => [
          l.action,
          l.targetType,
          l.details ? JSON.stringify(l.details) : '',
          formatDateTime(l.createdAt),
        ]),
        'Audit Logs',
      );
      showToast('Audit log Excel exported.', 'success');
      return;
    }

    if (!analytics) {
      showToast('Analytics data is not loaded yet.', 'info');
      return;
    }

    const rows: Array<Array<string | number>> = [
      ['Supply', 'Verified Fresh Produce (kg)', analytics.supply.verifiedProduceKg],
      ['Supply', 'Recovered Agro-Waste (kg)', analytics.supply.recoveredWasteKg],
      ['Supply', 'Produce Listings', analytics.supply.produceListings],
      ['Supply', 'Waste Listings', analytics.supply.wasteListings],
      ['Financials', 'Total Order Revenue (NGN)', analytics.financials.totalOrderRevenue],
      ['Financials', 'Platform Service Revenue 5% (NGN)', analytics.financials.platformRevenue ?? 0],
      ['Financials', 'Pending Aggregator Commissions (NGN)', analytics.financials.pendingAggregatorCommissions ?? 0],
      ['Financials', 'Paid Orders Count', analytics.financials.paidOrdersCount],
      ['Financials', 'Voucher Redemption Total (NGN)', analytics.financials.voucherRedemptionTotal],
      ['Financials', 'Avg Farmer Wallet Balance (NGN)', analytics.financials.avgFarmerEarnings],
      ['Financials', 'Avg Aggregator Commission (NGN)', analytics.financials.avgAggregatorEarnings],
      ['Users', 'Farmers', analytics.users.totalFarmers],
      ['Users', 'Aggregators', analytics.users.totalAggregators],
      ['Users', 'Corporate Buyers', analytics.users.totalBuyers],
      ['Users', 'Retail Consumers', analytics.users.totalConsumers],
      ['Users', 'Agro-Input Dealers', analytics.users.totalDealers],
      ['Users', 'Daily Active Users (DAU)', analytics.users.dau],
      ['Users', 'Monthly Active Users (MAU)', analytics.users.mau],
      ...analytics.geographicBreakdown.map((z) => [
        `Zone: ${z.zone}`,
        `Total Kg (${z.logsCount} logs)`,
        z.totalKg,
      ]),
    ];

    exportRowsToExcel(
      'farmtry-platform-report.xlsx',
      ['Section', 'Metric', 'Value'],
      rows,
      'Platform Report',
    );
    showToast('Platform analytics Excel exported.', 'success');
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" label="Loading platform reports..." />
      </div>
    );
  }

  const verifiedProduceKg = analytics?.supply.verifiedProduceKg ?? 0;
  const recoveredWasteKg = analytics?.supply.recoveredWasteKg ?? 0;
  const totalVolumeKg = Math.max(1, verifiedProduceKg + recoveredWasteKg);
  const produceSharePct = Math.round((verifiedProduceKg / totalVolumeKg) * 100);
  const wasteSharePct = Math.round((recoveredWasteKg / totalVolumeKg) * 100);

  const zones = analytics?.geographicBreakdown ?? [];
  const maxZoneKg = Math.max(1, ...zones.map((z) => z.totalKg || 0));

  const roleRows = [
    { label: 'Registered Farmers', count: analytics?.users.totalFarmers ?? 0, color: 'bg-[#164225]' },
    {
      label: 'Field Aggregators',
      count: analytics?.users.totalAggregators ?? 0,
      color: 'bg-brand-leaf',
    },
    { label: 'Corporate Buyers', count: analytics?.users.totalBuyers ?? 0, color: 'bg-brand-gold' },
    { label: 'Retail Consumers', count: analytics?.users.totalConsumers ?? 0, color: 'bg-sky-600' },
    { label: 'Agro-Input Dealers', count: analytics?.users.totalDealers ?? 0, color: 'bg-slate-600' },
  ];
  const totalRoleUsers = Math.max(
    1,
    roleRows.reduce((sum, r) => sum + r.count, 0),
  );
  const auditTotalPages = Math.max(1, Math.ceil(auditTotal / auditLimit));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900 sm:text-3xl">Reports</h1>
          <p className="mt-1 text-sm text-slate-500">
            View and export real-time platform supply, financial, user, and audit reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadAnalytics()}
            leftIcon={<RefreshCw className="h-4 w-4" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={handleExportCsv}
            leftIcon={<Download className="h-4 w-4" />}
          >
            Export CSV
          </Button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'supply', label: 'Produce & Waste' },
            { id: 'users', label: 'Users & Roles' },
            { id: 'audit', label: 'Audit Ledger' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#164225] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* 4 Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Volume (Produce)</p>
              <p className="mt-2 font-heading text-2xl font-bold text-slate-900">
                {formatWeightKg(verifiedProduceKg)}
              </p>
            </div>
            <span className="rounded-xl bg-brand-light p-2.5 text-[#164225]">
              <Leaf className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">
            {analytics?.supply.produceListings ?? 0} produce marketplace listings
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Volume (Waste)</p>
              <p className="mt-2 font-heading text-2xl font-bold text-slate-900">
                {formatWeightKg(recoveredWasteKg)}
              </p>
            </div>
            <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
              <Recycle className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">
            {analytics?.supply.wasteListings ?? 0} agro-waste listings
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Platform Fee Revenue (5%)</p>
              <p className="mt-2 font-heading text-2xl font-bold text-[#164225]">
                {formatNgn(analytics?.financials.platformRevenue)}
              </p>
            </div>
            <span className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
              <Wallet className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">
            Gross Volume: {formatNgn(analytics?.financials.totalOrderRevenue)} ({analytics?.financials.paidOrdersCount ?? 0} orders)
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Active Users (MAU)</p>
              <p className="mt-2 font-heading text-2xl font-bold text-slate-900">
                {analytics?.users.mau ?? 0}
              </p>
            </div>
            <span className="rounded-xl bg-sky-50 p-2.5 text-sky-700">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-slate-500">
            DAU (24h): {analytics?.users.dau ?? 0} • Total: {totalRoleUsers}
          </p>
        </Card>
      </div>

      {/* Overview & Supply Tab Content */}
      {(activeTab === 'overview' || activeTab === 'supply') && (
        <>
          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="p-6 lg:col-span-8">
              <h2 className="font-heading text-lg font-semibold text-slate-900">
                Regional Zone Volume Breakdown
              </h2>
              <p className="text-xs text-slate-500">
                Verified &amp; logged intake weight aggregated across operational zones
              </p>

              {zones.length === 0 ? (
                <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  No zone intake data recorded yet.
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5 items-end">
                  {zones.slice(0, 10).map((z) => {
                    const heightPct = Math.max(
                      12,
                      Math.round(((z.totalKg || 0) / maxZoneKg) * 100),
                    );
                    return (
                      <div key={z.zone} className="flex flex-col items-center gap-2">
                        <span className="text-[11px] font-semibold text-slate-700">
                          {formatWeightKg(z.totalKg)}
                        </span>
                        <div className="flex h-40 w-full max-w-[46px] items-end rounded-xl bg-slate-100 p-1">
                          <div
                            className="w-full rounded-lg bg-[#164225]"
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <div className="text-center">
                          <p className="line-clamp-1 text-xs font-semibold text-slate-800">
                            {z.zone}
                          </p>
                          <p className="text-[10px] text-slate-400">{z.logsCount} logs</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card className="flex flex-col justify-between p-6 lg:col-span-4">
              <div>
                <h2 className="font-heading text-lg font-semibold text-slate-900">
                  Pipeline Volume Share
                </h2>
                <p className="text-xs text-slate-500">
                  Verified tonnage split between Fresh Produce &amp; Agro-Waste
                </p>

                <div className="mt-5 space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-700">Fresh Produce</span>
                      <span className="text-[#164225]">{produceSharePct}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#164225]"
                        style={{ width: `${verifiedProduceKg > 0 ? Math.max(4, produceSharePct) : 0}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {formatWeightKg(verifiedProduceKg)}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-700">Agro-Waste Byproducts</span>
                      <span className="text-amber-700">{wasteSharePct}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-brand-gold"
                        style={{ width: `${recoveredWasteKg > 0 ? Math.max(4, wasteSharePct) : 0}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {formatWeightKg(recoveredWasteKg)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 rounded-xl border border-brand-leaf/30 bg-brand-light p-4">
                <p className="text-xs font-semibold text-[#164225]">Marketplace Stock Summary</p>
                <p className="mt-1 text-xs text-slate-600">
                  {dashboard?.listings.active ?? 0} active listings •{' '}
                  {dashboard?.listings.outOfStock ?? 0} out of stock
                </p>
              </div>
            </Card>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5">
              <p className="text-xs font-medium text-slate-500">Completed Voucher Volume</p>
              <p className="mt-1.5 font-heading text-2xl font-bold text-slate-900">
                {formatNgn(analytics?.financials.voucherRedemptionTotal)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Agri-Wallet agro-input redemptions</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-medium text-slate-500">Avg. Farmer Wallet Balance</p>
              <p className="mt-1.5 font-heading text-2xl font-bold text-slate-900">
                {formatNgn(analytics?.financials.avgFarmerEarnings)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Combined Cash + Agri wallet mean</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs font-medium text-slate-500">Avg. Aggregator Commission</p>
              <p className="mt-1.5 font-heading text-2xl font-bold text-slate-900">
                {formatNgn(analytics?.financials.avgAggregatorEarnings)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Earned across field agent network</p>
            </Card>
          </div>
        </>
      )}

      {/* Users & Roles Breakdown */}
      {activeTab === 'users' && (
        <Card className="p-6">
          <h2 className="font-heading text-lg font-semibold text-slate-900">
            Ecosystem Role Distribution
          </h2>
          <p className="text-xs text-slate-500">
            Total registered accounts segmented by FarmTry ecosystem role
          </p>

          <div className="mt-5 space-y-4">
            {roleRows.map((row) => {
              const pct = Math.round((row.count / totalRoleUsers) * 100);
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-800">{row.label}</span>
                    <span className="text-xs text-slate-500">
                      <strong className="text-slate-900">{row.count}</strong> ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${row.color}`}
                      style={{ width: `${row.count > 0 ? Math.max(3, pct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Audit Ledger Tab */}
      {activeTab === 'audit' && (
        <Card className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#164225]" />
              <h2 className="font-heading text-base font-semibold text-slate-900">
                Governance &amp; Admin Audit Ledger
              </h2>
            </div>

            <select
              aria-label="Filter audit logs by target type"
              value={auditTargetType}
              onChange={(e) => {
                setAuditTargetType(e.target.value);
                setAuditPage(1);
              }}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-[#164225] focus:outline-none"
            >
              <option value="">All Target Types</option>
              <option value="INTAKE_LOG">Intake Logs</option>
              <option value="AGGREGATOR">Aggregators</option>
              <option value="BUYER">Corporate Buyers</option>
              <option value="DEALER">Dealers</option>
              <option value="USER">Users</option>
              <option value="DISPUTE">Disputes</option>
            </select>
          </div>

          {loadingAudit ? (
            <div className="flex min-h-[200px] items-center justify-center">
              <Spinner size="md" label="Loading audit ledger..." />
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              No audit log entries match the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="bg-slate-50 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Action</th>
                    <th className="px-5 py-3">Target Type</th>
                    <th className="px-5 py-3">Details</th>
                    <th className="px-5 py-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-medium text-slate-900">
                        {formatAuditAction(log.action)}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone="neutral">{log.targetType}</Badge>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {log.details && Object.keys(log.details).length > 0
                          ? Object.entries(log.details)
                              .map(([k, v]) => `${k}: ${String(v)}`)
                              .join(' • ')
                          : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(log.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>
              Page <strong>{auditPage}</strong> of <strong>{auditTotalPages}</strong> ({auditTotal}{' '}
              events)
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={auditPage <= 1}
                onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
              >
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={auditPage >= auditTotalPages}
                onClick={() => setAuditPage((p) => Math.min(auditTotalPages, p + 1))}
                rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
