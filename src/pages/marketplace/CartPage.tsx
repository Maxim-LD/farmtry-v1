import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Clock,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Trash2,
} from 'lucide-react';
import { getSoftErrorMessage } from '@/lib/api';
import { formatNgn } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { Spinner } from '@/components/ui/Spinner';
import { MarketplaceHeader } from '@/components/marketplace/MarketplaceHeader';
import { MarketplaceFooter } from '@/components/marketplace/MarketplaceFooter';
import fallbackProduceImg from '@/assets/marketplace/fallback-produce.png';

const INSURANCE_THRESHOLD_NGN = 70000;

export function CartPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    cart,
    isLoadingCart,
    isGuest,
    setCartItemQuantity,
    removeFromCart,
    clearCart,
    toggleWishlist,
  } = useCart();
  const { showToast } = useToast();

  const [busyListingId, setBusyListingId] = useState<string | null>(null);
  const [isClearing, setIsClearing] = useState(false);

  const progressPercent = Math.min(
    100,
    Math.round((cart.totalAmount / INSURANCE_THRESHOLD_NGN) * 100),
  );
  const remainingForFreeInsurance = Math.max(0, INSURANCE_THRESHOLD_NGN - cart.totalAmount);

  const handleQuantityChange = async (listingId: string, nextQty: number) => {
    if (nextQty < 1) return;
    setBusyListingId(listingId);
    try {
      await setCartItemQuantity(listingId, nextQty);
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to update quantity.'), 'error');
    } finally {
      setBusyListingId(null);
    }
  };

  const handleRemove = async (listingId: string) => {
    setBusyListingId(listingId);
    try {
      await removeFromCart(listingId);
      showToast('Item removed from cart.', 'info');
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to remove item.'), 'error');
    } finally {
      setBusyListingId(null);
    }
  };

  const handleSaveForLater = async (listingId: string) => {
    setBusyListingId(listingId);
    try {
      const cartItem = cart.items.find((i) => i.listingId === listingId);
      await toggleWishlist(
        listingId,
        cartItem
          ? {
              id: cartItem.listingId,
              title: cartItem.title,
              category: cartItem.category,
              unit: cartItem.unit,
              pricePerUnit: cartItem.pricePerUnit,
              quantityAvailable: cartItem.quantityAvailable,
              photoUrl: cartItem.photoUrl,
            }
          : undefined,
      );
      await removeFromCart(listingId);
      showToast('Saved to wishlist and removed from cart.', 'success');
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to save item.'), 'error');
    } finally {
      setBusyListingId(null);
    }
  };

  const handleClearCart = async () => {
    setIsClearing(true);
    try {
      await clearCart();
      showToast('Cart cleared.', 'info');
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to clear cart.'), 'error');
    } finally {
      setIsClearing(false);
    }
  };

  const handleProceedToCheckout = () => {
    if (!user) {
      showToast('Sign in or create an account to complete payment for your items.', 'info');
      navigate('/login', {
        state: { from: { pathname: '/checkout' }, reason: 'checkout' },
      });
      return;
    }
    navigate('/checkout');
  };

  return (
    <div className="min-h-screen bg-[#f9faf4] text-[#191c19]">
      <MarketplaceHeader />

      <main className="mx-auto max-w-7xl px-4 py-6 pb-20 sm:px-6 lg:px-8">
        {/* Breadcrumb & 3-Step Order Progress */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <nav className="flex items-center gap-2 text-xs text-[#717970]">
            <Link to="/" className="font-medium hover:text-brand-primary">
              Home
            </Link>
            <span>&rsaquo;</span>
            <Link to="/marketplace" className="font-medium hover:text-brand-primary">
              Marketplace
            </Link>
            <span>&rsaquo;</span>
            <span className="font-semibold text-[#191c19]">Shopping Cart</span>
          </nav>

          <div className="flex items-center gap-2 rounded-full bg-[#f3f4ef] px-4 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#023616]">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#023616] text-[11px] text-white">
                1
              </span>
              Cart Review
            </span>
            <span className="h-0.5 w-5 bg-[#c1c9be]" />
            <span className="inline-flex items-center gap-1.5 font-medium text-[#717970]">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#e2e3de] text-[11px] text-[#414941]">
                2
              </span>
              Delivery &amp; Account
            </span>
            <span className="h-0.5 w-5 bg-[#c1c9be]" />
            <span className="inline-flex items-center gap-1.5 font-medium text-[#717970]">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#e2e3de] text-[11px] text-[#414941]">
                3
              </span>
              Order Payment
            </span>
          </div>
        </div>

        {isLoadingCart ? (
          <div className="flex min-h-[320px] items-center justify-center">
            <Spinner size="lg" label="Loading your cart..." />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left 8 Cols: Itemized Cart */}
            <div className="space-y-5 lg:col-span-8">
              <div className="rounded-xl bg-white p-6 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                  <div className="flex items-center gap-3">
                    <h1 className="font-heading text-2xl font-bold text-[#023616]">Shopping Cart</h1>
                    <span className="rounded-full bg-[#bbefc1] px-2.5 py-1 text-xs font-bold text-[#00210b]">
                      {cart.totalItems} {cart.totalItems === 1 ? 'Item' : 'Items'}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#717970]">
                    <ShieldCheck className="h-4 w-4 text-brand-primary" />
                    <span>Direct Farm-Gate Aggregated Prices</span>
                  </span>
                </div>

                {/* Hub Insurance Progress */}
                <div className="space-y-2 rounded-lg bg-[#f3f4ef] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="font-semibold text-[#191c19]">
                      {remainingForFreeInsurance > 0 ? (
                        <>
                          Add{' '}
                          <span className="font-bold text-[#023616]">
                            {formatNgn(remainingForFreeInsurance)}
                          </span>{' '}
                          more produce for{' '}
                          <span className="font-bold text-[#835400]">
                            Free Cold-Chain Hub Insurance
                          </span>
                        </>
                      ) : (
                        <span className="font-bold text-[#023616]">
                          You unlocked Free Cold-Chain Hub Insurance!
                        </span>
                      )}
                    </span>
                    <span className="text-xs font-semibold text-[#023616]">
                      {progressPercent}% Complete
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#e7e9e3]">
                    <div
                      className="h-full rounded-full bg-[#fcab28] transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {cart.items.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-xl bg-white p-12 text-center shadow-2xs">
                  <ShoppingCart className="h-10 w-10 text-slate-300" />
                  <h2 className="font-heading text-lg font-semibold text-slate-900">
                    Your cart is empty
                  </h2>
                  <p className="text-xs text-slate-500">
                    Browse verified produce and farm-waste listings to start sourcing.
                  </p>
                  <Link
                    to="/"
                    className="mt-2 inline-flex items-center gap-2 rounded-lg bg-brand-primary px-5 py-2.5 text-xs font-semibold text-white"
                  >
                    <span>Browse Marketplace</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    {cart.items.map((item) => {
                      const isBusy = busyListingId === item.listingId;
                      return (
                        <article
                          key={item.listingId}
                          className="rounded-xl bg-white p-5 shadow-2xs"
                        >
                          <div className="flex flex-col gap-4 sm:flex-row">
                            <Link
                              to={`/marketplace/${item.listingId}`}
                              className="shrink-0 overflow-hidden rounded-xl bg-slate-100"
                            >
                              <img
                                src={item.photoUrl || fallbackProduceImg}
                                alt={item.title}
                                onError={(e) => {
                                  e.currentTarget.src = fallbackProduceImg;
                                }}
                                className="h-28 w-full object-cover sm:w-28"
                              />
                            </Link>

                            <div className="flex flex-1 flex-col justify-between gap-3">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="space-y-1">
                                  <Link
                                    to={`/marketplace/${item.listingId}`}
                                    className="font-heading text-base font-semibold text-[#191c19] hover:text-brand-primary"
                                  >
                                    {item.title}
                                  </Link>
                                  <p className="text-xs text-[#717970]">
                                    Category: {item.category} &bull; Stock: {item.quantityAvailable}{' '}
                                    {item.unit}s
                                  </p>
                                  <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                                    <Clock className="h-3 w-3" />
                                    Verified Farm-Gate Fulfillment
                                  </span>
                                </div>

                                <div className="text-right">
                                  <p className="font-heading text-lg font-bold text-[#191c19]">
                                    {formatNgn(item.totalPrice)}
                                  </p>
                                  <p className="text-[11px] text-[#717970]">
                                    {formatNgn(item.pricePerUnit)} / {item.unit}
                                  </p>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                <div className="inline-flex items-center rounded-lg border border-slate-200 bg-[#f9faf4]">
                                  <button
                                    type="button"
                                    disabled={isBusy || item.quantity <= 1}
                                    onClick={() =>
                                      void handleQuantityChange(item.listingId, item.quantity - 1)
                                    }
                                    aria-label="Decrease item quantity"
                                    className="px-2.5 py-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <span className="px-2 text-xs font-bold">{item.quantity}</span>
                                  <button
                                    type="button"
                                    disabled={isBusy || item.quantity >= item.quantityAvailable}
                                    onClick={() =>
                                      void handleQuantityChange(item.listingId, item.quantity + 1)
                                    }
                                    aria-label="Increase item quantity"
                                    className="px-2.5 py-1.5 text-slate-600 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                  <span className="pr-3 text-[11px] text-slate-500">
                                    {item.unit}s
                                  </span>
                                </div>

                                <div className="flex items-center gap-4 text-xs">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleSaveForLater(item.listingId)}
                                    className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-brand-primary cursor-pointer"
                                  >
                                    <Bookmark className="h-3.5 w-3.5" />
                                    <span>Save for Later</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleRemove(item.listingId)}
                                    className="inline-flex items-center gap-1 font-medium text-red-600 hover:text-red-700 cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Remove</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-2 text-xs">
                    <Link
                      to="/"
                      className="inline-flex items-center gap-1.5 font-semibold text-brand-primary hover:underline"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      <span>Continue Sourcing Catalog</span>
                    </Link>
                    <button
                      type="button"
                      disabled={isClearing}
                      onClick={() => void handleClearCart()}
                      className="font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                    >
                      {isClearing ? 'Clearing...' : 'Clear Cart'}
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Right 4 Cols: Landed Summary */}
            <aside className="lg:col-span-4">
              <div className="sticky top-6 space-y-5 rounded-xl bg-white p-6 shadow-2xs">
                <div className="flex items-start justify-between">
                  <h2 className="font-heading text-xl font-bold text-[#023616]">Landed Summary</h2>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#717970]">
                    {cart.currency || 'NGN'} / NAIRA
                  </span>
                </div>

                <div className="space-y-3 border-y border-slate-100 py-4 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Produce &amp; Agro-Feed Subtotal</span>
                    <span className="font-semibold text-[#191c19]">
                      {formatNgn(cart.totalAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Total Units</span>
                    <span className="font-semibold text-[#191c19]">{cart.totalItems}</span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-[#717970]">
                    TOTAL AMOUNT
                  </span>
                  <span className="font-heading text-2xl font-bold text-[#023616]">
                    {formatNgn(cart.totalAmount)}
                  </span>
                </div>

                <div className="rounded-lg bg-[#f3f4ef] p-3.5 text-xs">
                  <p className="font-semibold text-[#191c19]">Guaranteed Delivery Window</p>
                  <p className="mt-1 text-[#414941]">
                    Routing from regional Farmtry aggregation points directly to your specified
                    address.
                  </p>
                </div>

                {cart.items.length > 0 ? (
                  isGuest ? (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={handleProceedToCheckout}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#023616] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-primary cursor-pointer"
                      >
                        <span>Sign In to Pay &amp; Checkout</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <p className="text-center text-[11px] text-slate-600">
                        Your saved items carry over automatically after{' '}
                        <Link
                          to="/get-started"
                          state={{ from: { pathname: '/checkout' }, reason: 'checkout' }}
                          className="font-semibold text-brand-primary underline"
                        >
                          sign up
                        </Link>{' '}
                        or{' '}
                        <Link
                          to="/login"
                          state={{ from: { pathname: '/checkout' }, reason: 'checkout' }}
                          className="font-semibold text-brand-primary underline"
                        >
                          sign in
                        </Link>
                        .
                      </p>
                    </div>
                  ) : (
                    <Link
                      to="/checkout"
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#023616] px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-primary"
                    >
                      <span>Proceed to Checkout</span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  )
                ) : (
                  <button
                    type="button"
                    disabled
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#023616] px-5 text-sm font-semibold text-white opacity-50 cursor-not-allowed"
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#717970]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Payment &amp; Order Ledger Secured</span>
                </p>
              </div>
            </aside>
          </div>
        )}
      </main>

      <MarketplaceFooter />
    </div>
  );
}
