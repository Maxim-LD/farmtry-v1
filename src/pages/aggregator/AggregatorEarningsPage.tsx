import { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Landmark, RefreshCw, TrendingUp, Wallet } from 'lucide-react';
import { AggregatorKycLock, useAggregatorKyc } from '@/components/aggregator/AggregatorKycLock';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { ApiClientError, api } from '@/lib/api';
import { formatDateTime, formatNgn, formatWeightKg } from '@/lib/format';
import type { AggregatorEarningsData } from '@/types/api';

export function AggregatorEarningsPage() {
  const { kycStatus, isKycApproved, isCheckingKyc } = useAggregatorKyc();
  const [earnings, setEarnings] = useState<AggregatorEarningsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchEarnings = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get<AggregatorEarningsData>('/aggregator/earnings');
      setEarnings(res.data);
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Unable to load earnings data.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEarnings();
  }, [fetchEarnings]);

  if (!isCheckingKyc && !isKycApproved) {
    return <AggregatorKycLock kycStatus={kycStatus} actionLabel="commission earnings" />;
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" label="Loading commission earnings..." />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl font-bold text-brand-primary">Earnings</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage your aggregation commissions and verified batch payouts.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void fetchEarnings()}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh
        </Button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Signature Green Balance Card matching Earnings.png */}
      <section className="rounded-3xl bg-gradient-to-br from-brand-deep via-brand-primary to-[#3B7A2C] p-6 text-white shadow-lg">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-widest text-emerald-200 uppercase">
              Total Earned Commission
            </p>
            <p className="mt-2 font-heading text-3xl font-bold sm:text-4xl">
              {formatNgn(earnings?.totalEarnings)}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-white/10">
            <Wallet className="h-5 w-5 text-brand-gold" />
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium">
            <TrendingUp className="h-3.5 w-3.5 text-brand-leaf" />
            {earnings?.commissionRatePercent ?? 3.5}% Commission Tier
          </span>
        </div>

        {/* Non-clickable preview button per user rule #1 (no POST /aggregator/withdraw endpoint yet) */}
        <div className="mt-5">
          <Button
            variant="gold"
            fullWidth
            disabled
            title="Bank withdrawal payouts are managed during scheduled settlement cycles"
            leftIcon={<Landmark className="h-4 w-4" />}
            className="h-12 rounded-2xl bg-brand-gold font-bold text-brand-deep disabled:opacity-90"
          >
            Withdraw to Bank
          </Button>
        </div>
      </section>

      {/* Secondary KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="p-5">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Verified Transactions
          </p>
          <p className="mt-2 font-heading text-2xl font-bold text-slate-900">
            {earnings?.completedTransactions ?? 0}
          </p>
          <p className="mt-1 flex items-center gap-1 text-xs text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Cleared intake batches
          </p>
        </Card>

        <Card className="border-l-4 border-l-brand-gold p-5">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Pending Commission
          </p>
          <p className="mt-2 font-heading text-2xl font-bold text-slate-900">
            {formatNgn(earnings?.pendingCommission)}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
            <Clock className="h-3 w-3" />
            Pending release — credited to earnings when buyers confirm delivery
          </p>
        </Card>
      </div>

      {/* Monthly Breakdown */}
      <Card className="p-5">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-brand-primary" />
          <h2 className="font-heading text-base font-bold text-slate-900">Monthly Breakdown</h2>
        </div>

        {!earnings?.monthlyBreakdown || earnings.monthlyBreakdown.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            No verified commission payouts recorded by month yet.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {earnings.monthlyBreakdown.map((m) => (
              <div key={m.month} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{m.month}</p>
                  <p className="text-xs text-slate-500">
                    {m.logsCount} verified log(s) • {formatWeightKg(m.totalWeight)}
                  </p>
                </div>
                <p className="font-heading font-bold text-brand-primary">{formatNgn(m.earnings)}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Recent Verified Payouts */}
      <Card className="p-5">
        <h2 className="font-heading text-base font-bold text-slate-900">Recent Payouts</h2>

        {!earnings?.recentPayouts || earnings.recentPayouts.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">
            Once an admin verifies your intake logs, your earned commission payouts appear here.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {earnings.recentPayouts.map((p) => (
              <div
                key={p.logId}
                className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{p.category}</span>
                    <Badge tone={p.pipeline === 'waste' ? 'gold' : 'green'}>
                      {formatWeightKg(p.weightKg)}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">{formatDateTime(p.verifiedAt)}</p>
                </div>
                <p className="font-heading font-bold text-brand-primary">
                  +{formatNgn(p.commissionEarned)}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
