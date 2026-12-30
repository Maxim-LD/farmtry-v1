import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Heart,
  MapPin,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { formatNgn } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { Spinner } from '@/components/ui/Spinner';
import { MarketplaceHeader } from '@/components/marketplace/MarketplaceHeader';
import { MarketplaceFooter } from '@/components/marketplace/MarketplaceFooter';
import fallbackProduceImg from '@/assets/marketplace/fallback-produce.png';
import fallbackWasteImg from '@/assets/marketplace/fallback-waste.png';
import type { Listing } from '@/types/api';

type DetailTab = 'description' | 'specs' | 'shipping';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart, toggleWishlist, wishlistIds } = useCart();
  const { showToast } = useToast();

  const [listing, setListing] = useState<Listing | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<DetailTab>('description');
  const [isUpdatingCart, setIsUpdatingCart] = useState(false);

  const loadListing = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.get<Listing>(`/marketplace/listings/${id}`);
      setListing(res.data);
      setQuantity(Math.max(1, res.data?.minOrderQuantity || 1));
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Could not load listing details.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadListing();
  }, [loadListing]);

  const ensureCanCheckout = () => {
    if (!user) {
      showToast('Sign in or create an account to complete payment for your items.', 'info');
      navigate('/login', {
        state: { from: { pathname: '/checkout' }, reason: 'checkout' },
      });
      return false;
    }
    if (user.role !== 'BUYER' && user.role !== 'CONSUMER') {
      showToast('Only Buyer or Consumer accounts can place orders.', 'error');
      return false;
    }
    return true;
  };

  const handleAddToCart = async (goToCheckout: boolean) => {
    if (!listing) return;
    setIsUpdatingCart(true);
    try {
      await addToCart(listing.id, quantity, listing);
      if (goToCheckout) {
        if (!ensureCanCheckout()) return;
        navigate('/checkout');
      } else {
        showToast(`${quantity} × ${listing.title} added to cart.`, 'success');
      }
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Could not update cart.';
      showToast(msg, 'error');
    } finally {
      setIsUpdatingCart(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!listing) return;
    try {
      const result = await toggleWishlist(listing.id, listing);
      showToast(result.message, 'success');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to update wishlist.';
      showToast(msg, 'error');
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('Listing link copied to clipboard.', 'success');
    } catch {
      showToast('Copy the URL from your browser address bar to share.', 'info');
    }
  };

  const isWaste = listing?.pipeline === 'waste';
  const fallbackImg = isWaste ? fallbackWasteImg : fallbackProduceImg;
  const primaryImage = listing?.photoUrls?.[0] || fallbackImg;
  const isSaved = listing ? wishlistIds.has(listing.id) : false;
  const outOfStock = !listing || listing.quantityAvailable <= 0 || listing.status === 'out_of_stock';
  const lineTotal = (listing?.pricePerUnit ?? 0) * quantity;

  return (
    <div className="min-h-screen bg-[#faf7f3] text-[#191c19]">
      <MarketplaceHeader />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="flex min-h-[420px] items-center justify-center">
            <Spinner size="lg" label="Loading listing details..." />
          </div>
        ) : errorMessage || !listing ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center shadow-xs">
            <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
            <h1 className="mt-3 font-heading text-xl font-semibold text-slate-900">
              Listing Unavailable
            </h1>
            <p className="mt-1 text-sm text-slate-600">{errorMessage || 'Listing not found.'}</p>
            <Link
              to="/"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Marketplace</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-8 pb-12">
            {/* Breadcrumb */}
            <nav className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
              <Link to="/" className="hover:text-brand-primary">
                Marketplace
              </Link>
              <span>/</span>
              <Link to={`/?pipeline=${listing.pipeline}`} className="hover:text-brand-primary">
                {isWaste ? 'Farm Waste' : 'Fresh Produce'}
              </Link>
              <span>/</span>
              <span>{listing.category}</span>
              <span>/</span>
              <span className="font-bold text-gray-900">{listing.title}</span>
            </nav>

            {/* Main 12-Col Layout */}
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Left 5 Cols: Image & Quality Guarantee */}
              <div className="space-y-4 lg:col-span-5">
                <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs">
                  <div className="relative overflow-hidden rounded-xl border border-gray-100 bg-gray-50">
                    <img
                      src={primaryImage}
                      alt={listing.title}
                      onError={(e) => {
                        e.currentTarget.src = fallbackImg;
                      }}
                      className="h-[340px] w-full object-cover sm:h-[420px]"
                    />
                    <span className="absolute top-3 right-3 rounded bg-white/90 px-2 py-0.5 text-xs font-bold tracking-wider text-emerald-700 shadow-xs backdrop-blur-xs">
                      Farmtry
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-emerald-950">
                      100% Quality &amp; Spoilage Guarantee
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-800">
                      Full refund or instant re-delivery if any consignment does not meet verified
                      grade standards upon offloading.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right 7 Cols: Info, Pricing, Actions, SLA */}
              <div className="space-y-5 lg:col-span-7">
                <div className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
                  <div className="space-y-2">
                    <h1 className="font-heading text-2xl font-bold leading-snug text-gray-900 sm:text-[28px]">
                      {listing.title}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded bg-gray-100 px-2 py-0.5 text-gray-700">
                        {isWaste ? 'Agro-Waste Recovery' : 'Direct Farm Produce'}
                      </span>
                      <span className="text-gray-400">&bull;</span>
                      <span className="font-mono text-gray-500">
                        Lot: {listing.id.slice(-8).toUpperCase()}
                      </span>
                      <span className="text-gray-400">&bull;</span>
                      <span className="font-semibold text-emerald-700">
                        {listing.condition ? `Grade ${listing.condition}` : 'Aggregator Verified'}
                      </span>
                    </div>
                  </div>

                  <p className="text-sm leading-relaxed text-gray-600">{listing.description}</p>

                  {/* Metadata Spec Grid */}
                  <div className="grid grid-cols-2 gap-4 rounded-xl border border-gray-100 bg-gray-50/70 p-4 text-xs sm:grid-cols-3">
                    <div>
                      <span className="block text-gray-400">Origin / Hub</span>
                      <span className="mt-0.5 inline-flex items-center gap-1 font-semibold text-gray-900">
                        <MapPin className="h-3.5 w-3.5 text-brand-primary" />
                        {listing.locationZone}
                      </span>
                    </div>
                    <div>
                      <span className="block text-gray-400">Category</span>
                      <span className="mt-0.5 block font-semibold text-gray-900">
                        {listing.category}
                      </span>
                    </div>
                    <div>
                      <span className="block text-gray-400">Minimum Order</span>
                      <span className="mt-0.5 block font-semibold text-gray-900">
                        {listing.minOrderQuantity} {listing.unit}
                      </span>
                    </div>
                    {listing.moistureLevelPercent !== undefined && (
                      <div>
                        <span className="block text-gray-400">Moisture Level</span>
                        <span className="mt-0.5 block font-semibold text-gray-900">
                          {listing.moistureLevelPercent}%
                        </span>
                      </div>
                    )}
                    <div className="col-span-2">
                      <span className="block text-gray-400">Availability</span>
                      <span
                        className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          outOfStock
                            ? 'bg-red-100 text-red-700'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {outOfStock
                          ? 'Out of stock'
                          : `In stock (${listing.quantityAvailable} ${listing.unit}s available)`}
                      </span>
                    </div>
                  </div>

                  {/* Price */}
                  <div className="flex flex-wrap items-baseline gap-2 border-t border-gray-100 pt-4">
                    <span className="font-heading text-3xl font-bold text-gray-900">
                      {formatNgn(listing.pricePerUnit)}
                    </span>
                    <span className="text-xs text-gray-500">per {listing.unit}</span>
                  </div>

                  {/* Quantity + CTA Row */}
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="inline-flex h-11 items-center rounded-xl border border-gray-300 bg-white">
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((q) => Math.max(listing.minOrderQuantity || 1, q - 1))
                        }
                        aria-label="Decrease quantity"
                        className="px-3 text-gray-600 hover:text-gray-900 cursor-pointer"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="min-w-10 text-center text-sm font-semibold">{quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((q) => Math.min(listing.quantityAvailable || 9999, q + 1))
                        }
                        aria-label="Increase quantity"
                        className="px-3 text-gray-600 hover:text-gray-900 cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isUpdatingCart || outOfStock}
                      onClick={() => void handleAddToCart(false)}
                      className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-primary px-5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#163e26] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      <ShoppingCart className="h-4 w-4" />
                      <span>{outOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isUpdatingCart || outOfStock}
                      onClick={() => void handleAddToCart(true)}
                      className="inline-flex h-11 items-center justify-center rounded-xl border border-gray-300 bg-white px-5 text-sm font-semibold text-gray-800 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      Buy now
                    </button>
                  </div>

                  {/* Wishlist + Share Row */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3 text-xs text-gray-600">
                    <button
                      type="button"
                      onClick={() => void handleToggleWishlist()}
                      className={`inline-flex items-center gap-1.5 font-medium hover:text-brand-primary cursor-pointer ${
                        isSaved ? 'text-red-600' : ''
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                      <span>{isSaved ? 'Saved in Wishlist' : 'Add to Wishlist'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleShare()}
                      className="inline-flex items-center gap-1.5 font-medium hover:text-brand-primary cursor-pointer"
                    >
                      <Share2 className="h-4 w-4" />
                      <span>Copy Share Link</span>
                    </button>
                  </div>
                </div>

                {/* Delivery SLA Card */}
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-gray-900">
                      <Truck className="h-4 w-4 text-brand-primary" />
                      <span>{isWaste ? '24-Hour Bulk Dispatch SLA' : '18-Hour Fresh Delivery SLA'}</span>
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                      Active Logistics
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-gray-50 p-3 text-xs">
                      <span className="block text-gray-400">Next Departure Window</span>
                      <span className="mt-0.5 block font-semibold text-gray-900">
                        Same-Day Regional Hub
                      </span>
                    </div>
                    <div className="rounded-xl bg-gray-50 p-3 text-xs">
                      <span className="block text-gray-400">Estimated Arrival</span>
                      <span className="mt-0.5 block font-semibold text-gray-900">
                        Within 18–24 Hours
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Price Breakdown */}
                <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-2xs">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                    Price Breakdown
                  </h2>
                  <div className="mt-3 space-y-2 text-xs text-gray-600">
                    <div className="flex items-center justify-between">
                      <span>
                        Unit Price ({quantity} &times; {formatNgn(listing.pricePerUnit)} /{' '}
                        {listing.unit})
                      </span>
                      <span className="font-semibold text-gray-900">{formatNgn(lineTotal)}</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-gray-100 pt-2 text-sm font-bold text-gray-900">
                      <span>Estimated Subtotal</span>
                      <span className="text-brand-primary">{formatNgn(lineTotal)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Tabs Card */}
            <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xs">
              <div className="flex flex-wrap gap-6 border-b border-gray-200 text-sm">
                <button
                  type="button"
                  onClick={() => setActiveTab('description')}
                  className={`pb-3 font-semibold transition-colors cursor-pointer ${
                    activeTab === 'description'
                      ? 'border-b-2 border-brand-primary text-brand-primary'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Product Description
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('specs')}
                  className={`pb-3 font-semibold transition-colors cursor-pointer ${
                    activeTab === 'specs'
                      ? 'border-b-2 border-brand-primary text-brand-primary'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Highlights &amp; Specifications
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('shipping')}
                  className={`pb-3 font-semibold transition-colors cursor-pointer ${
                    activeTab === 'shipping'
                      ? 'border-b-2 border-brand-primary text-brand-primary'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Shipping &amp; Spoilage Guarantee
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-6 text-xs leading-relaxed text-gray-600 md:grid-cols-3">
                {activeTab === 'description' && (
                  <>
                    <div className="space-y-2">
                      <h3 className="font-bold uppercase tracking-wide text-gray-900">
                        FRESHNESS &amp; SOURCING
                      </h3>
                      <p>{listing.description}</p>
                      <p className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Zone: {listing.locationZone}
                      </p>
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-bold uppercase tracking-wide text-gray-900">
                        UNIT &amp; QUANTITY
                      </h3>
                      <p>
                        Sold per <strong>{listing.unit}</strong> with a minimum order of{' '}
                        <strong>
                          {listing.minOrderQuantity} {listing.unit}
                        </strong>
                        .
                      </p>
                      <p>
                        Available stock: {listing.quantityAvailable} {listing.unit}s.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-bold uppercase tracking-wide text-gray-900">
                        BUYER PROTECTION
                      </h3>
                      <p>
                        Every consignment is covered by Farmtry&apos;s Spoilage Guarantee and QR
                        pickup verification.
                      </p>
                      <div className="rounded-lg bg-gray-50 p-3 font-medium text-gray-800">
                        Need custom bulk volume? Call +234 809 409 1115
                      </div>
                    </div>
                  </>
                )}

                {activeTab === 'specs' && (
                  <>
                    <div className="space-y-1.5">
                      <h3 className="font-bold uppercase tracking-wide text-gray-900">
                        VERIFICATION DATA
                      </h3>
                      <p>Pipeline: {isWaste ? 'Agricultural Waste' : 'Fresh Produce'}</p>
                      <p>Condition: {listing.condition || 'Verified'}</p>
                      {listing.moistureLevelPercent !== undefined && (
                        <p>Moisture Index: {listing.moistureLevelPercent}%</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-bold uppercase tracking-wide text-gray-900">
                        TRACEABILITY &amp; GPS
                      </h3>
                      <p>Source Log Ref: {listing.sourceLogId || 'Marketplace Direct'}</p>
                      <p>
                        GPS:{' '}
                        {listing.latitude !== undefined && listing.longitude !== undefined
                          ? `${listing.latitude.toFixed(4)}, ${listing.longitude.toFixed(4)}`
                          : 'Regional Hub Verified'}
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-bold uppercase tracking-wide text-gray-900">
                        CERTIFICATES
                      </h3>
                      <p>
                        {listing.certificates?.length
                          ? listing.certificates.join(', ')
                          : 'Aggregator Field Quality Inspected'}
                      </p>
                    </div>
                  </>
                )}

                {activeTab === 'shipping' && (
                  <>
                    <div className="space-y-1.5">
                      <h3 className="font-bold uppercase tracking-wide text-gray-900">
                        DISPATCH WINDOWS
                      </h3>
                      <p>
                        Orders confirmed before 2:00 PM WAT qualify for same-day hub consolidation
                        and next-morning arrival.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-bold uppercase tracking-wide text-gray-900">
                        QR PICKUP VERIFICATION
                      </h3>
                      <p>
                        Upon delivery or pickup, scan the aggregator QR collection ticket in your
                        Buyer Portal to finalize settlement.
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-bold uppercase tracking-wide text-gray-900">
                        DISPUTE &amp; REFUND SLA
                      </h3>
                      <p>
                        Any weight discrepancy or spoilage can be flagged immediately via Buyer
                        Disputes for fast admin resolution.
                      </p>
                    </div>
                  </>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      <MarketplaceFooter />
    </div>
  );
}
