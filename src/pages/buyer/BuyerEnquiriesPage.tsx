import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, CheckCircle2, MapPin, MessageSquare, RefreshCw, XCircle } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useToast } from '@/components/ui/Toast';
import { ApiClientError, api, getSoftErrorMessage } from '@/lib/api';
import { formatDate, formatNgn, formatShortRef } from '@/lib/format';
import type { EnquiriesResponse, EnquiryItem, Order } from '@/types/api';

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

function getEnquiryLabel(status: string): string {
  const s = status.toLowerCase();
  if (s === 'responded') return 'QUOTED';
  return status.toUpperCase();
}

export function BuyerEnquiriesPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [statusFilter, setStatusFilter] = useState('');
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchEnquiries = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.get<EnquiriesResponse>('/buyer/enquiries');
      setEnquiries(res.data?.enquiries ?? []);
    } catch (err) {
      setErrorMsg(getSoftErrorMessage(err, 'Unable to load your B2B enquiries right now.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEnquiries();
  }, [fetchEnquiries]);

  const visibleEnquiries = useMemo(() => {
    if (!statusFilter) return enquiries;
    return enquiries.filter((e) => e.status.toLowerCase() === statusFilter);
  }, [enquiries, statusFilter]);

  const handleAccept = async (enquiry: EnquiryItem) => {
    setBusyId(enquiry.id);
    try {
      const res = await api.post<{ enquiry: EnquiryItem; order: Order; message: string }>(
        `/buyer/enquiries/${enquiry.id}/accept`,
      );
      showToast(
        res.data?.message ||
          `Quote accepted! Order ${res.data?.order?.orderNumber || ''} created.`,
        'success',
      );
      await fetchEnquiries();
      navigate('/buyer/orders');
    } catch (err) {
      showToast(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to accept quote right now.',
        'error',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDecline = async (enquiry: EnquiryItem) => {
    setBusyId(enquiry.id);
    try {
      await api.patch(`/buyer/enquiries/${enquiry.id}/decline`);
      showToast('Enquiry declined.', 'info');
      await fetchEnquiries();
    } catch (err) {
      showToast(
        err instanceof ApiClientError ? err.message : 'Unable to decline enquiry.',
        'error',
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#143d23]">
            My Enquiries &amp; Quotes
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Negotiate bulk prices and collection dates directly with verified field aggregators.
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

      {/* Filter Tabs */}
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
                  ? 'bg-[#143d23] text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="flex min-h-[240px] items-center justify-center">
          <Spinner label="Loading enquiries..." />
        </div>
      ) : errorMsg ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-xs text-red-700">
          {errorMsg}
        </div>
      ) : visibleEnquiries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center">
          <MessageSquare className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-900">No enquiries found</p>
          <p className="mt-1 text-xs text-slate-500">
            Browse verified supply listings and request a custom bulk quote.
          </p>
          <Link
            to="/buyer/listings"
            className="mt-4 inline-flex items-center rounded-lg bg-[#143d23] px-4 py-2 text-xs font-semibold text-white"
          >
            Browse Supply Listings
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleEnquiries.map((enq) => {
            const st = enq.status.toLowerCase();
            const isOpen = st === 'open';
            const isQuoted = st === 'responded' || st === 'quoted';

            return (
              <div
                key={enq.id}
                className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#143d23]">
                        {formatShortRef('ENQ', enq.id)}
                      </span>
                      <Badge tone={getEnquiryTone(enq.status)}>{getEnquiryLabel(enq.status)}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Listing{' '}
                      <Link
                        to={`/buyer/listings/${enq.listingId}`}
                        className="font-mono font-semibold text-[#143d23] hover:underline"
                      >
                        {formatShortRef('LST', enq.listingId)}
                      </Link>{' '}
                      &bull; Requested {formatDate(enq.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isQuoted && (
                      <Button
                        variant="primary"
                        size="sm"
                        isLoading={busyId === enq.id}
                        onClick={() => void handleAccept(enq)}
                        leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                      >
                        Accept Quote &amp; Create Order
                      </Button>
                    )}
                    {(isOpen || isQuoted) && (
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={busyId === enq.id}
                        onClick={() => void handleDecline(enq)}
                        leftIcon={<XCircle className="h-3.5 w-3.5 text-red-600" />}
                        className="border-red-200 text-red-700 hover:bg-red-50"
                      >
                        {isOpen ? 'Withdraw' : 'Decline'}
                      </Button>
                    )}
                    {enq.orderId && (
                      <Link
                        to="/buyer/orders"
                        className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        View Order
                      </Link>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs sm:grid-cols-3">
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-400">
                      Your Request
                    </span>
                    <p className="font-bold text-slate-900">
                      {enq.requestedQuantity} units{' '}
                      {enq.proposedPricePerUnit
                        ? `@ ${formatNgn(enq.proposedPricePerUnit)}`
                        : '(Open Quote)'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-400">
                      Aggregator Quote
                    </span>
                    <p className="font-bold text-[#143d23]">
                      {enq.agreedPricePerUnit
                        ? `${formatNgn(enq.agreedPricePerUnit)} × ${enq.agreedQuantity ?? enq.requestedQuantity} units`
                        : 'Awaiting aggregator quote'}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-slate-400">
                      Quoted Subtotal
                    </span>
                    <p className="font-bold text-slate-900">
                      {enq.agreedPricePerUnit && enq.agreedQuantity
                        ? formatNgn(enq.agreedPricePerUnit * enq.agreedQuantity)
                        : '—'}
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
                      Target collection: {formatDate(enq.collectionDate)}
                    </span>
                  )}
                </div>

                {enq.supplierResponse && (
                  <p className="rounded-lg border border-emerald-100 bg-emerald-50/50 px-3 py-2 text-xs text-emerald-900">
                    <strong>Aggregator note:</strong> {enq.supplierResponse}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
