import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Heart,
  Leaf,
  MapPin,
  Package,
  RefreshCw,
  ShoppingCart,
  Sparkles,
  Star,
  Store,
  Tag,
} from 'lucide-react';
import { api, getSoftErrorMessage } from '@/lib/api';
import { formatNgn } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui/Toast';
import { MarketplaceHeader } from '@/components/marketplace/MarketplaceHeader';
import { MarketplaceFooter } from '@/components/marketplace/MarketplaceFooter';
import heroMarketImg from '@/assets/marketplace/hero-market.png';
import catVegetablesImg from '@/assets/marketplace/cat-vegetables.png';
import catGrainsImg from '@/assets/marketplace/cat-grains.png';
import catCassavaImg from '@/assets/marketplace/cat-cassava.png';
import catRiceHuskImg from '@/assets/marketplace/cat-rice-husk.png';
import catPeppersImg from '@/assets/marketplace/cat-peppers.png';
import catWatermelonImg from '@/assets/marketplace/cat-watermelon.png';
import fallbackProduceImg from '@/assets/marketplace/fallback-produce.png';
import fallbackWasteImg from '@/assets/marketplace/fallback-waste.png';
import type { Listing, ListingsResponse } from '@/types/api';

const QUICK_SEARCHES = [
  'Tomatoes',
  'Cassava Peels',
  'Yellow Maize',
  'Peppers',
  'Yam Tubers',
  'Rice Husks',
];

const HERO_PRODUCE_CAROUSEL = [
  { label: 'Fresh Vegetables', query: 'Tomatoes', image: catVegetablesImg },
  { label: 'Grains & Maize', query: 'Yellow Maize', image: catGrainsImg },
  { label: 'Cassava & Peels', query: 'Cassava', image: catCassavaImg },
  { label: 'Peppers & Spices', query: 'Peppers', image: catPeppersImg },
  { label: 'Melons & Fruits', query: 'Watermelon', image: catWatermelonImg },
  { label: 'Rice Husks', query: 'Rice Husks', image: catRiceHuskImg },
];

const FEATURE_HIGHLIGHTS = [
  {
    icon: Package,
    title: 'Product Availability',
    desc: 'Check current stock, units, and minimum quantities on each product.',
  },
  {
    icon: MapPin,
    title: 'Regional Sourcing',
    desc: 'Browse product origins and verified aggregator regional supply.',
  },
  {
    icon: ClipboardList,
    title: 'Order Records',
    desc: 'Review backend-confirmed orders and receipts inside your account.',
  },
  {
    icon: Tag,
    title: 'Current Prices',
    desc: 'Product and cart prices come directly from the catalogue service.',
  },
];

const FEATURED_CATEGORIES = [
  {
    title: 'Vegetables & Tomatoes',
    subtitle: 'Farm-Fresh Produce',
    query: 'Tomatoes',
    pipeline: 'fresh-produce',
    image: catVegetablesImg,
    badge: null,
  },
  {
    title: 'Fresh Grains & Maize',
    subtitle: 'Bulk Batches',
    query: 'Maize',
    pipeline: 'fresh-produce',
    image: catGrainsImg,
    badge: null,
  },
  {
    title: 'Cassava & Roots',
    subtitle: 'Tubers & Peels',
    query: 'Cassava',
    pipeline: '',
    image: catCassavaImg,
    badge: null,
  },
  {
    title: 'Rice Husk Waste',
    subtitle: 'Agro-Waste Recovery',
    query: 'Rice Husk',
    pipeline: 'waste',
    image: catRiceHuskImg,
    badge: 'ECO VALUE',
  },
  {
    title: 'Peppers & Spices',
    subtitle: 'Direct Harvest',
    query: 'Pepper',
    pipeline: 'fresh-produce',
    image: catPeppersImg,
    badge: null,
  },
  {
    title: 'Watermelon Fruit',
    subtitle: 'Seasonal Lots',
    query: 'Watermelon',
    pipeline: 'fresh-produce',
    image: catWatermelonImg,
    badge: null,
  },
];

const HOW_IT_WORKS = [
  {
    step: '1',
    title: 'Browse Available Products',
    desc: 'Review current listing details, prices, moisture grades, and stock before adding to your cart.',
    footer: 'Quality Grade Guaranteed',
  },
  {
    step: '2',
    title: 'Place Your Order',
    desc: 'Confirm your delivery address and submit your order. A successful order is confirmed immediately.',
    footer: 'Live Digital Waybill & QR Tracking',
  },
  {
    step: '3',
    title: 'Review Your Orders',
    desc: 'See your order status and line items from your account. Payments and delivery records stay connected.',
    footer: '100% Spoilage Refund SLA',
  },
];

