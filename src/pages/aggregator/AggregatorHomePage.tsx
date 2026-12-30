import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Handshake,
  Lock,
  PlusCircle,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Sprout,
  Truck,
  UserPlus,
} from 'lucide-react';
import { QrTicketModal } from '@/components/aggregator/QrTicketModal';
import { Badge, PublicIdBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/context/AuthContext';
import { getStoredFarmers, mergeFarmersWithLogs } from '@/lib/aggregatorFarmersStore';
import { ApiClientError, api } from '@/lib/api';
import { formatDateTime, formatNgn, formatWeightKg } from '@/lib/format';
import type {
  AggregatorDashboardData,
  AggregatorFarmersResponse,
  AggregatorLog,
  AggregatorLogsResponse,
  AggregatorMatchItem,
  AggregatorMatchesResponse,
} from '@/types/api';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function AggregatorHomePage() {
  const { user } = useAuth();

  const [dashboard, setDashboard] = useState<AggregatorDashboardData | null>(null);
  const [matches, setMatches] = useState<AggregatorMatchItem[]>([]);
  const [enrolledCount, setEnrolledCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ticketLog, setTicketLog] = useState<AggregatorLog | null>(null);

  const loadData = useCallback(
    async (refresh = false) => {
      if (refresh) setIsRefreshing(true);
      else setIsLoading(true);
      setErrorMsg(null);

      try {
        const [dashRes, matchesRes, logsRes, farmersRes] = await Promise.allSettled([
          api.get<AggregatorDashboardData>('/aggregator/dashboard'),
          api.get<AggregatorMatchesResponse>('/aggregator/matches?limit=5'),
          api.get<AggregatorLogsResponse>('/aggregator/logs?limit=25'),
          api.get<AggregatorFarmersResponse>('/aggregator/farmers'),
        ]);

        let defaultZone = 'Nigeria';
        if (dashRes.status === 'fulfilled') {
          setDashboard(dashRes.value.data);
          defaultZone = dashRes.value.data.profile.zone || 'Nigeria';
        } else {
          const reason = dashRes.reason;
          setErrorMsg(
            reason instanceof ApiClientError
              ? reason.message
              : 'Unable to load aggregator dashboard.',
          );
        }

        if (matchesRes.status === 'fulfilled') {
          setMatches(matchesRes.value.data.matches ?? []);
        }

        const storedFarmers = getStoredFarmers(user?.id);
        const backendFarmers =
          farmersRes.status === 'fulfilled'
            ? (farmersRes.value.data.farmers ?? []).map((bf) => ({
                farmerId: bf.farmerId,
                publicId: bf.publicId,
                firstName: bf.firstName,
                lastName: bf.lastName,
                phone: bf.phone,
                farmName: bf.farmName,
                farmLocation: bf.farmLocation,
                zone: bf.zone,
                primaryCrops: bf.primaryCrops ?? [],
                preferredLanguage: bf.preferredLanguage || 'en',
                status: 'verified' as const,
                createdAt: bf.createdAt,
              }))
            : [];
        const fetchedLogs = logsRes.status === 'fulfilled' ? (logsRes.value.data.logs ?? []) : [];
        const merged = mergeFarmersWithLogs(
          [...backendFarmers, ...storedFarmers],
          fetchedLogs,
          defaultZone,
        );
        setEnrolledCount(merged.length);
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [user?.id],
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" label="Loading Field Aggregator Home..." />
      </div>
    );
  }

  const profile = dashboard?.profile;
  const stats = dashboard?.stats;
  const recentLogs = dashboard?.recentLogs ?? [];
  const activeMatches = matches.filter(
    (m) => m.status.toLowerCase() === 'pending' || m.status.toLowerCase() === 'accepted',
  );
  const kycStatus = (profile?.kycStatus ?? 'pending').toLowerCase();
  const isKycApproved = kycStatus === 'approved';

  return (
    <div className="space-y-5">
      {/* Deep Green Top Hero Banner matching Home.png */}
      <section className="rounded-3xl bg-gradient-to-br from-brand-deep via-[#164225] to-brand-primary p-5 text-white shadow-lg sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <PublicIdBadge publicId={profile?.publicId || user?.publicId} />
              <span className="text-[11px] font-semibold tracking-wider text-emerald-200 uppercase">
                {(profile?.zone || 'Nigeria').toUpperCase()}
              </span>
            </div>
            <h1 className="mt-2 font-heading text-2xl font-bold sm:text-3xl">
              {getGreeting()}, {profile?.firstName || user?.firstName || 'Aggregator'}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => void loadData(true)}
            aria-label="Refresh dashboard"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs transition-colors hover:bg-white/25 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            Sync
          </button>
        </div>

        {/* Tier & Status Card */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-xs">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-brand-leaf bg-brand-deep text-xs font-bold text-white">
              {profile?.commissionRatePercent ?? 3.5}%
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-emerald-200 uppercase">
                Commission Tier &amp; Standing
              </p>
              <span className="mt-0.5 inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-brand-gold">
                {isKycApproved ? 'VERIFIED AGGREGATOR' : `KYC: ${kycStatus.toUpperCase()}`}
              </span>
            </div>
          </div>

          <Link
            to="/aggregator/profile"
            className="text-xs font-semibold text-emerald-100 underline-offset-2 hover:underline"
          >
            View Profile →
          </Link>
        </div>
      </section>

      {/* KYC Warning Banner when not approved */}
      {!isKycApproved && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-xs font-bold uppercase">
                KYC Verification {kycStatus === 'rejected' ? 'Action Required' : 'Pending'}
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Complete your Government ID &amp; guarantor submission so administrators can approve
                your account for field intake logging and farmer onboarding.
              </p>
            </div>
          </div>
          <Link to="/aggregator/profile">
            <Button variant="gold" size="sm">
              Complete KYC
            </Button>
          </Link>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* KPI Cards matching Home.png */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Link to="/aggregator/farmers" className="block">
          <Card className="h-full p-4 transition-shadow hover:shadow-md">
            <span className="inline-flex rounded-xl bg-brand-light p-2 text-brand-primary">
              <Sprout className="h-4 w-4" />
            </span>
            <p className="mt-3 font-heading text-2xl font-bold text-slate-900">{enrolledCount}</p>
            <p className="mt-0.5 text-xs text-slate-500">Enrolled Farmers</p>
          </Card>
        </Link>

        <Link to="/aggregator/verifications" className="block">
          <Card className="h-full p-4 transition-shadow hover:shadow-md">
            <span className="inline-flex rounded-xl bg-emerald-50 p-2 text-emerald-700">
              <ClipboardCheck className="h-4 w-4" />
            </span>
            <p className="mt-3 font-heading text-2xl font-bold text-slate-900">
              {stats?.totalLogs ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Logged ({formatWeightKg(stats?.totalWeightKg)})
            </p>
          </Card>
        </Link>

        <Link to="/aggregator/verifications?status=pending" className="block">
          <Card className="h-full p-4 transition-shadow hover:shadow-md">
            <span className="inline-flex rounded-xl bg-amber-50 p-2 text-amber-700">
              <Clock className="h-4 w-4" />
            </span>
            <p className="mt-3 font-heading text-2xl font-bold text-slate-900">
              {stats?.pendingLogs ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Pending Review</p>
          </Card>
        </Link>

        <Link to="/aggregator/verifications?view=verified" className="block">
          <Card className="h-full p-4 transition-shadow hover:shadow-md">
            <span className="inline-flex rounded-xl bg-brand-light p-2 text-brand-leaf">
              <CheckCircle2 className="h-4 w-4" />
            </span>
            <p className="mt-3 font-heading text-2xl font-bold text-slate-900">
              {stats?.verifiedLogs ?? 0}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">Verified Batches</p>
          </Card>
        </Link>

        <Link to="/aggregator/earnings" className="col-span-2 block sm:col-span-1">
          <div className="flex h-full flex-col justify-between rounded-2xl bg-[#164225] p-4 text-white shadow-sm transition-opacity hover:opacity-95">
            <div className="flex items-center justify-between">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-xs font-bold">
                ₦
              </span>
              <span className="rounded-full bg-brand-leaf/25 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                EARNED
              </span>
            </div>
            <div className="mt-3">
              <p className="font-heading text-xl font-bold">{formatNgn(stats?.totalEarnings)}</p>
              <p className="text-[11px] text-emerald-200">
                Pending: {formatNgn(stats?.pendingCommission)}
              </p>
            </div>
          </div>
        </Link>
      </div>

      {/* Aggregator Actions (2x2 Grid matching Home.png) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold text-slate-900">Aggregator Actions</h2>
          {!isKycApproved && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
              <Lock className="h-3 w-3" />
              Locked until KYC approval
            </span>
          )}
        </div>

        {isKycApproved ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Link to="/aggregator/farmers?add=1">
              <Card className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center transition-colors hover:border-brand-primary/40 hover:bg-brand-light">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-primary text-white">
                  <UserPlus className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">Register Farmer</p>
                  <p className="text-[11px] text-slate-500">Onboard grower</p>
                </div>
              </Card>
            </Link>

            <Link to="/aggregator/verifications/new">
              <Card className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center transition-colors hover:border-brand-primary/40 hover:bg-brand-light">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                  <PlusCircle className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">Log Harvest / Waste</p>
                  <p className="text-[11px] text-slate-500">4-step verification</p>
                </div>
              </Card>
            </Link>

            <Link to="/aggregator/matches">
              <Card className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center transition-colors hover:border-brand-primary/40 hover:bg-brand-light">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100 text-brand-primary">
                  <Truck className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">Buyer Pickups</p>
                  <p className="text-[11px] text-slate-500">{activeMatches.length} active matches</p>
                </div>
              </Card>
            </Link>

            <Link to="/aggregator/verifications?view=verified">
              <Card className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center transition-colors hover:border-brand-primary/40 hover:bg-brand-light">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-light text-brand-primary">
                  <QrCode className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">QR Tickets</p>
                  <p className="text-[11px] text-slate-500">Share at handover</p>
                </div>
              </Card>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { title: 'Register Farmer', sub: 'Requires KYC approval', icon: UserPlus },
              { title: 'Log Harvest / Waste', sub: 'Requires KYC approval', icon: PlusCircle },
              { title: 'Buyer Pickups', sub: 'Requires KYC approval', icon: Truck },
              { title: 'QR Tickets', sub: 'Requires KYC approval', icon: QrCode },
            ].map((action) => {
              const Icon = action.icon;
              return (
                <div
                  key={action.title}
                  aria-disabled="true"
                  className="cursor-not-allowed select-none opacity-60"
                >
                  <Card className="flex h-full flex-col items-center justify-center gap-2 border-dashed border-slate-200 bg-slate-50 p-4 text-center">
                    <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-slate-200 text-slate-500">
                      <Icon className="h-4 w-4" />
                      <Lock className="absolute -right-1 -bottom-1 h-3.5 w-3.5 rounded-full bg-white p-0.5 text-amber-700" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-slate-700">{action.title}</p>
                      <p className="text-[11px] text-slate-500">{action.sub}</p>
                    </div>
                  </Card>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Fulfillment & Buyer Matches */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-base font-bold text-slate-900">
              Active Buyer Matches
            </h2>
            <p className="text-xs text-slate-500">
              Matched batches awaiting buyer confirmation or pickup
            </p>
          </div>
          <Link
            to="/aggregator/matches"
            className="text-xs font-semibold text-brand-primary hover:underline"
          >
            View All ({matches.length})
          </Link>
        </div>

        {activeMatches.length === 0 ? (
          <Card className="flex items-center justify-between gap-3 p-4 text-xs text-slate-500">
            <div className="flex items-center gap-2.5">
              <Handshake className="h-4 w-4 text-slate-400" />
              <span>No active buyer matches queued right now.</span>
            </div>
            <Link to="/aggregator/verifications/new" className="font-semibold text-brand-primary">
              Log New Batch →
            </Link>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {activeMatches.slice(0, 4).map((m) => (
              <Card key={m.id} className="flex flex-col justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={m.pipeline === 'waste' ? 'gold' : 'green'}>
                      {m.pipeline.toUpperCase()}
                    </Badge>
                    <Badge tone={m.status === 'accepted' ? 'green' : 'gold'}>
                      {m.status === 'accepted' ? 'PICKUP SCHEDULED' : 'AWAITING BUYER'}
                    </Badge>
                  </div>
                  <p className="mt-2 font-heading text-base font-bold text-slate-900">
                    {m.category} ({formatWeightKg(m.quantityKg)})
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Buyer: <strong>{m.buyer?.organizationName || 'Corporate Buyer'}</strong> •{' '}
                    {m.zone}
                  </p>
                </div>
                <Link
                  to="/aggregator/matches"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand-primary px-3 py-2 text-xs font-semibold text-white hover:bg-brand-deep"
                >
                  Open Match &amp; Handover QR <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Recent Intake Logs */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-base font-bold text-slate-900">
              Recent Intake Submissions
            </h2>
            <p className="text-xs text-slate-500">Latest produce &amp; agro-waste logs submitted</p>
          </div>
          <Link
            to="/aggregator/verifications"
            className="text-xs font-semibold text-brand-primary hover:underline"
          >
            See History →
          </Link>
        </div>

        {recentLogs.length === 0 ? (
          <Card className="p-6 text-center text-xs text-slate-500">
            You haven&apos;t submitted any intake logs yet. Start by logging a farmer harvest or
            agro-waste batch.
          </Card>
        ) : (
          <div className="space-y-2.5">
            {recentLogs.map((log) => (
              <Card
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-heading text-sm font-bold text-slate-900">
                      {log.category} • {formatWeightKg(log.weightKg)}
                    </span>
                    <Badge
                      tone={
                        log.status === 'verified'
                          ? 'green'
                          : log.status === 'rejected'
                            ? 'red'
                            : 'gold'
                      }
                    >
                      {log.status.toUpperCase()}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Farmer: {log.farmerPhone} • {formatDateTime(log.createdAt)}
                  </p>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setTicketLog(log)}
                  leftIcon={<QrCode className="h-3.5 w-3.5" />}
                >
                  QR Ticket
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>

      {(stats?.openDisputes ?? 0) > 0 && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            You have <strong>{stats?.openDisputes}</strong> open dispute(s) under admin mediation.
          </span>
        </div>
      )}

      <QrTicketModal isOpen={Boolean(ticketLog)} onClose={() => setTicketLog(null)} log={ticketLog} />
    </div>
  );
}
