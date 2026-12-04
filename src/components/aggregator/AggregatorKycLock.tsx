import { Link, useOutletContext } from 'react-router-dom';
import { ArrowRight, Lock, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export interface AggregatorOutletContext {
  kycStatus: string;
  isKycApproved: boolean;
  isCheckingKyc: boolean;
  refreshKycStatus: () => void;
}

export function useAggregatorKyc(): AggregatorOutletContext {
  const ctx = useOutletContext<AggregatorOutletContext | null>();
  return (
    ctx ?? {
      kycStatus: 'pending',
      isKycApproved: false,
      isCheckingKyc: false,
      refreshKycStatus: () => {},
    }
  );
}

interface AggregatorKycLockProps {
  kycStatus?: string;
  actionLabel?: string;
}

export function AggregatorKycLock({
  kycStatus = 'pending',
  actionLabel = 'field operations',
}: AggregatorKycLockProps) {
  const normalized = kycStatus.toLowerCase();
  const isRejected = normalized === 'rejected';

  return (
    <Card className="mx-auto max-w-xl border-amber-200 bg-white p-6 text-center shadow-sm sm:p-8">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
        {isRejected ? <ShieldAlert className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
      </div>

      <span className="mt-4 inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold tracking-wider text-amber-800 uppercase">
        KYC Status: {normalized}
      </span>

      <h1 className="mt-3 font-heading text-xl font-bold text-slate-900">
        Account Verification Required
      </h1>
      <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
        {isRejected
          ? `Your KYC submission needs attention before you can access ${actionLabel}. Please review the feedback and resubmit your documents.`
          : `Unverified aggregator accounts cannot initiate ${actionLabel} yet. Complete your KYC submission and wait for administrator approval to unlock all field tools.`}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link to="/aggregator/profile">
          <Button variant="gold" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
            {isRejected ? 'Update & Resubmit KYC' : 'Go to Profile & KYC'}
          </Button>
        </Link>
        <Link to="/aggregator">
          <Button variant="outline" size="sm">
            Back to Home
          </Button>
        </Link>
      </div>
    </Card>
  );
}
