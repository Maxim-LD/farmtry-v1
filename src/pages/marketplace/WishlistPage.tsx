import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  Clock,
  Heart,
  MapPin,
  ShieldCheck,
  ShoppingCart,
  ThermometerSnowflake,
  Trash2,
} from 'lucide-react';
import { api, ApiClientError } from '@/lib/api';
import { formatNgn } from '@/lib/format';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { MarketplaceHeader } from '@/components/marketplace/MarketplaceHeader';
import { MarketplaceFooter } from '@/components/marketplace/MarketplaceFooter';
import fallbackProduceImg from '@/assets/marketplace/fallback-produce.png';

export function WishlistPage() {
  const { wishlistItems, toggleWishlist, refreshWishlist, addToCart } = useCart();
  const { showToast } = useToast();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isBulkLoading, setIsBulkLoading] = useState(false);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of wishlistItems) {
      const cat = item.category || 'Produce';
      map.set(cat, (map.get(cat) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [wishlistItems]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'all') return wishlistItems;
    return wishlistItems.filter((item) => (item.category || 'Produce') === selectedCategory);
  }, [wishlistItems, selectedCategory]);

  const handleRemove = async (listingId: string) => {
    setBusyId(listingId);
    try {
      const res = await toggleWishlist(listingId);
      showToast(res.message, 'info');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to remove item.';
      showToast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveToCart = async (listingId: string, title: string) => {
    setBusyId(listingId);
    try {
      await addToCart(listingId, 1);
      showToast(`${title} added to cart.`, 'success');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to move item to cart.';
      showToast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleClearWishlist = async () => {
    if (wishlistItems.length === 0) return;
    setIsBulkLoading(true);
    try {
      await Promise.all(
        wishlistItems.map((item) =>
          api.post('/buyer/wishlist/toggle', { listingId: item.id }),
        ),
      );
      await refreshWishlist();
      setSelectedCategory('all');
      showToast('Wishlist cleared.', 'info');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to clear wishlist.';
      showToast(msg, 'error');
    } finally {
      setIsBulkLoading(false);
    }
  };

  const handleMoveAllInStock = async () => {
    const inStock = wishlistItems.filter(
      (item) => item.quantityAvailable > 0 && item.status !== 'out_of_stock',
    );
    if (inStock.length === 0) {
      showToast('No in-stock items to move to cart.', 'info');
      return;
    }
    setIsBulkLoading(true);
    try {
      for (const item of inStock) {
        await addToCart(item.id, 1);
      }
      showToast(`Added ${inStock.length} in-stock item(s) to cart.`, 'success');
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : 'Unable to move all items.';
      showToast(msg, 'error');
    } finally {
      setIsBulkLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f9faf4] text-[#191c19]">
      <MarketplaceHeader />

      <main className="mx-auto max-w-[1280px] px-4 py-6 pb-20 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav className="mb-4 flex items-center gap-2 text-xs text-[#717970]">
          <Link to="/" className="hover:text-[#1e4d2b]">
            Home
          </Link>
          <span>/</span>
          <Link to="/marketplace" className="hover:text-[#1e4d2b]">
            Marketplace
          </Link>
          <span>/</span>
          <span className="font-semibold text-[#1e4d2b]">
            My Wishlist ({wishlistItems.length} Items Saved)
          </span>
        </nav>

        {/* Page Title & Bulk Action Buttons */}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-xl space-y-1.5">
            <h1 className="font-heading text-3xl font-bold text-[#023616]">Wishlist</h1>
            <p className="text-xs leading-relaxed text-[#414941] sm:text-sm">
              Keep track of seasonal harvests, farm-gate price fluctuations, and cold-chain
              dispatch schedules. Transfer products directly to your cart.
            </p>
          </div>

          <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
            <button
              type="button"
              disabled={isBulkLoading || wishlistItems.length === 0}
              onClick={() => void handleClearWishlist()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear Wishlist</span>
            </button>

            <button
              type="button"
              disabled={isBulkLoading || wishlistItems.length === 0}
              onClick={() => void handleMoveAllInStock()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#1e4d2b] px-4 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-[#023616] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Move All In-Stock to Cart</span>
            </button>
          </div>
        </div>

        {/* Filter Pills + Price Drop Alert Banner */}
        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#023616] text-white'
                  : 'border border-slate-200 bg-white text-[#414941] hover:bg-slate-50'
              }`}
            >
              All Saved ({wishlistItems.length})
            </button>
            {categoryCounts.map(([category, count]) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  selectedCategory === category
                    ? 'bg-[#023616] text-white'
                    : 'border border-slate-200 bg-white text-[#414941] hover:bg-slate-50'
                }`}
              >
                {category} ({count})
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-2 rounded-lg border border-amber-200/80 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900">
            <Bell className="h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>SMS &amp; WhatsApp Price Drop alerts active</span>
          </div>
        </div>

        {/* Main 12-Col Content */}
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left 8 Cols: Saved Items */}
          <div className="space-y-4 lg:col-span-8">
            {filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-12 text-center shadow-2xs">
                <Heart className="h-10 w-10 text-slate-300" />
                <h2 className="font-heading text-lg font-semibold text-slate-900">
                  {wishlistItems.length === 0
                    ? 'Your wishlist is empty'
                    : 'No saved items in this category'}
                </h2>
                <p className="max-w-sm text-xs text-slate-500">
                  Tap the heart icon on any Marketplace produce or farm-waste listing to save it for
                  quick restocking.
                </p>
                <Link
                  to="/"
                  className="mt-2 rounded-lg bg-[#1e4d2b] px-5 py-2.5 text-xs font-semibold text-white"
                >
                  Browse Marketplace
                </Link>
              </div>
            ) : (
              filteredItems.map((item) => {
                const outOfStock = item.quantityAvailable <= 0 || item.status === 'out_of_stock';
                const isBusy = busyId === item.id;

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-2xs sm:p-5"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row">
                      {/* Image */}
                      <Link
                        to={`/marketplace/${item.id}`}
                        className="relative shrink-0 overflow-hidden rounded-xl bg-slate-100"
                      >
                        <img
                          src={item.photoUrls?.[0] || fallbackProduceImg}
                          alt={item.title}
                          onError={(e) => {
                            e.currentTarget.src = fallbackProduceImg;
                          }}
                          className="h-44 w-full object-cover sm:h-48 sm:w-44"
                        />
                        <span className="absolute top-2.5 left-2.5 rounded bg-[#1e4d2b] px-2 py-0.5 text-[10px] font-bold text-white">
                          Grade A
                        </span>
                      </Link>

                      {/* Details */}
                      <div className="flex flex-1 flex-col justify-between gap-3">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-wide text-[#717970]">
                              {item.category} &bull; LOT #{item.id.slice(-8).toUpperCase()}
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleRemove(item.id)}
                              aria-label="Remove from wishlist"
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <Link
                            to={`/marketplace/${item.id}`}
                            className="block font-heading text-lg font-bold leading-snug text-[#191c19] hover:text-[#1e4d2b]"
                          >
                            {item.title}
                          </Link>

                          {/* Logistics Strip */}
                          <div className="grid grid-cols-1 gap-2 rounded-xl bg-[#f3f4ef] p-3 text-xs sm:grid-cols-2">
                            <div className="flex items-center gap-2">
                              <MapPin className="h-4 w-4 shrink-0 text-[#1e4d2b]" />
                              <div>
                                <span className="block text-[10px] text-[#717970]">Origin Hub</span>
                                <span className="font-semibold text-[#191c19]">
                                  {item.locationZone || 'Regional Hub'}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Clock className="h-4 w-4 shrink-0 text-[#1e4d2b]" />
                              <div>
                                <span className="block text-[10px] text-[#717970]">
                                  Fulfillment SLA
                                </span>
                                <span className="font-semibold text-[#1e4d2b]">
                                  18–24h Regional Dispatch
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Price & Move to Cart */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="space-y-1">
                            <div className="flex items-baseline gap-1.5">
                              <span className="font-heading text-2xl font-bold text-[#191c19]">
                                {formatNgn(item.pricePerUnit)}
                              </span>
                              <span className="text-xs text-[#717970]">/ {item.unit}</span>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                outOfStock
                                  ? 'bg-red-50 text-red-700'
                                  : 'bg-[#eaf3eb] text-[#1e4d2b]'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  outOfStock ? 'bg-red-600' : 'bg-[#63af32]'
                                }`}
                              />
                              {outOfStock
                                ? 'Out of Stock'
                                : `In Stock (${item.quantityAvailable} ${item.unit}s)`}
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={isBusy || outOfStock}
                            onClick={() => void handleMoveToCart(item.id, item.title)}
                            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#023616] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1e4d2b] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                          >
                            <ShoppingCart className="h-3.5 w-3.5" />
                            <span>{outOfStock ? 'Out of Stock' : 'Move to Cart'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>

          {/* Right 4 Cols: Farmtry Guarantee Card */}
          <aside className="lg:col-span-4">
            <div className="sticky top-6 space-y-5 rounded-2xl border border-slate-200/70 bg-white p-6 shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#eaf3eb] text-[#1e4d2b]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-heading text-base font-bold text-[#023616]">
                    Farmtry Guarantee
                  </h2>
                  <p className="text-[11px] text-[#717970]">Institutional Sourcing Security</p>
                </div>
              </div>

              <div className="space-y-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1e4d2b]" />
                  <div>
                    <p className="font-semibold text-[#191c19]">100% Spoilage Replacement</p>
                    <p className="mt-0.5 leading-relaxed text-[#414941]">
                      Full claim compensation if produce does not pass agreed grading upon hub or
                      dock delivery.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1e4d2b]" />
                  <div>
                    <p className="font-semibold text-[#191c19]">Transparent Transaction</p>
                    <p className="mt-0.5 leading-relaxed text-[#414941]">
                      Funds are only remitted to the aggregator after weight and moisture validation
                      receipt.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <ThermometerSnowflake className="mt-0.5 h-4 w-4 shrink-0 text-[#1e4d2b]" />
                  <div>
                    <p className="font-semibold text-[#191c19]">Cold-Chain Temperature Log</p>
                    <p className="mt-0.5 leading-relaxed text-[#414941]">
                      Real-time GPS reefer truck sensors track perishable lots directly into major
                      processing hubs.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <MarketplaceFooter />
    </div>
  );
}
