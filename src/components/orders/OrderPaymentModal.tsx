import { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  Hash,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { api, getSoftErrorMessage } from '@/lib/api';
import { calculatePlatformFee, DEFAULT_PLATFORM_FEE_PERCENT, formatNgn } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import type { Order } from '@/types/api';

type PaymentMethod = 'bank_transfer' | 'card' | 'ussd';

interface OrderPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order | null;
  onPaid: (updatedOrder: Order) => void;
}

export function OrderPaymentModal({
  isOpen,
  onClose,
  order,
  onPaid,
}: OrderPaymentModalProps) {
  const { showToast } = useToast();
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [isPaying, setIsPaying] = useState(false);

  if (!order) return null;

  const subtotal = order.subtotalAmount ?? order.items.reduce((acc, it) => acc + it.totalPrice, 0);
  const feePercent = order.platformFeePercent ?? DEFAULT_PLATFORM_FEE_PERCENT;
  const serviceFee =
    order.platformFeeAmount ?? Math.max(0, order.totalAmount - subtotal) ?? calculatePlatformFee(subtotal, feePercent);
  const totalDue = order.totalAmount || subtotal + serviceFee;
  const orderRef = order.orderNumber || `#${order.id.slice(-8).toUpperCase()}`;

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied.`, 'success');
    } catch {
      showToast(`Copy ${label}: ${text}`, 'info');
    }
  };

  const handleConfirmPayment = async () => {
    setIsPaying(true);
    try {
      const res = await api.post<Order>(`/buyer/orders/${order.id}/pay`, {
        paymentMethod,
      });
      showToast('Escrow payment confirmed!', 'success');
      onPaid(res.data);
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to confirm payment right now. Please try again.'), 'error');
    } finally {
      setIsPaying(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Complete Order Payment"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-4 text-xs sm:text-sm">
        {/* Order Summary Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F9FAF6] p-4">
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase">Order Reference</p>
            <p className="font-mono text-sm font-bold text-[#0F2A1A]">{orderRef}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {order.items[0]?.title || 'Produce / Agro-Waste Order'} ({order.items.length} item
              {order.items.length === 1 ? '' : 's'})
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-semibold text-slate-400 uppercase">Amount Due</p>
            <p className="font-heading text-xl font-bold text-[#1E4D2B]">{formatNgn(totalDue)}</p>
          </div>
        </div>

        {/* Itemized Escrow Breakdown */}
        <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Produce / Batch Subtotal</span>
            <span className="font-semibold text-slate-900">{formatNgn(subtotal)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>FarmTry Service &amp; Escrow Fee ({feePercent}%)</span>
            <span className="font-semibold text-slate-900">{formatNgn(serviceFee)}</span>
          </div>
          <div className="flex justify-between border-t border-slate-100 pt-2 font-bold text-[#0F2A1A]">
            <span>Total Secured in Escrow</span>
            <span>{formatNgn(totalDue)}</span>
          </div>
        </div>

        {/* Method Tabs */}
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#f3f4ef] p-1.5 text-xs">
          <button
            type="button"
            onClick={() => setPaymentMethod('bank_transfer')}
            className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 font-semibold cursor-pointer ${
              paymentMethod === 'bank_transfer'
                ? 'bg-[#023616] text-white shadow-xs'
                : 'text-slate-600 hover:bg-white/70'
            }`}
          >
            <Building2 className="h-4 w-4" />
            <span>Bank Transfer</span>
          </button>
          <button
            type="button"
            onClick={() => setPaymentMethod('card')}
            className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 font-semibold cursor-pointer ${
              paymentMethod === 'card'
                ? 'bg-[#023616] text-white shadow-xs'
                : 'text-slate-600 hover:bg-white/70'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            <span>Corporate Card</span>
          </button>
          <button
            type="button"
            onClick={() => setPaymentMethod('ussd')}
            className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 font-semibold cursor-pointer ${
              paymentMethod === 'ussd'
                ? 'bg-[#023616] text-white shadow-xs'
                : 'text-slate-600 hover:bg-white/70'
            }`}
          >
            <Hash className="h-4 w-4" />
            <span>USSD</span>
          </button>
        </div>

        {/* Selected Method Panel */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
          {paymentMethod === 'bank_transfer' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Escrow Bank Partner</span>
                <span className="font-semibold text-slate-900">FarmTry / Wema Bank PLC</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-white p-3 border border-slate-200/80">
                <div>
                  <span className="block text-[10px] font-semibold uppercase text-slate-400">
                    Dedicated Virtual Account
                  </span>
                  <span className="font-mono text-base font-bold text-[#0F2A1A]">7820193410</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopy('7820193410', 'Account Number')}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#1E4D2B] px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                >
                  <Copy className="h-3 w-3" />
                  Copy
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Funds remain protected in FarmTry escrow until delivery or QR pickup is confirmed.
              </p>
            </div>
          )}

          {paymentMethod === 'card' && (
            <div className="space-y-1.5">
              <p className="font-semibold text-slate-900">Instant Corporate / Debit Card Settlement</p>
              <p className="text-slate-600">
                Authorize {formatNgn(totalDue)} into FarmTry Escrow Protection. Settlement is released
                to the farmer &amp; aggregator only after delivery verification.
              </p>
            </div>
          )}

          {paymentMethod === 'ussd' && (
            <div className="space-y-2">
              <p className="font-semibold text-slate-900">Dial USSD Code from Registered Phone</p>
              <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 font-mono font-bold text-[#0F2A1A] border border-slate-200/80">
                <span>*945*7820193410*{totalDue}#</span>
                <button
                  type="button"
                  onClick={() => void handleCopy(`*945*7820193410*${totalDue}#`, 'USSD Code')}
                  className="font-sans text-xs font-semibold text-[#1E4D2B] underline cursor-pointer"
                >
                  Copy
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-[#F2F8F3] px-3 py-2 text-[11px] text-[#164225]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#63AF32]" />
          <span>Escrow-protected payment — zero release before delivery confirmation.</span>
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isPaying}>
            Pay Later
          </Button>
          <Button
            variant="primary"
            size="md"
            isLoading={isPaying}
            onClick={() => void handleConfirmPayment()}
            leftIcon={isPaying ? <Lock className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
            className="bg-[#164225]"
          >
            {isPaying ? 'Processing Payment...' : `Pay ${formatNgn(totalDue)} Now`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