const TESTIMONIALS = [
  {
    quote:
      '“We run three industrial kitchens in Ikeja. Getting 20 crates of Roma tomatoes that aren’t crushed or rotting used to be a weekly nightmare. Farmtry’s 18-hour cold dispatch completely eliminated our waste.”',
    initials: 'MT',
    name: 'Mr Taiwo',
    org: 'Head Chef, Junction Kitchen Lagos',
  },
  {
    quote:
      '“Sourcing clean, sun-dried cassava peels for our poultry feed formulation used to involve 5 middle agents in Slewemu. With Farmtry, we inspect moisture data in-app and get full trailer delivery seamlessly.”',
    initials: 'MT',
    name: 'Mr Temi',
    org: 'Feeds Mill Ltd',
  },
  {
    quote:
      '“Our cooperative buys in bulk for 12 households monthly. The savings on farm-gate yam and habanero peppers alone cut our collective food expenditure by over 30%.”',
    initials: 'MA',
    name: 'Mr Abayomi',
    org: 'Cooperative Lead',
  },
];

export function MarketplaceHomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart, toggleWishlist, wishlistIds } = useCart();
  const { showToast } = useToast();

  const search = searchParams.get('search') ?? '';
  const pipeline = searchParams.get('pipeline') ?? '';
  const featured = searchParams.get('featured') === 'true';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const limit = 12;

  const [listings, setListings] = useState<Listing[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busyListingId, setBusyListingId] = useState<string | null>(null);
  const [activeCarouselIdx, setActiveCarouselIdx] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveCarouselIdx((prev) => (prev + 1) % HERO_PRODUCE_CAROUSEL.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, []);

  const fetchListings = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await api.get<ListingsResponse>('/marketplace/listings', {
        query: {
          search: search || undefined,
          pipeline: pipeline || undefined,
          featured: featured ? true : undefined,
          page,
          limit,
        },
      });
      setListings(res.data?.listings ?? []);
      setTotal(res.data?.total ?? 0);
    } catch (err) {
      setErrorMessage(
        getSoftErrorMessage(
          err,
          "We couldn't load fresh listings right now. Please refresh or try again in a moment.",
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, [search, pipeline, featured, page]);

  useEffect(() => {
    void fetchListings();
  }, [fetchListings]);

  const updateFilters = (next: {
    search?: string;
    pipeline?: string;
    featured?: boolean;
    page?: number;
  }) => {
    const params = new URLSearchParams(searchParams);
    if (next.search !== undefined) {
      if (next.search) params.set('search', next.search);
      else params.delete('search');
    }
    if (next.pipeline !== undefined) {
      if (next.pipeline) params.set('pipeline', next.pipeline);
      else params.delete('pipeline');
    }
    if (next.featured !== undefined) {
      if (next.featured) params.set('featured', 'true');
      else params.delete('featured');
    }
    if (next.page !== undefined && next.page > 1) {
      params.set('page', String(next.page));
    } else {
      params.delete('page');
    }
    setSearchParams(params);
  };

  const scrollToListings = () => {
    document.getElementById('listings')?.scrollIntoView({ behavior: 'smooth' });
  };

  const ensureCanCheckout = (actionLabel: string): boolean => {
    if (!user) {
      showToast(`Please sign in or create an account to ${actionLabel}.`, 'info');
      navigate('/login', {
        state: { from: { pathname: '/checkout' }, reason: 'checkout' },
      });
      return false;
    }
    if (user.role !== 'BUYER' && user.role !== 'CONSUMER') {
      showToast('Switch to a Buyer or Consumer account to place marketplace orders.', 'error');
      return false;
    }
    return true;
  };

  const handleAddToCart = async (listing: Listing, goToCheckout = false) => {
    setBusyListingId(listing.id);
    try {
      await addToCart(listing.id, Math.max(1, listing.minOrderQuantity || 1), listing);
      if (goToCheckout) {
        if (!ensureCanCheckout('complete payment for your order')) return;
        navigate('/checkout');
      } else {
        showToast(`${listing.title} added to cart.`, 'success');
      }
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to update cart right now.'), 'error');
    } finally {
      setBusyListingId(null);
    }
  };

  const handleToggleWishlist = async (listing: Listing) => {
    try {
      const result = await toggleWishlist(listing.id, listing);
      showToast(result.message, 'success');
    } catch (err) {
      showToast(getSoftErrorMessage(err, 'Unable to update wishlist right now.'), 'error');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="min-h-screen bg-[#faf7f3] text-[#191c19]">
      <MarketplaceHeader
        initialSearch={search}
        onSearch={(q) => {
          updateFilters({ search: q, page: 1 });
          scrollToListings();
        }}
      />

      {/* Pipeline Navigation Strip */}
      <div className="border-b border-slate-200/70 bg-white/80 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-4 py-2.5 sm:flex-wrap sm:px-6 sm:py-3 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <button
              type="button"
              onClick={() => updateFilters({ pipeline: '', page: 1 })}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:px-3.5 sm:py-2 cursor-pointer ${
                !pipeline
                  ? 'bg-[#1e4d2b] text-white'
                  : 'bg-[#f3f4ef] text-[#414941] hover:bg-slate-200/80'
              }`}
            >
              <Store className="h-3.5 w-3.5" />
              <span>All Categories</span>
            </button>
            <button
              type="button"
              onClick={() => updateFilters({ pipeline: 'fresh-produce', page: 1 })}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:px-3.5 sm:py-2 cursor-pointer ${
                pipeline === 'fresh-produce'
                  ? 'bg-[#1e4d2b] text-white'
                  : 'bg-[#f3f4ef] text-[#414941] hover:bg-slate-200/80'
              }`}
            >
              <span>Fresh Produce</span>
            </button>
            <button
              type="button"
              onClick={() => updateFilters({ pipeline: 'waste', page: 1 })}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:px-3.5 sm:py-2 cursor-pointer ${
                pipeline === 'waste'
                  ? 'bg-[#1e4d2b] text-white'
                  : 'bg-[#f3f4ef] text-[#414941] hover:bg-slate-200/80'
              }`}
            >
              <Leaf className="h-3.5 w-3.5 text-[#63af32]" />
              <span>Farm Waste Byproducts</span>
            </button>
            <button
              type="button"
              onClick={() => updateFilters({ featured: !featured, page: 1 })}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors sm:px-3.5 sm:py-2 cursor-pointer ${
                featured
                  ? 'bg-amber-500 text-white'
                  : 'bg-[#f3f4ef] text-[#414941] hover:bg-slate-200/80'
              }`}
            >
              <Sparkles className={`h-3.5 w-3.5 ${featured ? 'text-white' : 'text-amber-500'}`} />
              <span>Featured</span>
            </button>
          </div>

          {(search || pipeline || featured) && (
            <button
              type="button"
              onClick={() => updateFilters({ search: '', pipeline: '', featured: false, page: 1 })}
              className="shrink-0 text-xs font-semibold text-[#1e4d2b] hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      <main className="mx-auto max-w-[1280px] space-y-8 px-4 py-5 sm:space-y-12 sm:px-6 sm:py-8 lg:px-8">
        {/* Hero Card */}
        <section className="grid grid-cols-1 items-center gap-6 rounded-2xl bg-white p-4 shadow-xs sm:gap-8 sm:p-10 lg:grid-cols-12">
          <div className="space-y-4 sm:space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-light px-3 py-1 text-[11px] font-semibold text-[#1e4d2b] sm:px-3.5 sm:py-1.5 sm:text-xs">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#63af32]" />
              <span>Verified Direct Farm Marketplace</span>
            </div>

            <div className="space-y-2.5 sm:space-y-3">
              <h1 className="font-heading text-2xl font-semibold leading-tight tracking-tight text-[#191c19] sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
                Farm-Fresh Produce &amp; Farm Waste, Delivered Direct to Your Door.
              </h1>
              <p className="max-w-xl text-xs leading-relaxed text-[#414941] sm:text-base">
                Browse agricultural produce and farm byproducts from verified regional aggregators.
                Check current listing details before placing your order.
              </p>
            </div>

            {/* Quick Search Chips */}
            <div className="space-y-1.5 sm:space-y-2">
              <span className="text-xs font-medium text-slate-500">Quick search:</span>
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {QUICK_SEARCHES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      updateFilters({ search: term, page: 1 });
                      scrollToListings();
                    }}
                    className="rounded-lg border border-slate-200 bg-[#faf7f3] px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-[#1e4d2b]/40 hover:bg-brand-light hover:text-[#1e4d2b] sm:px-3 sm:py-1.5 cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Stat Tiles */}
            <div className="grid grid-cols-2 gap-3 pt-1 sm:flex sm:flex-wrap sm:gap-4">
              <div className="rounded-xl border border-slate-100 bg-[#faf7f3] px-3.5 py-2.5 sm:min-w-[140px] sm:px-4 sm:py-3">
                <p className="font-heading text-xl font-bold text-[#1e4d2b] sm:text-2xl">
                  {isLoading ? '—' : `${total}+`}
                </p>
                <p className="text-[11px] font-medium text-slate-500 sm:text-xs">Current Listings</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-[#faf7f3] px-3.5 py-2.5 sm:min-w-[140px] sm:px-4 sm:py-3">
                <p className="font-heading text-xl font-bold text-[#1e4d2b] sm:text-2xl">Direct</p>
                <p className="text-[11px] font-medium text-slate-500 sm:text-xs">Farm-gate sourcing</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-2xl border border-slate-100 shadow-sm">
              <img
                src={heroMarketImg}
                alt="Fresh agricultural produce market"
                className="h-60 w-full object-cover sm:h-80 lg:h-[360px]"
              />
              {/* Produce Carousel Overlay Strip (kept strictly over visual card so headline stays legible) */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent p-3 pt-8">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-white/90">
                  <span className="truncate">
                    Now Highlighting: <strong className="text-amber-300">{HERO_PRODUCE_CAROUSEL[activeCarouselIdx].label}</strong>
                  </span>
                  <span className="text-[10px] text-white/70">Click to filter</span>
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {HERO_PRODUCE_CAROUSEL.map((item, idx) => {
                    const isActive = idx === activeCarouselIdx;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          setActiveCarouselIdx(idx);
                          updateFilters({ search: item.query, page: 1 });
                          scrollToListings();
                        }}
                        title={item.label}
                        className={`group flex shrink-0 items-center gap-1.5 rounded-lg border px-1.5 py-1 text-left transition-all cursor-pointer ${
                          isActive
                            ? 'scale-[1.03] border-amber-300 bg-white text-slate-900 shadow-sm'
                            : 'border-white/25 bg-black/40 text-white hover:bg-black/65'
                        }`}
                      >
                        <img
                          src={item.image}
                          alt={item.label}
                          className="h-7 w-7 rounded-md object-cover"
                        />
                        <span className="whitespace-nowrap pr-1 text-[10px] font-semibold">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Feature Highlight Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURE_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-3.5 rounded-2xl border border-slate-200/70 bg-white p-5 shadow-2xs"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-[#1e4d2b]">
                  <Icon className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-heading text-sm font-semibold text-[#191c19]">{item.title}</h2>
                  <p className="text-xs leading-relaxed text-slate-500">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Featured Product Categories */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#63af32]">
                EXPLORE SOURCING CHANNELS
              </p>
              <h2 className="font-heading text-2xl font-semibold text-[#191c19]">
                Featured Product Categories
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                updateFilters({ search: '', pipeline: '', page: 1 });
                scrollToListings();
              }}
              className="text-xs font-semibold text-[#1e4d2b] hover:underline cursor-pointer"
            >
              View all listings &rarr;
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {FEATURED_CATEGORIES.map((cat) => (
              <button
                key={cat.title}
                type="button"
                onClick={() => {
                  updateFilters({ search: cat.query, pipeline: cat.pipeline, page: 1 });
                  scrollToListings();
                }}
                className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/70 bg-white p-3 text-left shadow-2xs transition-all hover:-translate-y-0.5 hover:border-[#1e4d2b]/40 hover:shadow-md cursor-pointer"
              >
                {cat.badge && (
                  <span className="absolute top-2.5 right-2.5 z-10 rounded-full bg-[#f9a825] px-2 py-0.5 text-[10px] font-bold text-[#0f2a1a]">
                    {cat.badge}
                  </span>
                )}
                <div className="overflow-hidden rounded-xl bg-slate-100">
                  <img
                    src={cat.image}
                    alt={cat.title}
                    className="h-28 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="mt-3 space-y-0.5">
                  <p className="font-heading text-sm font-semibold leading-snug text-[#191c19]">
                    {cat.title}
                  </p>
                  <p className="text-[11px] text-slate-500">{cat.subtitle}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Live Marketplace Listings Grid */}
        <section id="listings" className="space-y-5 scroll-mt-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#414941]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#63af32]" />
                <span>Aggregator Verified &amp; Inspected</span>
              </p>
              <h2 className="font-heading text-xl font-semibold text-[#191c19] sm:text-2xl">
                Marketplace Listings
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              {search && (
                <span className="rounded-full bg-white px-3 py-1 font-medium text-slate-700 border border-slate-200">
                  Search: &ldquo;{search}&rdquo;
                </span>
              )}
              {pipeline && (
                <span className="rounded-full bg-brand-light px-3 py-1 font-medium text-[#1e4d2b]">
                  {pipeline === 'waste' ? 'Farm Waste' : 'Fresh Produce'}
                </span>
              )}
              <span>{total}+ found</span>
            </div>
          </div>

          {errorMessage ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-amber-200/80 bg-[#fffdf7] p-8 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <Clock className="h-5 w-5" />
              </span>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900">
                  Listings temporarily unavailable
                </p>
                <p className="max-w-md text-xs text-slate-600">{errorMessage}</p>
              </div>
              <button
                type="button"
                onClick={() => void fetchListings()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1e4d2b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163e26] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Try Again</span>
              </button>
            </div>
          ) : isLoading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-[370px] animate-pulse rounded-2xl border border-slate-200/70 bg-white p-4"
                >
                  <div className="h-44 rounded-xl bg-slate-200" />
                  <div className="mt-4 h-4 w-2/3 rounded bg-slate-200" />
                  <div className="mt-2 h-5 w-full rounded bg-slate-200" />
                  <div className="mt-6 h-8 w-1/2 rounded bg-slate-200" />
                </div>
              ))}
            </div>
          ) : listings.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <Package className="h-10 w-10 text-slate-400" />
              <div className="space-y-1">
                <h3 className="font-heading text-lg font-semibold text-slate-900">
                  No verified listings match your filters
                </h3>
                <p className="text-xs text-slate-500">
                  Try clearing your search terms or switching between Fresh Produce and Farm Waste.
                </p>
              </div>
              {(search || pipeline || featured) && (
                <button
                  type="button"
                  onClick={() => updateFilters({ search: '', pipeline: '', featured: false, page: 1 })}
                  className="rounded-lg bg-[#1e4d2b] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Show all listings
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
                {listings.map((listing) => {
                  const isWaste = listing.pipeline === 'waste';
                  const fallbackImg = isWaste ? fallbackWasteImg : fallbackProduceImg;
                  const imageSrc = listing.photoUrls?.[0] || fallbackImg;
                  const isSaved = wishlistIds.has(listing.id);
                  const isBusy = busyListingId === listing.id;
                  const outOfStock =
                    listing.quantityAvailable <= 0 || listing.status === 'out_of_stock';

                  return (
                    <article
                      key={listing.id}
                      className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs transition-shadow hover:shadow-md"
                    >
                      <div>
                        {/* Card Image */}
                        <div className="relative overflow-hidden rounded-xl bg-slate-100">
                          <Link to={`/marketplace/${listing.id}`}>
                            <img
                              src={imageSrc}
                              alt={listing.title}
                              onError={(e) => {
                                e.currentTarget.src = fallbackImg;
                              }}
                              className="h-40 w-full object-cover transition-transform duration-300 hover:scale-105 sm:h-44"
                            />
                          </Link>

                          {/* Top-left Badges */}
                          <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
                            {listing.isSponsored && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-950 shadow-2xs">
                                <Sparkles className="h-2.5 w-2.5" />
                                Sponsored
                              </span>
                            )}
                            {!listing.isSponsored && listing.isFeatured && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-2xs">
                                <Star className="h-2.5 w-2.5 fill-current" />
                                Featured
                              </span>
                            )}
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                isWaste
                                  ? 'bg-[#f9a825] text-[#0f2a1a]'
                                  : 'bg-[#1e4d2b] text-white'
                              }`}
                            >
                              {listing.condition
                                ? `Grade ${listing.condition}`
                                : isWaste
                                  ? 'Farm Waste'
                                  : 'Grade A Certified'}
                            </span>
                            {isWaste && listing.moistureLevelPercent !== undefined && (
                              <span className="rounded-md bg-white/95 px-2 py-0.5 text-[10px] font-bold text-[#1e4d2b] shadow-2xs">
                                MOISTURE {listing.moistureLevelPercent}%
                              </span>
                            )}
                          </div>

                          {/* Wishlist Heart */}
                          <button
                            type="button"
                            onClick={() => void handleToggleWishlist(listing)}
                            aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                            className={`absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow-sm transition-colors cursor-pointer ${
                              isSaved ? 'text-red-500' : 'text-slate-500 hover:text-red-500'
                            }`}
                          >
                            <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                          </button>
                        </div>

                        {/* Meta + Title */}
                        <div className="mt-3.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span className="truncate">
                              {listing.locationZone || 'Regional Hub'} &bull; {listing.category}
                            </span>
                            <span className="shrink-0 font-medium text-[#1e4d2b]">
                              {listing.quantityAvailable} {listing.unit}s
                            </span>
                          </div>

                          <Link
                            to={`/marketplace/${listing.id}`}
                            className="line-clamp-2 font-heading text-sm font-semibold text-[#191c19] hover:text-[#1e4d2b]"
                          >
                            {listing.title}
                          </Link>
                        </div>
                      </div>

                      {/* Price & Buttons */}
                      <div className="mt-4 space-y-3 pt-2 border-t border-slate-100">
                        <div className="flex items-baseline gap-1.5">
                          <span className="font-heading text-xl font-bold text-[#191c19]">
                            {formatNgn(listing.pricePerUnit)}
                          </span>
                          <span className="text-xs text-slate-500">/ {listing.unit}</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={isBusy || outOfStock}
                            onClick={() => void handleAddToCart(listing, false)}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-[#f3f4ef] px-2.5 text-xs font-semibold text-[#191c19] transition-colors hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                          >
                            <ShoppingCart className="h-3.5 w-3.5" />
                            <span>{outOfStock ? 'Sold Out' : 'Add to Cart'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy || outOfStock}
                            onClick={() => void handleAddToCart(listing, true)}
                            className="inline-flex h-9 items-center justify-center rounded-lg bg-[#1e4d2b] px-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#163e26] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                          >
                            Buy Now
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-4">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateFilters({ page: page - 1 })}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="text-xs font-medium text-slate-600">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => updateFilters({ page: page + 1 })}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* How Farmtry Marketplace Works */}
        <section className="rounded-2xl bg-[#f3f4ef] p-6 sm:p-10">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#63af32]">
            ZERO COMPLEXITY E-COMMERCE
          </p>
          <h2 className="mt-1 font-heading text-2xl font-semibold text-[#191c19]">
            How Farmtry Marketplace Works for You
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#414941] sm:text-sm">
            Whether you run a restaurant, commercial bakery, poultry farm, or feed manufacturing
            plant, order verified harvests with absolute transparency.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-6"
              >
                <div className="space-y-3">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#1e4d2b] text-xs font-bold text-white">
                    {item.step}
                  </span>
                  <h3 className="font-heading text-base font-semibold text-[#191c19]">
                    {item.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600">{item.desc}</p>
                </div>
                <div className="mt-5 rounded-lg bg-[#f3f4ef] px-3 py-2 text-[11px] font-medium text-[#1e4d2b]">
                  {item.footer}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Testimonials */}
        <section className="space-y-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#63af32]">
              TRUSTED BY BUSINESSES &amp; FAMILIES
            </p>
            <h2 className="font-heading text-2xl font-semibold text-[#191c19]">
              Buyer Experiences Across Nigeria
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {TESTIMONIALS.map((t) => (
              <div
                key={t.name}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-white p-6 shadow-2xs"
              >
                <div className="space-y-3">
                  <div className="flex gap-1 text-[#f9a825]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">{t.quote}</p>
                </div>
                <div className="mt-5 flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-light text-xs font-bold text-[#1e4d2b]">
                    {t.initials}
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#191c19]">{t.name}</p>
                    <p className="text-[11px] text-slate-500">{t.org}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Corporate Buyer CTA */}
        <section className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-[#1e4d2b] p-8 text-white sm:p-10 md:flex-row md:items-center">
          <div className="max-w-xl space-y-2">
            <h2 className="font-heading text-2xl font-semibold sm:text-3xl">
              Need Contract Sourcing for Your Factory or Restaurant?
            </h2>
            <p className="text-xs leading-relaxed text-emerald-100/85 sm:text-sm">
              Lock in harvest forward contracts, scheduled recurring bulk dispatches, and
              verified aggregator deliveries.
            </p>
          </div>
          <Link
            to="/get-started?role=buyer"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#1e4d2b] shadow-sm transition-colors hover:bg-brand-light"
          >
            <span>Register as a Corporate Buyer</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        {/* Compliance Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-[#1e4d2b]" />
            <span>CAC Registered &bull; NAFDAC Quality Traceability Compliant</span>
          </span>
          <span>Official Market Ops Hours: 08:00 – 22:00 WAT</span>
        </div>
      </main>

      <MarketplaceFooter />
    </div>
  );
}
