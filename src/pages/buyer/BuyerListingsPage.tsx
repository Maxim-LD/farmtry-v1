import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Bookmark, MapPin, Package, SlidersHorizontal, Sparkles, Star, X } from 'lucide-react';
import { api, getSoftErrorMessage } from '@/lib/api';
import { formatNgn } from '@/lib/format';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { Spinner } from '@/components/ui/Spinner';
import fallbackProduceImg from '@/assets/marketplace/fallback-produce.png';
import fallbackWasteImg from '@/assets/marketplace/fallback-waste.png';
import type { Listing, ListingsResponse } from '@/types/api';

type SortOption = 'newest' | 'price_asc' | 'price_desc';

export function BuyerListingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { wishlistIds, toggleWishlist } = useCart();
  const { showToast } = useToast();

  const search = searchParams.get('search') ?? '';
  const pipeline = searchParams.get('pipeline') ?? '';
  const category = searchParams.get('category') ?? '';
  const zone = searchParams.get('zone') ?? '';
  const minPrice = searchParams.get('minPrice') ?? '';
  const maxPrice = searchParams.get('maxPrice') ?? '';
  const urlMinQty = searchParams.get('minQty') ?? '';
  const urlCondition = searchParams.get('condition') ?? '';
  const featuredOnly = searchParams.get('featured') === 'true';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const limit = 10;

  const [listings, setListings] = useState<Listing[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('newest');

  // Slide-Over Filter Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draftPipeline, setDraftPipeline] = useState(pipeline);
  const [draftCategory, setDraftCategory] = useState(category);
  const [draftZone, setDraftZone] = useState(zone);
  const [draftMinPrice, setDraftMinPrice] = useState(minPrice);
  const [draftMaxPrice, setDraftMaxPrice] = useState(maxPrice);
  const [minQty, setMinQty] = useState(urlMinQty);
  const [maxQty, setMaxQty] = useState('');
  const [qualityFilter, setQualityFilter] = useState(urlCondition);
  const [draftFeatured, setDraftFeatured] = useState(featuredOnly);

  useEffect(() => {
    setDraftPipeline(pipeline);
    setDraftCategory(category);
    setDraftZone(zone);
    setDraftMinPrice(minPrice);
    setDraftMaxPrice(maxPrice);
    setMinQty(urlMinQty);
    setQualityFilter(urlCondition);
    setDraftFeatured(featuredOnly);
  }, [pipeline, category, zone, minPrice, maxPrice, urlMinQty, urlCondition, featuredOnly]);

  const fetchListings = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.get<ListingsResponse>('/marketplace/listings', {
        query: {
          search: search || undefined,
          pipeline: pipeline || undefined,
          category: category || undefined,
          zone: zone || undefined,
          minPrice: minPrice ? Number(minPrice) : undefined,
          maxPrice: maxPrice ? Number(maxPrice) : undefined,
          minQuantity: urlMinQty ? Number(urlMinQty) : undefined,
          condition: urlCondition || undefined,
          featured: featuredOnly ? true : undefined,
          page,
          limit,
        },
      });
      setListings(res.data?.listings ?? []);
      setTotal(res.data?.total ?? 0);
    } catch (err) {
      setErrorMessage(
        getSoftErrorMessage(err, 'Listings are temporarily unavailable. Please try again shortly.'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [search, pipeline, category, zone, minPrice, maxPrice, urlMinQty, urlCondition, featuredOnly, page]);

  useEffect(() => {
    void fetchListings();
  }, [fetchListings]);

  const visibleListings = useMemo(() => {
    let items = [...listings];
    if (minQty) {
      items = items.filter((i) => i.quantityAvailable >= Number(minQty));
    }
    if (maxQty) {
      items = items.filter((i) => i.quantityAvailable <= Number(maxQty));
    }
    if (qualityFilter) {
      items = items.filter((i) =>
        (i.condition || '').toLowerCase().includes(qualityFilter.toLowerCase()),
      );
    }
    if (sortBy === 'price_asc') {
      items.sort((a, b) => a.pricePerUnit - b.pricePerUnit);
    } else if (sortBy === 'price_desc') {
      items.sort((a, b) => b.pricePerUnit - a.pricePerUnit);
    }
    return items;
  }, [listings, minQty, maxQty, qualityFilter, sortBy]);

  const updateQuery = (updates: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setSearchParams(next);
  };

  const applyDrawerFilters = () => {
    updateQuery({
      pipeline: draftPipeline || undefined,
      category: draftCategory.trim() || undefined,
      zone: draftZone.trim() || undefined,
      minPrice: draftMinPrice || undefined,
      maxPrice: draftMaxPrice || undefined,
      minQty: minQty || undefined,
      condition: qualityFilter || undefined,
      featured: draftFeatured ? 'true' : undefined,
      page: undefined,
    });
    setDrawerOpen(false);
  };

  const clearAllFilters = () => {
    setDraftPipeline('');
    setDraftCategory('');
    setDraftZone('');
    setDraftMinPrice('');
    setDraftMaxPrice('');
    setMinQty('');
    setMaxQty('');
    setQualityFilter('');
    setDraftFeatured(false);
    setSearchParams({});
    setDrawerOpen(false);
  };

  const handleToggleSave = async (listingId: string) => {
    try {
      const res = await toggleWishlist(listingId);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to save listing right now.'), 'error');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-slate-900">Available Listings</h1>
          <p className="text-xs text-slate-500">{total}+ results</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Filters</span>
          </button>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 focus:border-brand-primary focus:outline-none"
            >
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>
      </div>

      {/* Pipeline Quick Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: '', label: 'All' },
          { key: 'fresh-produce', label: 'Fresh Produce' },
          { key: 'waste', label: 'Farm Waste' },
        ].map((tab) => (
          <button
            key={tab.key || 'all'}
            type="button"
            onClick={() => updateQuery({ pipeline: tab.key || undefined, page: undefined })}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              pipeline === tab.key
                ? 'bg-brand-deep text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}

        <button
          type="button"
          onClick={() => updateQuery({ featured: featuredOnly ? undefined : 'true', page: undefined })}
          className={`inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
            featuredOnly
              ? 'bg-amber-500 text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Featured</span>
        </button>

        {(search || category || zone || minPrice || maxPrice || qualityFilter || minQty || maxQty || featuredOnly) && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-2 text-xs font-semibold text-brand-primary hover:underline cursor-pointer"
          >
            Clear All
          </button>
        )}
      </div>

      {/* Listings List */}
      {isLoading ? (
        <div className="flex min-h-[280px] items-center justify-center">
          <Spinner size="lg" label="Loading verified listings..." />
        </div>
      ) : errorMessage ? (
        <div className="rounded-2xl border border-amber-200 bg-[#fffdf7] p-6 text-center text-xs text-slate-700">
          {errorMessage}
        </div>
      ) : visibleListings.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <Package className="h-10 w-10 text-slate-300" />
          <p className="font-heading text-base font-semibold text-slate-900">
            No matching verified listings found
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="rounded-lg bg-brand-primary px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visibleListings.map((listing) => {
            const isWaste = listing.pipeline === 'waste';
            const fallbackImg = isWaste ? fallbackWasteImg : fallbackProduceImg;
            const isSaved = wishlistIds.has(listing.id);

            return (
              <article
                key={listing.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-4">
                  <Link
                    to={`/buyer/listings/${listing.id}`}
                    className="shrink-0 overflow-hidden rounded-xl bg-slate-100"
                  >
                    <img
                      src={listing.photoUrls?.[0] || fallbackImg}
                      alt={listing.title}
                      onError={(e) => {
                        e.currentTarget.src = fallbackImg;
                      }}
                      className="h-24 w-28 object-cover"
                    />
                  </Link>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/buyer/listings/${listing.id}`}
                        className="font-heading text-base font-bold text-slate-900 hover:text-brand-primary"
                      >
                        {listing.title}
                      </Link>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isWaste
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {isWaste ? 'Agri-Waste' : 'Fresh Produce'}
                      </span>
                      {listing.isSponsored && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-bold text-slate-950">
                          <Sparkles className="h-3 w-3" />
                          Sponsored
                        </span>
                      )}
                      {!listing.isSponsored && listing.isFeatured && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          <Star className="h-3 w-3 fill-current" />
                          Featured
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-500">
                      {listing.category} &bull; {listing.condition || 'Verified'}
                    </p>
                    <p className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      <span>{listing.locationZone}</span>
                    </p>

                    <div className="flex items-baseline gap-2 pt-0.5">
                      <span className="font-heading text-lg font-bold text-slate-900">
                        {formatNgn(listing.pricePerUnit)}
                      </span>
                      <span className="text-xs text-slate-500">
                        {listing.quantityAvailable} {listing.unit}s available
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
                  <button
                    type="button"
                    onClick={() => void handleToggleSave(listing.id)}
                    aria-label={isSaved ? 'Remove from saved' : 'Save listing'}
                    className={`rounded-lg p-2 transition-colors cursor-pointer ${
                      isSaved ? 'text-brand-primary bg-brand-light' : 'text-slate-400 hover:bg-slate-100'
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                  </button>

                  <Link
                    to={`/buyer/listings/${listing.id}`}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-[#164225] px-4 text-xs font-semibold text-white hover:bg-brand-deep"
                  >
                    View Details
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => updateQuery({ page: String(page - 1) })}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>
          <span className="text-xs text-slate-600">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => updateQuery({ page: String(page + 1) })}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      )}

      {/* Slide-Over Filter Drawer (Aside - FilterDrawerPanel.png) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-80 max-w-[90vw] flex-col justify-between bg-white p-6 shadow-2xl overflow-y-auto">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h2 className="font-heading text-lg font-bold text-slate-900">Filters</h2>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close filters"
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Pipeline */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  WHAT ARE YOU LOOKING FOR?
                </p>
                <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftPipeline === 'fresh-produce'}
                    onChange={() =>
                      setDraftPipeline(draftPipeline === 'fresh-produce' ? '' : 'fresh-produce')
                    }
                    className="h-4 w-4 rounded border-slate-300 text-brand-deep"
                  />
                  <span>Fresh Crops</span>
                </label>
                <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftPipeline === 'waste'}
                    onChange={() => setDraftPipeline(draftPipeline === 'waste' ? '' : 'waste')}
                    className="h-4 w-4 rounded border-slate-300 text-brand-deep"
                  />
                  <span>Farm Waste</span>
                </label>
              </div>

              {/* Category */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  CROP / WASTE CATEGORY
                </label>
                <input
                  type="text"
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value)}
                  placeholder="All Categories (e.g. Maize, Cassava)"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-800 focus:border-brand-deep focus:outline-none"
                />
              </div>

              {/* State / Location */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  STATE / LOCATION
                </label>
                <input
                  type="text"
                  value={draftZone}
                  onChange={(e) => setDraftZone(e.target.value)}
                  placeholder="All Locations (e.g. Oyo, Kano)"
                  className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs text-slate-800 focus:border-brand-deep focus:outline-none"
                />
              </div>

              {/* Price Range */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  PRICE RANGE (₦)
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={draftMinPrice}
                    onChange={(e) => setDraftMinPrice(e.target.value)}
                    placeholder="Lowest"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs"
                  />
                  <span className="text-slate-400">-</span>
                  <input
                    type="number"
                    min={0}
                    value={draftMaxPrice}
                    onChange={(e) => setDraftMaxPrice(e.target.value)}
                    placeholder="Highest"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs"
                  />
                </div>
              </div>

              {/* Quantity */}
              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  QUANTITY
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={minQty}
                    onChange={(e) => setMinQty(e.target.value)}
                    placeholder="Minimum"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs"
                  />
                  <span className="text-slate-400">-</span>
                  <input
                    type="number"
                    min={0}
                    value={maxQty}
                    onChange={(e) => setMaxQty(e.target.value)}
                    placeholder="Maximum"
                    className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs"
                  />
                </div>
              </div>

              {/* Quality */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  QUALITY
                </p>
                {['Grade A', 'Grade B', 'Fresh', 'Dry'].map((q) => (
                  <label key={q} className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={qualityFilter === q}
                      onChange={() => setQualityFilter(qualityFilter === q ? '' : q)}
                      className="h-4 w-4 rounded border-slate-300 text-brand-deep"
                    />
                    <span>{q}</span>
                  </label>
                ))}
              </div>

              {/* Promoted / Featured */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  PROMOTED SUPPLY
                </p>
                <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftFeatured}
                    onChange={(e) => setDraftFeatured(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-deep"
                  />
                  <span>Featured &amp; Sponsored Only</span>
                </label>
              </div>
            </div>

            <button
              type="button"
              onClick={applyDrawerFilters}
              className="mt-6 h-11 w-full rounded-xl bg-brand-deep text-xs font-bold uppercase tracking-wider text-white hover:bg-brand-primary cursor-pointer"
            >
              SHOW RESULTS
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
