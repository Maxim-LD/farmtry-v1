import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  CreditCard,
  FlaskConical,
  MapPin,
  MessageSquare,
  Share2,
  ShoppingCart,
  UserCheck,
  Zap,
} from 'lucide-react';
import { OrderPaymentModal } from '@/components/orders/OrderPaymentModal';
import { api, getSoftErrorMessage } from '@/lib/api';
import {
  calculatePlatformFee,
  DEFAULT_PLATFORM_FEE_PERCENT,
  formatNgn,
} from '@/lib/format';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { Spinner } from '@/components/ui/Spinner';
import fallbackProduceImg from '@/assets/marketplace/fallback-produce.png';
import fallbackWasteImg from '@/assets/marketplace/fallback-waste.png';
import type { BuyerProfile, Listing, Order } from '@/types/api';

export function BuyerListingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { wishlistIds, toggleWishlist, addToCart } = useCart();
  const { showToast } = useToast();

  const [listing, setListing] = useState<Listing | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);

  const [orderQty, setOrderQty] = useState(1);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [isOrdering, setIsOrdering] = useState(false);
  const [isAddingCart, setIsAddingCart] = useState(false);
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);

  const loadListing = () => {
    if (!id) return;
    setIsLoading(true);
    setErrorMessage(null);
    api
      .get<Listing>(`/marketplace/listings/${id}`)
      .then((res) => {
        setListing(res.data);
        setPhotoIndex(0);
        const minQty = Math.max(1, res.data?.minOrderQuantity || 1);
        setOrderQty(Math.min(minQty, Math.max(1, res.data?.quantityAvailable || 1)));
      })
      .catch((err) => {
        setErrorMessage(getSoftErrorMessage(err, 'Unable to load listing details.'));
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadListing();
    api
      .get<BuyerProfile>('/buyer/profile')
      .then((res) => {
        const addr = res.data?.address;
        if (addr && addr !== 'Not specified') {
          setDeliveryAddress(addr);
        } else if (res.data?.zone) {
          setDeliveryAddress(`${res.data.organizationName || 'Warehouse'}, ${res.data.zone}`);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleToggleSave = async () => {
    if (!listing) return;
    try {
      const res = await toggleWishlist(listing.id);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to save listing.'), 'error');
    }
  };

  const handlePlaceOrderAndPay = async () => {
    if (!listing) return;
    if (listing.quantityAvailable <= 0) {
      showToast('This batch is currently sold out.', 'error');
      return;
    }
    if (!Number.isFinite(orderQty) || orderQty < 1 || orderQty > listing.quantityAvailable) {
      showToast(`Enter a quantity between 1 and ${listing.quantityAvailable} ${listing.unit}.`, 'error');
      return;
    }
    if (deliveryAddress.trim().length < 5) {
      showToast('Enter a valid delivery address (min 5 characters).', 'error');
      return;
    }

    setIsOrdering(true);
    try {
      const res = await api.post<Order>('/buyer/orders', {
        deliveryAddress: deliveryAddress.trim(),
        items: [{ listingId: listing.id, quantity: Math.round(orderQty) }],
      });
      setPaymentOrder(res.data);
      loadListing();
      showToast('Order created! Complete escrow payment below.', 'success');
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to place order right now.'), 'error');
    } finally {
      setIsOrdering(false);
    }
  };

  const handleAddToCart = async () => {
    if (!listing) return;
    setIsAddingCart(true);
    try {
      await addToCart(listing.id, Math.max(1, Math.round(orderQty)));
      showToast(`${listing.title} added to cart.`, 'success');
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to add item to cart.'), 'error');
    } finally {
      setIsAddingCart(false);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Listing link copied.', 'success');
    } catch {
      showToast('Copy the URL from your browser address bar.', 'info');
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[360px] items-center justify-center">
        <Spinner size="lg" label="Loading listing details..." />
      </div>
    );
  }

  if (errorMessage || !listing) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-8 text-center">
        <AlertCircle className="mx-auto h-9 w-9 text-red-500" />
        <p className="mt-2 font-heading text-base font-bold text-slate-900">Listing Not Found</p>
        <p className="mt-1 text-xs text-slate-500">{errorMessage}</p>
        <Link
          to="/buyer/listings"
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1e4d2b] px-4 py-2 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Listings</span>
        </Link>
      </div>
    );
  }

  const isWaste = listing.pipeline === 'waste';
  const fallbackImg = isWaste ? fallbackWasteImg : fallbackProduceImg;
  const photos = listing.photoUrls?.length ? listing.photoUrls : [fallbackImg];
  const activePhoto = photos[photoIndex] || fallbackImg;
  const isSaved = wishlistIds.has(listing.id);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <Link
          to="/buyer/listings"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800 hover:text-[#1e4d2b]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Listing Details</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleSave()}
            aria-label={isSaved ? 'Remove from saved' : 'Save listing'}
            className={`rounded-lg p-2 transition-colors cursor-pointer ${
              isSaved ? 'bg-brand-light text-[#1e4d2b]' : 'text-slate-500 hover:bg-white'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Share listing"
            className="rounded-lg p-2 text-slate-500 hover:bg-white cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Main Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
        <div className="relative bg-slate-100">
          <img
            src={activePhoto}
            alt={listing.title}
            onError={(e) => {
              e.currentTarget.src = fallbackImg;
            }}
            className="h-72 w-full object-cover sm:h-96"
          />
          {photos.length > 1 && (
            <button
              type="button"
              onClick={() => setPhotoIndex((i) => (i + 1) % photos.length)}
              className="absolute right-4 bottom-4 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white cursor-pointer"
            >
              {photoIndex + 1}/{photos.length}
            </button>
          )}
          {photos.length === 1 && (
            <span className="absolute right-4 bottom-4 rounded-full bg-black/70 px-3 py-1 text-xs font-semibold text-white">
              1/1
            </span>
          )}
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-2xl font-bold text-slate-900">{listing.title}</h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    isWaste ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {isWaste ? 'Agri-Waste' : 'Fresh Produce'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {listing.category} &bull; {listing.condition || 'Verified'}
              </p>
            </div>

            <div className="text-right">
              <p className="font-heading text-2xl font-bold text-slate-900">
                {formatNgn(listing.pricePerUnit)}
              </p>
              <p className="text-xs text-slate-500">
                {listing.quantityAvailable} {listing.unit}s available
              </p>
            </div>
          </div>

          {/* Metadata 2-Col */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl border border-slate-200/80 p-3.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <MapPin className="h-4 w-4" />
              </span>
              <div className="text-xs">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  LOCATION
                </span>
                <span className="font-semibold text-slate-900">{listing.locationZone}</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3.5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <UserCheck className="h-4 w-4" />
                </span>
                <div className="text-xs">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    SUPPLIER
                  </span>
                  <span className="font-semibold text-slate-900">Aggregator Verified</span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" />
                Verified
              </span>
            </div>
          </div>

          {/* Quality Chips */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              QUALITY DETAILS
            </p>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1 font-medium text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {listing.condition || 'Good Quality'}
              </span>
              {listing.moistureLevelPercent !== undefined && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1 font-medium text-emerald-800">
                  <FlaskConical className="h-3.5 w-3.5" />
                  Moisture {listing.moistureLevelPercent}%
                </span>
              )}
              {listing.certificates?.map((cert) => (
                <span
                  key={cert}
                  className="rounded-lg bg-slate-100 px-3 py-1 font-medium text-slate-700"
                >
                  {cert}
                </span>
              ))}
            </div>
          </div>

          {/* Description */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              DESCRIPTION
            </p>
            <p className="text-sm leading-relaxed text-slate-600">{listing.description}</p>
          </div>

          {/* Corporate Bulk Order & Escrow Payment */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-[#F9FAF6] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#0f2a1a]">
                  Order Directly from Verified Batch
                </p>
                <p className="text-[11px] text-slate-500">
                  Stock deducts atomically across all FarmTry channels upon order confirmation.
                </p>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#1e4d2b] border border-slate-200">
                {listing.quantityAvailable} {listing.unit} remaining
              </span>
            </div>

            {listing.quantityAvailable > 0 ? (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label htmlFor="buyer-qty" className="block text-xs font-semibold text-slate-700">
                      Order Quantity ({listing.unit})
                    </label>
                    <input
                      id="buyer-qty"
                      type="number"
                      min={1}
                      max={listing.quantityAvailable}
                      value={orderQty}
                      onChange={(e) => setOrderQty(Math.max(1, Number(e.target.value) || 1))}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-[#1e4d2b] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="buyer-addr" className="block text-xs font-semibold text-slate-700">
                      Delivery Address *
                    </label>
                    <input
                      id="buyer-addr"
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Factory / Warehouse delivery address"
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[#1e4d2b] focus:outline-none"
                    />
                  </div>
                </div>

                {(() => {
                  const sub = listing.pricePerUnit * Math.max(1, orderQty);
                  const fee = calculatePlatformFee(sub);
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-4 py-3 text-xs border border-slate-200/80">
                      <div className="space-y-0.5 text-slate-600">
                        <p>Subtotal: <strong className="text-slate-900">{formatNgn(sub)}</strong></p>
                        <p>Service &amp; Escrow Fee ({DEFAULT_PLATFORM_FEE_PERCENT}%): <strong className="text-slate-900">{formatNgn(fee)}</strong></p>
                      </div>
                      <div className="text-right">
                        <span className="block text-[10px] font-semibold uppercase text-slate-400">Total Escrow Due</span>
                        <span className="font-heading text-lg font-bold text-[#164225]">{formatNgn(sub + fee)}</span>
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={isAddingCart || isOrdering}
                    onClick={() => void handleAddToCart()}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                  >
                    <ShoppingCart className="h-4 w-4" />
                    <span>{isAddingCart ? 'Adding...' : 'Add to Cart'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isOrdering}
                    onClick={() => void handlePlaceOrderAndPay()}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#164225] px-4 text-xs font-semibold text-white hover:bg-[#0f2a1a] disabled:opacity-50 cursor-pointer"
                  >
                    <CreditCard className="h-4 w-4" />
                    <span>{isOrdering ? 'Placing Order...' : 'Place Order & Pay Now'}</span>
                  </button>
                </div>
              </>
            ) : (
              <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
                This batch has sold out. Check your automated matches or browse other active listings.
              </p>
            )}
          </div>

          {/* Match Callout */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-[#f0fdf4] p-4">
            <div>
              <p className="text-xs font-bold text-[#0f2a1a]">
                &bull; Match with this supply pipeline
              </p>
              <p className="mt-0.5 text-xs text-emerald-800">
                Review automated buyer matches aligned with your procurement zone.
              </p>
            </div>
            <Link
              to="/buyer/matches"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#164225] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f2a1a]"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>View Match Details</span>
            </Link>
          </div>

          {/* Bottom Buttons (Contact Supplier kept exact & non-clickable per user request) */}
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void handleToggleSave()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current text-[#1e4d2b]' : ''}`} />
              <span>{isSaved ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              disabled
              aria-disabled="true"
              title="Direct messaging coming soon"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#1e4d2b] px-4 text-xs font-semibold text-white opacity-75 cursor-not-allowed"
            >
              <MessageSquare className="h-4 w-4" />
              <span>Contact Supplier</span>
            </button>
          </div>
        </div>
      </div>

      <OrderPaymentModal
        isOpen={Boolean(paymentOrder)}
        onClose={() => setPaymentOrder(null)}
        order={paymentOrder}
        onPaid={() => {
          setPaymentOrder(null);
          navigate('/buyer/orders');
        }}
      />
    </div>
  );
}
