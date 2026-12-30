import { useEffect, useState, type SubmitEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Keyboard,
  ShieldCheck,
} from 'lucide-react';
import { QrCodeScannerBox } from '@/components/qr/QrCodeScannerBox';
import { api, getSoftErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';
import type { BuyerOrdersResponse, Order, VerifyQrResponse } from '@/types/api';

export function BuyerQrScannerPage() {
  const { showToast } = useToast();

  const [manualOpen, setManualOpen] = useState(true);
  const [qrPayload, setQrPayload] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [verifiedBatch, setVerifiedBatch] = useState<VerifyQrResponse | null>(null);

  useEffect(() => {
    api
      .get<BuyerOrdersResponse>('/buyer/orders', { query: { limit: 20 } })
      .then((res) => setOrders(res.data?.orders ?? []))
      .catch(() => {
        // Non-critical if orders fail to load
      });
  }, []);

  const submitQrPayload = async (payloadToVerify: string) => {
    const clean = payloadToVerify.trim();
    if (clean.length < 4) {
      setErrorMessage('QR ticket code must be at least 4 characters.');
      return;
    }

    setErrorMessage(null);
    setIsVerifying(true);
    try {
      const res = await api.post<VerifyQrResponse>('/buyer/verify-qr', {
        qrPayload: clean,
        orderId: selectedOrderId || undefined,
      });
      setVerifiedBatch(res.data);
      showToast(res.data?.message || 'QR ticket verified!', 'success');
      setQrPayload('');
    } catch (err) {
      const msg = getSoftErrorMessage(err, 'Unable to verify that QR ticket right now.');
      setErrorMessage(msg);
      showToast(msg, 'error');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleManualSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    await submitQrPayload(qrPayload);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            to="/buyer"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="font-heading text-xl font-bold text-slate-900">Scan QR Code</h1>
            <p className="text-xs text-slate-500">
              Direct Verification &amp; Instant Intake Reception
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Active Verification Terminal
        </span>
      </div>

      {/* Scanner Viewport Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
        <QrCodeScannerBox
          isBusy={isVerifying}
          onDetected={(raw) => {
            setQrPayload(raw);
            void submitQrPayload(raw);
          }}
        />

        <div className="flex items-center justify-center border-t border-emerald-900/20 bg-[#164225] pb-5">
          <button
            type="button"
            onClick={() => setManualOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-2 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
          >
            <Keyboard className="h-4 w-4" />
            <span>{manualOpen ? 'Hide Manual Entry' : 'Enter Code Manually'}</span>
          </button>
        </div>

        {/* Manual Code Form */}
        {manualOpen && (
          <form onSubmit={handleManualSubmit} className="space-y-4 border-t border-slate-100 p-6">
            {errorMessage && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {errorMessage}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="qrPayloadInput" className="block text-xs font-semibold text-slate-700">
                  QR Ticket Code *
                </label>
                <input
                  id="qrPayloadInput"
                  type="text"
                  required
                  value={qrPayload}
                  onChange={(e) => setQrPayload(e.target.value)}
                  placeholder="Paste or enter dispatch QR ticket code"
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-xs text-slate-900 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/15"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="qrOrderId" className="block text-xs font-semibold text-slate-700">
                  Link to Paid Order (Optional — marks order delivered)
                </label>
                <select
                  id="qrOrderId"
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800 focus:border-brand-primary focus:outline-none"
                >
                  <option value="">Auto-match open order / verify ticket</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber || o.id.slice(-8)} — {o.status} ({o.paymentStatus || 'pending'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isVerifying}
              className="h-11 w-full rounded-xl bg-[#164225] px-5 text-xs font-semibold text-white hover:bg-brand-deep disabled:opacity-60 sm:w-auto cursor-pointer"
            >
              {isVerifying ? 'Verifying QR Ticket...' : 'Verify QR Ticket'}
            </button>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-6 py-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-medium text-brand-primary">
            <ShieldCheck className="h-4 w-4" />
            Automated dispatch verification &amp; delivery tracking active
          </span>
          <span className="text-slate-400">Camera • Image Upload • Code Entry</span>
        </div>
      </div>

      {/* Latest Verified Batch Card */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-2xs">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            LATEST VERIFIED BATCH ON TERMINAL
          </span>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
            {verifiedBatch ? 'Collected' : 'Ready'}
          </span>
        </div>

        {verifiedBatch ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-[#f0fdf4] p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#164225] text-white">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {verifiedBatch.category} ({verifiedBatch.pipeline})
                </p>
                <p className="text-xs text-slate-600">
                  Log Ref: #{verifiedBatch.logId.slice(-8).toUpperCase()} &bull; Collected:{' '}
                  {formatDateTime(verifiedBatch.collectedAt)}
                </p>
              </div>
            </div>

            <div className="text-right text-xs">
              <p className="font-heading text-base font-bold text-[#164225]">
                {verifiedBatch.weightKg} kg
              </p>
              <p className="font-medium capitalize text-emerald-700">
                {verifiedBatch.collectionStatus}
                {verifiedBatch.orderStatus ? ` • Order: ${verifiedBatch.orderStatus}` : ''}
              </p>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-xs text-slate-500">
            Scan an aggregator&apos;s QR code or enter a QR ticket payload above to confirm collection
            and finalize order delivery.
          </p>
        )}
      </section>
    </div>
  );
}
