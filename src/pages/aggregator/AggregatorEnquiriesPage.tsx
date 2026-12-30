import { useCallback, useEffect, useMemo, useState, type SubmitEvent } from 'react';
import { Calendar, MapPin, MessageSquare, RefreshCw, Send } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { ApiClientError, api } from '@/lib/api';
import { formatDate, formatNgn, formatShortRef } from '@/lib/format';
import type { EnquiriesResponse, EnquiryItem } from '@/types/api';

const STATUS_TABS = [
  { label: 'All Enquiries', value: '' },
  { label: 'Open', value: 'open' },
  { label: 'Quoted', value: 'responded' },
  { label: 'Accepted', value: 'accepted' },
  { label: 'Declined', value: 'declined' },
];

function getEnquiryTone(status: string): 'green' | 'gold' | 'blue' | 'red' | 'neutral' {
  const s = status.toLowerCase();
  if (s === 'accepted') return 'green';
  if (s === 'responded' || s === 'quoted') return 'blue';
  if (s === 'open') return 'gold';
  if (s === 'declined' || s === 'rejected' || s === 'cancelled') return 'red';
  return 'neutral';
}

export function AggregatorEnquiriesPage() {
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('');
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Respond modal
  const [respondTarget, setRespondTarget] = useState<EnquiryItem | null>(null);
  const [agreedQuantity, setAgreedQuantity] = useState('');
  const [agreedPricePerUnit, setAgreedPricePerUnit] = useState('');
  const [collectionDate, setCollectionDate] = useState('');
  const [supplierResponse, setSupplierResponse] = useState('');
  const [isSending, setIsSending] = useState(false);

  const fetchEnquiries = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get<EnquiriesResponse>('/aggregator/enquiries');
      setEnquiries(res.data?.enquiries ?? []);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'Unable to load corporate buyer enquiries.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEnquiries();
  }, [fetchEnquiries]);

  const filteredEnquiries = useMemo(() => {
    if (!statusFilter) return enquiries;
    return enquiries.filter((e) => e.status.toLowerCase() === statusFilter);
  }, [enquiries, statusFilter]);

  const openQuoteModal = (enquiry: EnquiryItem) => {
    setRespondTarget(enquiry);
    setAgreedQuantity(String(enquiry.requestedQuantity));
    setAgreedPricePerUnit(
      enquiry.proposedPricePerUnit ? String(enquiry.proposedPricePerUnit) : '',
    );
    setCollectionDate(
      enquiry.collectionDate ? enquiry.collectionDate.slice(0, 10) : '',
    );
    setSupplierResponse('');
  };

  const handleSendQuote = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!respondTarget) return;

    const qty = Number(agreedQuantity);
    const price = Number(agreedPricePerUnit);
    if (!Number.isFinite(qty) || qty <= 0) {
      showToast('Agreed quantity must be greater than zero.', 'error');
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      showToast('Agreed price per unit must be greater than zero.', 'error');
      return;
    }

    setIsSending(true);
    try {
      await api.patch<EnquiryItem>(`/aggregator/enquiries/${respondTarget.id}/respond`, {
        agreedQuantity: qty,
        agreedPricePerUnit: price,
        supplierResponse: supplierResponse.trim() || undefined,
        collectionDate: collectionDate || undefined,
      });
      showToast('Quote sent to buyer.', 'success');
      setRespondTarget(null);
      await fetchEnquiries();
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : 'Unable to send quote.', 'error');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#012b17]">
            Corporate Buyer Enquiries
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Review bulk negotiation requests and send confirmed quantity, price, and collection dates.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => void fetchEnquiries()}
          leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          Refresh
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-[#012b17] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="flex min-h-[220px] items-center justify-center">
          <Spinner label="Loading buyer enquiries..." />
        </div>
      ) : errorMsg ? (
        <Card className="p-6 text-center text-xs text-red-600">{errorMsg}</Card>
      ) : filteredEnquiries.length === 0 ? (
        <Card className="p-10 text-center">
          <MessageSquare className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-800">No enquiries in this view</p>
          <p className="mt-1 text-xs text-slate-500">
            When approved corporate buyers request a quote on your listings, they appear here.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredEnquiries.map((enq) => {
            const isOpen = enq.status.toLowerCase() === 'open';
            return (
              <Card key={enq.id} className="space-y-3 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#012b17]">
                        {formatShortRef('ENQ', enq.id)}
                      </span>
                      <Badge tone={getEnquiryTone(enq.status)}>{enq.status.toUpperCase()}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Listing {formatShortRef('LST', enq.listingId)} &bull; Buyer{' '}
                      {formatShortRef('BUY', enq.buyerId)} &bull; Submitted {formatDate(enq.createdAt)}
                    </p>
                  </div>

                  {isOpen && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => openQuoteModal(enq)}
                      leftIcon={<Send className="h-3.5 w-3.5" />}
                    >
                      Send Quote
                    </Button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs sm:grid-cols-3">
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-400">
                      Requested Quantity
                    </span>
                    <p className="font-bold text-slate-900">{enq.requestedQuantity} units</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-400">
                      Proposed Price
                    </span>
                    <p className="font-bold text-slate-900">
                      {enq.proposedPricePerUnit ? formatNgn(enq.proposedPricePerUnit) : 'Open quote'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-400">
                      Quoted Offer
                    </span>
                    <p className="font-bold text-[#012b17]">
                      {enq.agreedPricePerUnit
                        ? `${formatNgn(enq.agreedPricePerUnit)} × ${enq.agreedQuantity ?? enq.requestedQuantity}`
                        : 'Pending your quote'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {enq.deliveryAddress}
                  </span>
                  {enq.collectionDate && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      Collection: {formatDate(enq.collectionDate)}
                    </span>
                  )}
                </div>

                {enq.buyerMessage && (
                  <p className="rounded-lg border border-slate-100 bg-white px-3 py-2 text-xs text-slate-600">
                    <strong>Buyer note:</strong> {enq.buyerMessage}
                  </p>
                )}
                {enq.supplierResponse && (
                  <p className="rounded-lg border border-emerald-100 bg-emerald-50/50 px-3 py-2 text-xs text-emerald-900">
                    <strong>Your quote note:</strong> {enq.supplierResponse}
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Respond Modal */}
      <Modal
        isOpen={Boolean(respondTarget)}
        onClose={() => setRespondTarget(null)}
        title="Send Quote to Corporate Buyer"
        maxWidthClass="max-w-md"
      >
        {respondTarget && (
          <form onSubmit={handleSendQuote} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Agreed Quantity
                </label>
                <input
                  type="number"
                  min={1}
                  value={agreedQuantity}
                  onChange={(e) => setAgreedQuantity(e.target.value)}
                  required
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#012b17] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Agreed Unit Price (₦)
                </label>
                <input
                  type="number"
                  min={1}
                  value={agreedPricePerUnit}
                  onChange={(e) => setAgreedPricePerUnit(e.target.value)}
                  required
                  placeholder="e.g. 24000"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#012b17] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Collection / Dispatch Date <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                type="date"
                value={collectionDate}
                onChange={(e) => setCollectionDate(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:border-[#012b17] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-slate-700">
                Response Note <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                rows={3}
                value={supplierResponse}
                onChange={(e) => setSupplierResponse(e.target.value)}
                placeholder="Confirm grading, packaging, or hub pickup availability..."
                className="w-full rounded-lg border border-slate-200 p-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#012b17] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => setRespondTarget(null)}
              >
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" isLoading={isSending}>
                Send Quote
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
