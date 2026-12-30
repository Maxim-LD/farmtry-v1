import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { BarChart2, Plus, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { ApiClientError, api } from '@/lib/api';
import { formatDate, formatNgn, formatShortRef } from '@/lib/format';
import type {
  Listing,
  ListingsResponse,
  PromotionCampaignItem,
  PromotionType,
  PromotionsResponse,
} from '@/types/api';

const TYPE_OPTIONS: Array<{ value: PromotionType; label: string; hint: string }> = [
  {
    value: 'sponsored_listing',
    label: 'Sponsored Listing',
    hint: 'Boost placement at the top of marketplace search results.',
  },
  {
    value: 'featured_product',
    label: 'Featured Product',
    hint: 'Highlight in the Featured marketplace filter & badge showcase.',
  },
  {
    value: 'promotional_campaign',
    label: 'Promotional Campaign',
    hint: 'Priority sponsored + featured placement during peak harvest.',
  },
];

function getCampaignTone(status: string): 'green' | 'gold' | 'red' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'active') return 'green';
  if (s === 'pending') return 'gold';
  if (s === 'rejected') return 'red';
  return 'neutral';
}

export function AggregatorPromotionsPage() {
  const { showToast } = useToast();

  const [campaigns, setCampaigns] = useState<PromotionCampaignItem[]>([]);
  const [verifiedListings, setVerifiedListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create modal
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedListingId, setSelectedListingId] = useState('');
  const [manualListingId, setManualListingId] = useState('');
  const [promoType, setPromoType] = useState<PromotionType>('sponsored_listing');
  const [durationDays, setDurationDays] = useState('7');
  const [amountPaid, setAmountPaid] = useState('5000');
  const [priority, setPriority] = useState('1');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [promoRes, listingsRes] = await Promise.all([
        api.get<PromotionsResponse>('/aggregator/promotions'),
        api.get<ListingsResponse>('/marketplace/listings', { query: { limit: 50 } }),
      ]);
      setCampaigns(promoRes.data?.campaigns ?? []);

      const eligible = (listingsRes.data?.listings ?? []).filter(
        (l) => Boolean(l.sourceLogId) || (l.certificates ?? []).includes('FIELD-VERIFIED'),
      );
      setVerifiedListings(eligible);
      if (eligible.length > 0 && !selectedListingId) {
        setSelectedListingId(eligible[0].id);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Unable to load promotion campaigns.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedListingId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const targetListingId = (
      selectedListingId === '__manual__' ? manualListingId : selectedListingId
    ).trim();

    if (!targetListingId) {
      showToast('Please select or enter an active verified Listing ID.', 'error');
      return;
    }

    const days = Number(durationDays);
    const fee = Number(amountPaid);
    const prio = Number(priority) || 1;
    if (!Number.isFinite(days) || days < 1 || days > 90) {
      showToast('Duration must be between 1 and 90 days.', 'error');
      return;
    }
    if (!Number.isFinite(fee) || fee < 1000) {
      showToast('Minimum promotion budget is ₦1,000.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post<PromotionCampaignItem>('/aggregator/promotions', {
        listingId: targetListingId,
        type: promoType,
        durationDays: days,
        amountPaid: fee,
        priority: Math.min(10, Math.max(1, prio)),
      });
      showToast('Promotion campaign submitted for admin approval.', 'success');
      setModalOpen(false);
      setManualListingId('');
      await loadData();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to submit promotion campaign.',
        'error',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#012b17]">
            Sponsored Listings &amp; Promotions
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Promote field-verified produce or agro-waste listings to reach bulk and retail buyers faster.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setModalOpen(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Promote Listing
          </Button>
        </div>
      </div>

      {/* BRD Guardrail Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
        <p>
          <strong>Verification Guarantee:</strong> Only active, field-verified listings linked to your
          aggregator account are eligible for sponsorship. Admin approval activates campaign placement.
        </p>
      </div>

      {isLoading ? (
        <div className="flex min-h-[220px] items-center justify-center">
          <Spinner label="Loading campaigns..." />
        </div>
      ) : errorMsg ? (
        <Card className="p-6 text-center text-xs text-red-600">{errorMsg}</Card>
      ) : campaigns.length === 0 ? (
        <Card className="p-10 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">
            No promotion campaigns yet
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Boost visibility for your verified stock with a Sponsored Listing or Featured Product campaign.
          </p>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setModalOpen(true)}
            className="mt-4"
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Create First Campaign
          </Button>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {campaigns.map((c) => {
            const typeInfo = TYPE_OPTIONS.find((t) => t.value === c.type);
            return (
              <Card key={c.id} className="space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {typeInfo?.label ?? c.type}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      Listing {formatShortRef('LST', c.listingId)} &bull; Priority {c.priority}
                    </p>
                  </div>
                  <Badge tone={getCampaignTone(c.status)}>{c.status.toUpperCase()}</Badge>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-400">Fee</span>
                    <p className="font-bold text-[#012b17]">{formatNgn(c.amountPaid)}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-400">
                      Duration
                    </span>
                    <p className="font-semibold text-slate-800">{c.durationDays} days</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-400">
                      Engagement
                    </span>
                    <p className="inline-flex items-center gap-1 font-semibold text-slate-800">
                      <BarChart2 className="h-3 w-3 text-brand-primary" />
                      {c.impressions} / {c.clicks}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-500">
                  {c.startsAt && c.endsAt
                    ? `Active window: ${formatDate(c.startsAt)} — ${formatDate(c.endsAt)}`
                    : `Submitted on ${formatDate(c.createdAt)}`}
                </p>

                {c.rejectionReason && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    Rejected: {c.rejectionReason}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Promote Listing Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Launch Sponsored Promotion"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              Select Verified Listing
            </label>
            <select
              value={selectedListingId}
              onChange={(e) => setSelectedListingId(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#012b17] focus:outline-none"
            >
              {verifiedListings.length === 0 && (
                <option value="__manual__">Enter Listing ID manually...</option>
              )}
              {verifiedListings.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title} ({formatNgn(l.pricePerUnit)}/{l.unit} • {l.quantityAvailable} avail.)
                </option>
              ))}
              {verifiedListings.length > 0 && (
                <option value="__manual__">Other (Enter Listing ID manually)</option>
              )}
            </select>
          </div>

          {(selectedListingId === '__manual__' || verifiedListings.length === 0) && (
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Listing ID</label>
              <input
                type="text"
                value={manualListingId}
                onChange={(e) => setManualListingId(e.target.value)}
                placeholder="Paste verified listing ID"
                className="h-10 w-full rounded-lg border border-slate-200 px-3 font-mono text-xs text-slate-900 focus:border-[#012b17] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block font-semibold text-slate-700">Promotion Package</label>
            <select
              value={promoType}
              onChange={(e) => setPromoType(e.target.value as PromotionType)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-[#012b17] focus:outline-none"
            >
              {TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-slate-500">
              {TYPE_OPTIONS.find((t) => t.value === promoType)?.hint}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Days</label>
              <input
                type="number"
                min={1}
                max={90}
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#012b17] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Budget (₦)</label>
              <input
                type="number"
                min={1000}
                step={500}
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#012b17] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Priority (1-10)</label>
              <input
                type="number"
                min={1}
                max={10}
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#012b17] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" isLoading={isSubmitting}>
              Submit for Approval
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
