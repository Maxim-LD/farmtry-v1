import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  Edit3,
  FileCheck2,
  Hash,
  Info,
  Mail,
  Scale,
  ShieldCheck,
  ShoppingCart,
  Snowflake,
  Truck,
  Zap,
} from 'lucide-react';
import { api, getSoftErrorMessage } from '@/lib/api';
import {
  calculatePlatformFee,
  DEFAULT_PLATFORM_FEE_PERCENT,
  formatNgn,
  getDisplayName,
} from '@/lib/format';
import { getDefaultRouteForRole, useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { BrandLogo } from '@/components/auth/BrandLogo';
import { Spinner } from '@/components/ui/Spinner';
import fallbackProduceImg from '@/assets/marketplace/fallback-produce.png';
import type { Order } from '@/types/api';

type PaymentMethod = 'bank_transfer' | 'card' | 'ussd';

interface BuyerProfileSnapshot {
  contactPerson?: string;
  organizationName?: string;
  email?: string;
  phone?: string;
  address?: string;
  zone?: string;
}

export function CheckoutPage() {
  const { user } = useAuth();
  const { cart, isLoadingCart, refreshCart } = useCart();
  const { showToast } = useToast();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('bank_transfer');
  const [recipientName, setRecipientName] = useState(getDisplayName(user));
  const [recipientPhone, setRecipientPhone] = useState(user?.phone || '');
  const [recipientEmail, setRecipientEmail] = useState(user?.email || '');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [isEditingAddress, setIsEditingAddress] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const [orderRef] = useState(() => `FT-ORD-${Date.now().toString().slice(-4)}`);

  useEffect(() => {
    let active = true;
    api
      .get<BuyerProfileSnapshot>('/buyer/profile')
      .then((res) => {
        if (!active || !res.data) return;
        const p = res.data;
        if (p.contactPerson || p.organizationName) {
          setRecipientName(p.contactPerson || p.organizationName || getDisplayName(user));
        }
        if (p.phone) setRecipientPhone(p.phone);
        if (p.email) setRecipientEmail(p.email);
        if (p.address && p.address !== 'Not specified') {
          setDeliveryAddress(p.address);
          setIsEditingAddress(false);
        } else {
          setIsEditingAddress(true);
        }
      })
      .catch(() => {
        if (active) setIsEditingAddress(true);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied to clipboard.`, 'success');
    } catch {
      showToast(`Copy ${label}: ${text}`, 'info');
    }
  };

  const handleConfirmOrder = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (cart.items.length === 0) {
      setErrorMessage('Your cart is empty.');
      return;
    }

    if (deliveryAddress.trim().length < 5) {
      setIsEditingAddress(true);
      setErrorMessage('Please enter a complete delivery address (at least 5 characters).');
      return;
    }

    setIsSubmitting(true);
    try {
      const idempotencyKey = `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const res = await api.post<Order>('/buyer/orders', {
        deliveryAddress: deliveryAddress.trim(),
        deliveryNotes: deliveryNotes.trim() || undefined,
        idempotencyKey,
      });
      const paidRes = await api.post<Order>(`/buyer/orders/${res.data.id}/pay`, {
        paymentMethod,
      });
      setConfirmedOrder(paidRes.data);
      await refreshCart();
      showToast('Order placed & secured in escrow!', 'success');
    } catch (err) {
      setErrorMessage(
        getSoftErrorMessage(err, 'Unable to place your order right now. Please try again.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const platformFeeAmount = calculatePlatformFee(cart.totalAmount);
  const grandTotal = cart.totalAmount + platformFeeAmount;

  return (
    <div className="min-h-screen bg-[#f9faf4] text-[#191c19]">
      {/* Minimal Checkout Header */}
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-light">
              <BrandLogo size="sm" />
            </span>
            <span className="font-sans text-xl font-bold tracking-[-0.5px]">
              <span className="text-[#1e4d2b]">Farm</span>
              <span className="text-[#63af32]">try</span>
            </span>
          </Link>

          <div className="text-right text-xs">
            <span className="block text-[#717970]">Need assistance?</span>
            <a
              href="mailto:support@farmtry.com"
              className="font-semibold text-[#1e4d2b] hover:underline"
            >
              support@farmtry.com
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 py-8 pb-20 sm:px-6 lg:px-8">
        {confirmedOrder ? (
          <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-8 shadow-sm">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#eaf3eb] text-[#1e4d2b]">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h1 className="mt-4 font-heading text-2xl font-bold text-[#023616]">
                Order Placed Successfully!
              </h1>
              <p className="mt-1 text-sm text-[#414941]">
                Order Reference:{' '}
                <span className="font-mono font-bold text-[#023616]">
                  #{confirmedOrder.orderNumber || confirmedOrder.id.slice(-8).toUpperCase()}
                </span>
              </p>
            </div>

            <div className="mt-6 space-y-3 rounded-xl bg-[#f3f4ef] p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-[#717970]">Status</span>
                <span className="font-bold uppercase text-[#1e4d2b]">{confirmedOrder.status}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#717970]">Delivery Address</span>
                <span className="max-w-xs text-right font-semibold text-[#191c19]">
                  {confirmedOrder.deliveryAddress}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200/80 pt-2 text-sm">
                <span className="font-bold text-[#191c19]">Total Amount</span>
                <span className="font-heading font-bold text-[#023616]">
                  {formatNgn(confirmedOrder.totalAmount)}
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/orders"
                className="rounded-xl bg-[#023616] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1e4d2b]"
              >
                Track Order &amp; Confirm Delivery
              </Link>
              <Link
                to="/"
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Continue Shopping
              </Link>
              {user && user.role !== 'CONSUMER' && (
                <Link
                  to={getDefaultRouteForRole(user.role)}
                  className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Open Account Portal
                </Link>
              )}
            </div>
          </div>
        ) : isLoadingCart ? (
          <div className="flex min-h-[360px] items-center justify-center">
            <Spinner size="lg" label="Preparing checkout..." />
          </div>
        ) : cart.items.length === 0 ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-2xs">
            <ShoppingCart className="mx-auto h-10 w-10 text-slate-300" />
            <h1 className="mt-3 font-heading text-xl font-bold text-[#023616]">
              Your cart is empty
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Add produce or agricultural waste items from the Marketplace before checking out.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#1e4d2b] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Browse Marketplace
            </Link>
          </div>
        ) : (
          <form onSubmit={handleConfirmOrder} noValidate>
            <div className="mb-6 space-y-1">
              <h1 className="font-heading text-3xl font-bold text-[#023616]">
                Confirm Order &amp; Pay
              </h1>
              <p className="text-xs text-[#717970]">
                Order Reference: <span className="font-mono font-semibold">#{orderRef}</span> &bull;
                Direct Regional Aggregator Dispatch
              </p>
            </div>

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Left 7 Cols */}
              <div className="space-y-6 lg:col-span-7">
                {/* 1. Delivery Destination & Schedule */}
                <section
                  id="delivery-section"
                  className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#023616] text-white">
                        <Truck className="h-5 w-5" />
                      </div>
                      <div>
                        <h2 className="font-heading text-base font-bold text-[#191c19]">
                          Delivery Destination &amp; Schedule
                        </h2>
                        <p className="text-xs text-[#717970]">Direct Regional Hub Dispatch</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsEditingAddress((prev) => !prev)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>{isEditingAddress ? 'Done' : 'Edit'}</span>
                    </button>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl bg-[#f9faf4] p-4 text-xs sm:grid-cols-2">
                    <div className="space-y-0.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#717970]">
                        RECIPIENT
                      </span>
                      <p className="font-bold text-[#191c19]">{recipientName}</p>
                      {recipientPhone && <p className="text-[#414941]">{recipientPhone}</p>}
                      {recipientEmail && <p className="text-[#414941]">{recipientEmail}</p>}
                    </div>

                    <div className="space-y-0.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#717970]">
                        DELIVERY SLOT
                      </span>
                      <p className="font-bold text-[#023616]">Tomorrow, 8:00 AM – 11:30 AM</p>
                      <p className="text-[#414941]">Direct from Regional Hub</p>
                    </div>
                  </div>

                  {isEditingAddress ? (
                    <div className="mt-4 space-y-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="checkoutAddress"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Delivery Address *
                        </label>
                        <textarea
                          id="checkoutAddress"
                          rows={2}
                          required
                          value={deliveryAddress}
                          onChange={(e) => setDeliveryAddress(e.target.value)}
                          placeholder="e.g. Plot 14, Commercial Avenue, off Bodija, Ibadan"
                          className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1e4d2b] focus:outline-none focus:ring-2 focus:ring-[#1e4d2b]/15"
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="checkoutNotes"
                          className="block text-xs font-semibold text-slate-700"
                        >
                          Delivery Notes (Optional)
                        </label>
                        <input
                          id="checkoutNotes"
                          type="text"
                          value={deliveryNotes}
                          onChange={(e) => setDeliveryNotes(e.target.value)}
                          placeholder="Leave with gate security if in meeting, call on arrival"
                          className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1e4d2b] focus:outline-none focus:ring-2 focus:ring-[#1e4d2b]/15"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-1 text-xs">
                      <p className="font-semibold text-[#191c19]">{deliveryAddress}</p>
                      {deliveryNotes && (
                        <p className="text-[#717970]">Note: &ldquo;{deliveryNotes}&rdquo;</p>
                      )}
                    </div>
                  )}
                </section>

                {/* 2. Select Payment Method */}
                <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-heading text-base font-bold text-[#191c19]">
                        Select Payment Method
                      </h2>
                      <p className="text-xs text-[#717970]">
                        Protected by Central Bank of Nigeria Regulation
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#eaf3eb] px-3 py-1 text-[11px] font-semibold text-[#023616]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Zero Loss Guaranteed
                    </span>
                  </div>

                  {/* 3 Payment Tabs */}
                  <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-[#f3f4ef] p-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('bank_transfer')}
                      className={`flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-3 text-xs transition-all cursor-pointer ${
                        paymentMethod === 'bank_transfer'
                          ? 'bg-[#023616] text-white shadow-xs'
                          : 'text-[#414941] hover:bg-white/70'
                      }`}
                    >
                      <Building2 className="h-4 w-4" />
                      <span className="font-semibold">Bank Transfer</span>
                      <span className="rounded bg-[#f9a825] px-1.5 py-0.5 text-[9px] font-bold text-[#0f2a1a]">
                        Fastest
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className={`flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-3 text-xs transition-all cursor-pointer ${
                        paymentMethod === 'card'
                          ? 'bg-[#023616] text-white shadow-xs'
                          : 'text-[#414941] hover:bg-white/70'
                      }`}
                    >
                      <CreditCard className="h-4 w-4" />
                      <span className="font-semibold">Debit Card</span>
                      <span className="text-[10px] opacity-75">Paystack</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('ussd')}
                      className={`flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-3 text-xs transition-all cursor-pointer ${
                        paymentMethod === 'ussd'
                          ? 'bg-[#023616] text-white shadow-xs'
                          : 'text-[#414941] hover:bg-white/70'
                      }`}
                    >
                      <Hash className="h-4 w-4" />
                      <span className="font-semibold">USSD Code</span>
                      <span className="text-[10px] opacity-75">*Bank#</span>
                    </button>
                  </div>

                  {/* Selected Payment Details Box */}
                  <div className="mt-5 rounded-xl bg-[#f3f4ef] p-5">
                    {paymentMethod === 'bank_transfer' && (
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#835400]">
                              PAYMENT
                            </p>
                            <p className="mt-0.5 text-xs text-[#414941]">
                              Pay to this one-time dedicated account. Zero network queue, instant
                              clearance.
                            </p>
                          </div>
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#1e4d2b]">
                            <Zap className="h-4 w-4" />
                          </span>
                        </div>

                        <div className="space-y-3 rounded-xl bg-white p-4 text-xs shadow-2xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#717970]">Assigned Bank Partner</span>
                            <span className="font-bold text-[#191c19]">
                              Farmtry / Wema Bank PLC
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-slate-100 py-3">
                            <div>
                              <span className="block text-[11px] text-[#717970]">
                                Account Number (10 Digits)
                              </span>
                              <span className="font-heading text-2xl font-bold tracking-wider text-[#023616]">
                                7820193410
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleCopy('7820193410', 'Account Number')}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#023616] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1e4d2b] cursor-pointer"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy Number</span>
                            </button>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#717970]">Beneficiary Name</span>
                            <span className="font-semibold text-[#191c19]">
                              Farmtry Settlement - Farmtry
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#717970]">Required Exact Transfer Amount</span>
                            <span className="font-heading text-base font-bold text-[#835400]">
                              {formatNgn(grandTotal)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-start gap-2 text-[11px] leading-relaxed text-[#414941]">
                          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#835400]" />
                          <p>
                            Escrow protection: Funds are held safely until you confirm delivery or
                            scan your dispatch QR ticket.
                          </p>
                        </div>
                      </div>
                    )}

                    {paymentMethod === 'card' && (
                      <div className="space-y-2 rounded-xl bg-white p-4 text-xs">
                        <p className="font-semibold text-[#023616]">
                          Paystack Debit Card Gateway (Sandbox Preview)
                        </p>
                        <p className="text-[#414941]">
                          Live card checkout will open Paystack once payment webhook keys are
                          enabled. Click &ldquo;Confirm &amp; Place Order&rdquo; below to submit
                          this order to your backend account.
                        </p>
                      </div>
                    )}

                    {paymentMethod === 'ussd' && (
                      <div className="space-y-3 rounded-xl bg-white p-4 text-xs">
                        <p className="font-semibold text-[#023616]">
                          USSD Instant Settlement (Sandbox Preview)
                        </p>
                        <div className="flex items-center justify-between rounded-lg bg-[#f3f4ef] px-3 py-2 font-mono font-bold text-[#023616]">
                          <span>*945*7820193410*{grandTotal}#</span>
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(
                                `*945*7820193410*${grandTotal}#`,
                                'USSD Code',
                              )
                            }
                            className="text-xs font-sans font-semibold underline cursor-pointer"
                          >
                            Copy
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {errorMessage && (
                    <div
                      role="alert"
                      className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                    >
                      {errorMessage}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-5 flex h-12 w-full items-center justify-center rounded-xl bg-[#023616] px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1e4d2b] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                  >
                    {isSubmitting
                      ? 'Confirming Payment & Order...'
                      : `Confirm & Pay — ${formatNgn(grandTotal)}`}
                  </button>
                </section>

                <p className="flex items-center gap-2 text-xs text-[#414941]">
                  <Mail className="h-4 w-4 text-[#1e4d2b]" />
                  <span>Instant Receipt sent to WhatsApp &amp; Email</span>
                </p>
              </div>

              {/* Right 5 Cols: Order Summary */}
              <aside className="space-y-5 lg:col-span-5">
                <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-2xs">
                  <div className="flex items-start justify-between gap-2 pb-4 border-b border-slate-100">
                    <div>
                      <h2 className="font-heading text-base font-bold text-[#191c19]">
                        Order Items Summary
                      </h2>
                      <p className="text-xs text-[#717970]">Consolidated Dispatch Batch</p>
                    </div>
                    <span className="rounded-full bg-[#eaf3eb] px-2.5 py-1 text-[11px] font-bold text-[#023616]">
                      {cart.items.length} Line {cart.items.length === 1 ? 'Item' : 'Items'}
                    </span>
                  </div>

                  {/* Line Items */}
                  <div className="divide-y divide-slate-100 py-2">
                    {cart.items.map((item) => (
                      <div key={item.listingId} className="flex items-start gap-3 py-3">
                        <img
                          src={item.photoUrl || fallbackProduceImg}
                          alt={item.title}
                          onError={(e) => {
                            e.currentTarget.src = fallbackProduceImg;
                          }}
                          className="h-12 w-12 shrink-0 rounded-lg object-cover bg-slate-100"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="truncate text-xs font-bold text-[#191c19]">{item.title}</p>
                            <span className="shrink-0 text-xs font-bold text-[#191c19]">
                              {formatNgn(item.totalPrice)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#717970]">
                            {item.quantity}x {item.unit}s @ {formatNgn(item.pricePerUnit)} /{' '}
                            {item.unit}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Cost Breakdown */}
                  <div className="mt-3 space-y-2.5 rounded-xl bg-[#f3f4ef] p-4 text-xs">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#717970]">
                      LANDED COST BREAKDOWN
                    </p>
                    <div className="flex justify-between text-[#414941]">
                      <span>Produce &amp; Agro-Feed Subtotal</span>
                      <span className="font-semibold text-[#191c19]">
                        {formatNgn(cart.totalAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#414941]">
                      <span>FarmTry Service &amp; Escrow Fee ({DEFAULT_PLATFORM_FEE_PERCENT}%)</span>
                      <span className="font-semibold text-[#191c19]">
                        {formatNgn(platformFeeAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#414941]">
                      <span>Federal Agro-Levy &amp; Interstate Toll</span>
                      <span className="font-semibold text-emerald-700">&#8358;0 (WAIVED)</span>
                    </div>
                    <div className="flex items-baseline justify-between border-t border-slate-200/80 pt-3">
                      <div>
                        <span className="block font-bold text-[#191c19]">Total Landed Due</span>
                        <span className="text-[10px] text-[#717970]">
                          Includes {DEFAULT_PLATFORM_FEE_PERCENT}% escrow service fee
                        </span>
                      </div>
                      <span className="font-heading text-2xl font-bold text-[#023616]">
                        {formatNgn(grandTotal)}
                      </span>
                    </div>
                  </div>

                  {/* Dispatch Contact */}
                  <div className="mt-4 flex items-center justify-between rounded-xl bg-[#f9faf4] px-3.5 py-2.5 text-xs">
                    <span className="text-[#717970]">Direct Hub / WhatsApp Desk</span>
                    <span className="font-semibold text-[#191c19]">+234 809 409 1115</span>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs">
                    <Link
                      to="/cart"
                      className="inline-flex items-center gap-1 font-medium text-[#414941] hover:text-[#023616]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Modify Cart &amp; Quantities</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditingAddress(true);
                        document
                          .getElementById('delivery-section')
                          ?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className="font-medium text-[#414941] hover:text-[#023616] cursor-pointer"
                    >
                      Edit Shipping
                    </button>
                  </div>
                </div>

                {/* Guaranteed Agricultural Transit */}
                <div className="space-y-3 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xs">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#717970]">
                    GUARANTEED AGRICULTURAL TRANSIT
                  </p>
                  <ul className="space-y-2.5 text-xs text-[#414941]">
                    <li className="flex items-center gap-2.5">
                      <Snowflake className="h-4 w-4 text-[#1e4d2b]" />
                      <span>4&deg;C Reefer Controlled</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Scale className="h-4 w-4 text-[#1e4d2b]" />
                      <span>Tare Weight Calibrated</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <FileCheck2 className="h-4 w-4 text-[#1e4d2b]" />
                      <span>FIRS Compliant e-Waybill</span>
                    </li>
                  </ul>
                </div>
              </aside>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
