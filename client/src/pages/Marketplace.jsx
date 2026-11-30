import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Leaf,
  MapPin,
  MessageCircle,
  Search,
  SearchX,
  ShieldCheck,
  SlidersHorizontal,
  Sprout,
  Store
} from 'lucide-react';
import { Children, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import heroChili from '../assets/hero-chili.webp';
import heroField from '../assets/hero-field.webp';
import heroMangoes from '../assets/hero-mangoes.webp';
import heroTomatoes from '../assets/hero-tomatoes.webp';
import { LeafPattern, Sprig } from '../components/Botanical';
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard';
import Reveal from '../components/Reveal';
import {
  Avatar,
  Button,
  ButtonLink,
  Chip,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  Modal,
  Rating,
  SectionHeader,
  Select,
  Skeleton,
  Spinner,
  Toggle
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { reportStruggle } from '../hooks/useAssistantNudge';
import { useIsPhone } from '../hooks/useIsPhone';
import { api, assetUrl } from '../lib/api';
import { CATEGORIES, categoryMeta, SORTS } from '../lib/constants';
import { cx } from '../lib/cx';
import { formatCFA, formatNumber } from '../lib/format';

const FILTER_KEYS = ['q', 'category', 'location', 'minPrice', 'maxPrice', 'sort', 'inStock'];
// Screens with a footer keep loading up to this many listings, then ask before loading more
const LISTINGS_BEFORE_FOOTER = 80;
const POPULAR_SEARCHES = ['Tomatoes', 'Mangoes', 'Fish', 'Honey', 'Millet'];

// Home

// Short banner for phones, so products show on the first screen (the header already has search)
function PhoneHero({ listingCount }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-leaf-900 text-white">
      <LeafPattern className="text-white opacity-[0.035]" size={72} />
      <img src={heroTomatoes} alt="" className="absolute inset-y-0 right-0 h-full w-[34%] rounded-l-[4rem] object-cover" />
      <div className="relative w-[68%] py-5 pl-5 pr-2">
        <h1 className="font-display text-[1.5rem] font-semibold leading-[1.12] tracking-tight text-white">
          Buy fresh food <span className="font-medium italic text-leaf-300">from local producers</span>
        </h1>
        <p className="mt-2 text-[13px] leading-snug text-leaf-100/85">Pay in cash upon delivery.</p>
        <ButtonLink to="/?view=all" variant="white" size="sm" className="mt-3.5">
          {listingCount > 0 ? `See all ${formatNumber(listingCount)} listings` : 'See all listings'}
        </ButtonLink>
      </div>
    </section>
  );
}

function HeroSearch() {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  return (
    <form
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        navigate(value.trim() ? `/?q=${encodeURIComponent(value.trim())}` : '/?view=all');
      }}
      className="mt-4 flex max-w-lg items-center gap-2 rounded-full bg-white p-1.5 shadow-pop"
    >
      <Search className="ml-3 h-5 w-5 shrink-0 text-sage-500" aria-hidden />
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="What are you looking for?"
        className="h-10 min-w-0 flex-1 bg-transparent text-[15px] text-leaf-950 placeholder:text-sage-500 focus:outline-none"
        aria-label="Search the market"
      />
      <Button type="submit" className="px-6">
        Search
      </Button>
    </form>
  );
}

// The laptop and tablet banner, short enough to leave the categories in view
function Hero({ listingCount, sellerCount }) {
  return (
    <section className="relative -mx-4 -mt-4 overflow-hidden bg-leaf-900 text-white">
      <LeafPattern className="text-white opacity-[0.035]" size={96} />
      <Sprig className="pointer-events-none absolute -bottom-16 -left-10 h-72 -rotate-[28deg] text-leaf-800" veins={false} />
      <div className="relative grid grid-cols-1 items-center gap-8 px-8 py-7 md:grid-cols-[1.15fr_1fr] lg:px-12">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-leaf-100 ring-1 ring-inset ring-white/15">
            <Sprout className="h-3.5 w-3.5 text-leaf-300" aria-hidden />
            Local food from across Chad
          </span>
          <h1 className="mt-3 font-display text-3xl font-semibold leading-[1.08] tracking-tight text-white lg:text-[2.6rem] 2xl:text-6xl">
            Buy fresh food
            <br />
            <span className="font-medium italic text-leaf-300">directly from local producers.</span>
          </h1>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed 2xl:max-w-2xl 2xl:text-lg text-leaf-100/85">
            Farmers, fishers and food producers across Chad list what they have for sale. Compare prices on your phone, order without visiting the market, and pay in cash when your order arrives.
          </p>
          <HeroSearch />
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-leaf-200/80">Popular:</span>
            {POPULAR_SEARCHES.map((term) => (
              <Link
                key={term}
                to={`/?q=${encodeURIComponent(term.toLowerCase())}`}
                className="rounded-full bg-white/10 px-3 py-1 font-medium text-leaf-50 ring-1 ring-inset ring-white/10 transition hover:bg-white/20"
              >
                {term}
              </Link>
            ))}
          </div>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-leaf-100">
            {[
              [Banknote, 'Pay on delivery'],
              [MessageCircle, 'Chat with sellers'],
              [ShieldCheck, 'Rated by buyers who ordered']
            ].map(([Icon, label]) => (
              <li key={label} className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-leaf-300" aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative ml-auto h-[320px] w-full max-w-[600px] lg:h-[350px] 2xl:max-w-none">
          <Sprig className="pointer-events-none absolute -left-9 -top-3 h-32 -rotate-[24deg] text-leaf-700" />
          <div className="relative grid h-full grid-cols-[1.2fr_1fr] grid-rows-2 gap-3" aria-hidden>
            <img src={heroTomatoes} alt="" className="drift-up row-span-2 h-full min-h-0 w-full rounded-3xl rounded-tl-[5rem] object-cover shadow-pop" />
            <img src={heroMangoes} alt="" className="drift-down h-full min-h-0 w-full rounded-3xl rounded-tr-[5rem] object-cover shadow-pop" />
            <img src={heroChili} alt="" className="drift-down h-full min-h-0 w-full rounded-3xl rounded-br-[5rem] object-cover shadow-pop" />
          </div>
          {listingCount > 0 && (
            <div className="absolute -bottom-3 left-4 flex animate-fade-up items-center gap-4 rounded-2xl bg-white py-3 pl-3 pr-5 text-leaf-950 shadow-pop">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-leaf-600 text-white">
                <Leaf className="h-5 w-5" aria-hidden />
              </span>
              <p className="leading-tight">
                <span className="block text-xl font-bold">{formatNumber(listingCount)}</span>
                <span className="text-xs text-sage-600">listings</span>
              </p>
              {sellerCount > 0 && (
                <p className="border-l border-sage-200 pl-4 leading-tight">
                  <span className="block text-xl font-bold">{sellerCount}</span>
                  <span className="text-xs text-sage-600">local producers</span>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function CategoryRail() {
  const scroller = useRef(null);
  const scroll = (direction) => scroller.current?.scrollBy({ left: direction * 480, behavior: 'smooth' });

  return (
    <section>
      <SectionHeader
        eyebrow="Browse"
        title="Shop by category"
        action={
          <div className="hidden gap-2 sm:flex">
            <IconButton variant="secondary" onClick={() => scroll(-1)} aria-label="Scroll categories left">
              <ChevronLeft className="h-5 w-5" />
            </IconButton>
            <IconButton variant="secondary" onClick={() => scroll(1)} aria-label="Scroll categories right">
              <ChevronRight className="h-5 w-5" />
            </IconButton>
          </div>
        }
      />
      <div ref={scroller} className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-1 sm:mx-0 sm:scroll-px-0 sm:px-0 md:justify-between md:gap-5 md:pb-2">
        {CATEGORIES.map((category) => (
          <Link
            key={category.value}
            to={`/?category=${category.value}`}
            className="group flex w-[5.25rem] shrink-0 snap-start flex-col items-center gap-2 md:w-[7.5rem] md:gap-2.5"
          >
            <span className="h-[4.75rem] w-[4.75rem] overflow-hidden rounded-full bg-sage-100 ring-2 ring-transparent ring-offset-2 ring-offset-sage-50 transition group-hover:ring-leaf-300 md:h-[6.5rem] md:w-[6.5rem]">
              <img src={category.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
            </span>
            <span className="text-center text-[13px] font-semibold leading-tight text-leaf-950 md:text-[15px]">{category.label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function ProductGrid({ items, loading, count = 8, className }) {
  return (
    <div className={cx('grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4', className)}>
      {loading
        ? Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />)
        : items.map((product, index) => (
            // Cards in the same line arrive one after another
            <Reveal key={product.id} delay={(index % 4) * 90}>
              <ProductCard product={product} />
            </Reveal>
          ))}
    </div>
  );
}

function SellerCard({ seller, className }) {
  const previews = seller.previews || [];
  return (
    <Link
      to={`/sellers/${seller.id}`}
      className={cx('group overflow-hidden rounded-3xl border border-sage-200/80 bg-white shadow-card transition hover:-translate-y-1 hover:shadow-lift', className)}
    >
      <div className="relative grid h-28 grid-cols-3 gap-0.5 overflow-hidden bg-leaf-100">
        {previews.length ? (
          [0, 1, 2].map((i) => (
            <div key={i} className="overflow-hidden bg-leaf-100">
              {previews[i] && (
                <img src={assetUrl(previews[i])} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
              )}
            </div>
          ))
        ) : (
          <LeafPattern className="text-leaf-300 opacity-40" />
        )}
      </div>
      <div className="px-5 pb-5">
        <Avatar user={seller} size="lg" className="-mt-7 rounded-full ring-4 ring-white" />
        <h3 className="mt-2 truncate text-base font-semibold text-leaf-950 group-hover:text-leaf-700">{seller.name}</h3>
        {seller.location && (
          <p className="flex items-center gap-1 text-sm text-sage-600">
            <MapPin className="h-3.5 w-3.5" aria-hidden />
            {seller.location}
          </p>
        )}
        <div className="mt-3 flex items-center justify-between border-t border-sage-100 pt-3 text-sm">
          <Rating value={seller.ratingAvg} count={seller.ratingCount} />
          <span className="text-sage-600">
            {seller.activeListings} listing{seller.activeListings === 1 ? '' : 's'}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function HowItWorks() {
  const steps = [
    [Search, 'Find fresh food', 'Browse by category, search, or ask the assistant. Every listing shows the price, available stock and place of origin.'],
    [MessageCircle, 'Order and communicate', 'Place your order and agree the delivery details directly with the seller through chat.'],
    [Banknote, 'Pay on delivery', 'Pay the seller in cash when your order arrives, then rate the seller to help other buyers.']
  ];
  return (
    <section id="how-it-works" className="scroll-mt-28">
      <SectionHeader eyebrow="How it works" title="Ordering takes three steps" />
      <div className="grid gap-2.5 md:grid-cols-3 md:gap-4">
        {steps.map(([Icon, title, text], index) => (
          <Reveal key={title} delay={index * 140} className="relative flex gap-4 overflow-hidden rounded-3xl border border-sage-200/80 bg-white p-4 shadow-card md:block md:p-6">
            <Sprig className="pointer-events-none absolute -right-6 -top-6 hidden h-28 rotate-[35deg] text-leaf-50 md:block" veins={false} />
            <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-leaf-600 text-white md:h-12 md:w-12">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <div className="relative">
              <p className="hidden text-xs font-bold uppercase tracking-widest text-leaf-600 md:mt-5 md:block">Step {index + 1}</p>
              <h3 className="font-display text-lg font-semibold md:mt-1 md:text-xl">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-sage-600 md:mt-2">{text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function SellerCta() {
  return (
    <Reveal as="section" className="relative overflow-hidden rounded-3xl bg-leaf-100 md:rounded-[2.5rem]">
      <div className="grid items-stretch lg:grid-cols-2">
        <div className="relative z-10 px-5 py-7 md:px-12 md:py-12 lg:py-16">
          <p className="eyebrow">For farmers and producers</p>
          <h2 className="font-display text-2xl font-semibold tracking-tight md:mt-3 md:text-4xl">Reach buyers throughout Chad, beyond your own town</h2>
          <ul className="mt-4 space-y-2 text-sm text-sage-800 md:mt-6 md:space-y-3 md:text-base">
            {[
              'List your products with photographs, prices and available quantities',
              'Receive orders and chat with buyers in one place',
              'No fees are charged, and buyers pay you directly on delivery'
            ].map((point) => (
              <li key={point} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-leaf-600 text-white">
                  <Leaf className="h-3 w-3" aria-hidden />
                </span>
                {point}
              </li>
            ))}
          </ul>
          <ButtonLink to="/register?role=seller" size="lg" className="mt-5 w-full md:mt-8 md:w-auto">
            <Store className="h-4 w-4" aria-hidden />
            Start selling
            <ArrowRight className="h-4 w-4" aria-hidden />
          </ButtonLink>
        </div>
        <div className="relative hidden min-h-[320px] lg:block">
          <img src={heroField} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-leaf-100 via-leaf-100/20 to-transparent" />
        </div>
      </div>
    </Reveal>
  );
}

// One line of cards that scrolls sideways, with arrow buttons on larger screens when there is more to see
function Row({ eyebrow, title, to, children }) {
  const scroller = useRef(null);
  const [more, setMore] = useState({ left: false, right: false });
  const count = Children.count(children);

  useEffect(() => {
    const element = scroller.current;
    const measure = () =>
      setMore({ left: element.scrollLeft > 4, right: element.scrollLeft + element.clientWidth < element.scrollWidth - 4 });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      element.removeEventListener('scroll', measure);
    };
  }, [count]);

  const scroll = (direction) => scroller.current.scrollBy({ left: direction * scroller.current.clientWidth * 0.8, behavior: 'smooth' });

  return (
    <Reveal as="section">
      <SectionHeader
        eyebrow={eyebrow}
        title={title}
        className="max-md:mb-3"
        action={
          <div className="flex shrink-0 items-center gap-3">
            {to && (
              <Link to={to} className="flex items-center gap-1 text-sm font-semibold text-leaf-700 hover:text-leaf-800">
                See all <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            )}
            {(more.left || more.right) && (
              <div className="hidden gap-2 md:flex">
                <IconButton variant="secondary" onClick={() => scroll(-1)} disabled={!more.left} aria-label={`Scroll ${title} left`}>
                  <ChevronLeft className="h-5 w-5" />
                </IconButton>
                <IconButton variant="secondary" onClick={() => scroll(1)} disabled={!more.right} aria-label={`Scroll ${title} right`}>
                  <ChevronRight className="h-5 w-5" />
                </IconButton>
              </div>
            )}
          </div>
        }
      />
      <div
        ref={scroller}
        className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 py-1 md:gap-6 lg:mx-0 lg:scroll-px-0 lg:px-0"
      >
        {children}
      </div>
    </Reveal>
  );
}

const CARD_WIDTH = 'w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-[calc((100%-4.5rem)/4)]';

function ProductRow({ items, loading, ...heading }) {
  return (
    <Row {...heading}>
      {loading
        ? Array.from({ length: 4 }, (_, i) => (
            <div key={i} className={CARD_WIDTH}>
              <ProductCardSkeleton />
            </div>
          ))
        : items.map((product) => <ProductCard key={product.id} product={product} className={CARD_WIDTH} />)}
    </Row>
  );
}

const rowQuery = (query) => ({
  queryKey: ['products', 'row', query],
  queryFn: () => api('/api/products', { query: { sort: 'newest', pageSize: 16, ...query } })
});

function JustListed() {
  const newest = useQuery(rowQuery({}));
  if (newest.isError) return <ErrorState error={newest.error} onRetry={newest.refetch} />;
  return <ProductRow eyebrow="Just listed" title="New on the market" to="/?view=all" items={newest.data?.items || []} loading={newest.isPending} />;
}

export function TopSellers() {
  const sellers = useQuery({
    queryKey: ['sellers', 'top'],
    queryFn: () => api('/api/users', { query: { sort: 'rating', limit: 12 } }).then((d) => d.items)
  });
  if (!sellers.isPending && !sellers.data?.length) return null;
  const width = 'w-[72%] max-w-[300px] shrink-0 snap-start lg:w-[calc((100%-4.5rem)/4)] lg:max-w-none';
  return (
    <Row eyebrow="Rated by buyers" title="Top-rated producers">
      {sellers.isPending
        ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className={cx('h-60 rounded-3xl', width)} />)
        : sellers.data.map((seller) => <SellerCard key={seller.id} seller={seller} className={width} />)}
    </Row>
  );
}

// Compact row of seller profiles that sits between products on phones
function ProducerStrip() {
  const sellers = useQuery({
    queryKey: ['sellers', 'strip'],
    queryFn: () => api('/api/users', { query: { sort: 'rating', limit: 12 } }).then((d) => d.items)
  });
  if (!sellers.data?.length) return null;
  return (
    <Reveal as="section" aria-label="Producers">
      <h2 className="mb-3 font-display text-lg font-semibold">Meet the producers</h2>
      <div className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1">
        {sellers.data.map((seller) => (
          <Link
            key={seller.id}
            to={`/sellers/${seller.id}`}
            className="flex w-28 shrink-0 snap-start flex-col items-center rounded-2xl border border-sage-200/80 bg-white px-2 py-3 text-center shadow-card"
          >
            <Avatar user={seller} />
            <span className="mt-2 w-full truncate text-[13px] font-semibold text-leaf-950">{seller.name}</span>
            {seller.location && <span className="w-full truncate text-xs text-sage-600">{seller.location}</span>}
            <Rating value={seller.ratingAvg} count={seller.ratingCount} />
          </Link>
        ))}
      </div>
    </Reveal>
  );
}

const useInfiniteProducts = (query, pageSize = 12) =>
  useInfiniteQuery({
    queryKey: ['products', 'infinite', query, pageSize],
    queryFn: ({ pageParam }) => api('/api/products', { query: { ...query, page: pageParam, pageSize } }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData
  });

// Fetches the next page shortly before the shopper reaches the end of the list
function AutoLoad({ results, pauseAfter = Infinity }) {
  const marker = useRef(null);
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, isPlaceholderData, fetchNextPage } = results;
  const loaded = results.data?.pages.reduce((count, page) => count + page.items.length, 0) || 0;
  const paused = loaded >= pauseAfter;
  const waiting = hasNextPage && !paused && !isFetchingNextPage && !isFetchNextPageError && !isPlaceholderData;

  useEffect(() => {
    if (!waiting) return undefined;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && fetchNextPage(), { rootMargin: '800px' });
    observer.observe(marker.current);
    return () => observer.disconnect();
  }, [waiting, fetchNextPage]);

  return (
    <div ref={marker} className="flex justify-center py-8">
      {isFetchNextPageError ? (
        <Button variant="secondary" onClick={() => fetchNextPage()}>
          More products could not be loaded. Try again
        </Button>
      ) : hasNextPage && paused ? (
        <Button variant="secondary" size="lg" onClick={() => fetchNextPage()} loading={isFetchingNextPage}>
          Show more
        </Button>
      ) : hasNextPage ? (
        <Spinner />
      ) : (
        <p className="text-sm text-sage-500">You have viewed all listings.</p>
      )}
    </div>
  );
}

// A new order on each visit that stays the same while the shopper scrolls
const MIX_SEED = Math.floor(Math.random() * 2 ** 31);
const MIX_PAGE_SIZE = 48;

// Shuffles one page of products, then avoids repeating a category among close neighbours
function mixProducts(products) {
  const rank = (product) => Math.imul(product.id ^ MIX_SEED, 2654435761) >>> 0;
  const waiting = [...products].sort((a, b) => rank(a) - rank(b));
  const mixed = [];
  while (waiting.length) {
    const recent = new Set(mixed.slice(-3).map((product) => product.category));
    const next = waiting.findIndex((product) => !recent.has(product.category));
    mixed.push(...waiting.splice(Math.max(next, 0), 1));
  }
  return mixed;
}

// Every product together, four to a line on a laptop and two on a phone
function AllProducts({ pauseAfter }) {
  const results = useInfiniteProducts({ sort: 'newest' }, MIX_PAGE_SIZE);
  const items = results.data?.pages.flatMap((page) => mixProducts(page.items)) || [];
  return (
    <section>
      <SectionHeader eyebrow="Explore" title="All products" className="max-md:mb-3" />
      {results.isError && !items.length ? (
        <ErrorState error={results.error} onRetry={results.refetch} />
      ) : (
        <>
          <ProductGrid items={items} loading={results.isPending} />
          {!results.isPending && <AutoLoad results={results} pauseAfter={pauseAfter} />}
        </>
      )}
    </section>
  );
}

// The count shown on the banners comes from the same request as the newest row
const useListingCount = () => useQuery(rowQuery({})).data?.total;

// Phones get products and sellers only; everything else lives on the About page
function PhoneHome() {
  const listingCount = useListingCount();

  return (
    <div className="container-page space-y-6 py-3 [&_.eyebrow]:hidden">
      <PhoneHero listingCount={listingCount} />
      <CategoryRail />
      <JustListed />
      <ProducerStrip />
      <AllProducts />
    </div>
  );
}

function DesktopHome() {
  const { user } = useAuth();
  const listingCount = useListingCount();
  const allSellers = useQuery({
    queryKey: ['sellers', 'count'],
    queryFn: () => api('/api/users', { query: { limit: 24 } }).then((d) => d.items.length)
  });

  return (
    <div className="container-page space-y-10 py-4">
      <Hero listingCount={listingCount} sellerCount={allSellers.data} />
      <CategoryRail />
      <JustListed />
      <TopSellers />
      <AllProducts pauseAfter={LISTINGS_BEFORE_FOOTER} />

      <HowItWorks />
      {user?.role !== 'seller' && user?.role !== 'admin' && <SellerCta />}
    </div>
  );
}

function HomeView() {
  return useIsPhone() ? <PhoneHome /> : <DesktopHome />;
}

// Results

function FilterPanel({ filters, onApply }) {
  const [draft, setDraft] = useState({ location: '', minPrice: '', maxPrice: '' });

  useEffect(() => {
    setDraft({ location: filters.location || '', minPrice: filters.minPrice || '', maxPrice: filters.maxPrice || '' });
  }, [filters.location, filters.minPrice, filters.maxPrice]);

  const applyDraft = (event) => {
    event.preventDefault();
    onApply({ location: draft.location.trim() || null, minPrice: draft.minPrice || null, maxPrice: draft.maxPrice || null });
  };

  return (
    <div className="space-y-7">
      <div>
        <h3 className="mb-2 text-sm font-semibold text-leaf-950">Category</h3>
        <div className="space-y-0.5">
          {[{ value: null, label: 'All categories' }, ...CATEGORIES].map((category) => {
            const active = (filters.category || null) === category.value;
            return (
              <button
                key={category.label}
                type="button"
                onClick={() => onApply({ category: category.value })}
                aria-pressed={active}
                className={cx(
                  'flex w-full items-center gap-3 rounded-2xl px-2.5 py-2 text-left text-sm transition-colors',
                  active ? 'bg-leaf-50 font-semibold text-leaf-800' : 'text-sage-700 hover:bg-sage-100'
                )}
              >
                {category.image ? (
                  <img src={category.image} alt="" className="h-7 w-7 rounded-full object-cover" />
                ) : (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-leaf-100 text-leaf-700">
                    <Leaf className="h-3.5 w-3.5" aria-hidden />
                  </span>
                )}
                {category.label}
              </button>
            );
          })}
        </div>
      </div>

      <form onSubmit={applyDraft} className="space-y-4">
        <div>
          <h3 className="mb-2 text-sm font-semibold text-leaf-950">Price per unit (CFA)</h3>
          <div className="flex items-center gap-2">
            <Input type="number" min="0" inputMode="numeric" placeholder="Min" value={draft.minPrice} onChange={(e) => setDraft({ ...draft, minPrice: e.target.value })} aria-label="Minimum price" />
            <span className="text-sage-400">to</span>
            <Input type="number" min="0" inputMode="numeric" placeholder="Max" value={draft.maxPrice} onChange={(e) => setDraft({ ...draft, maxPrice: e.target.value })} aria-label="Maximum price" />
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-leaf-950">Town or area</h3>
          <Input value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} placeholder="e.g. Moundou" aria-label="Town or area" />
        </div>
        <Button type="submit" variant="soft" block>
          Apply
        </Button>
      </form>

      <Toggle
        checked={filters.inStock === 'true'}
        onChange={(checked) => onApply({ inStock: checked ? 'true' : null })}
        label="In stock only"
        description="Hide listings that are sold out"
      />
    </div>
  );
}

function ResultsView({ filters, update, clearAll }) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const query = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));

  const isPhone = useIsPhone();
  const results = useInfiniteProducts(query);

  const items = results.data?.pages.flatMap((page) => page.items) || [];
  const total = results.data?.pages[0]?.total ?? 0;
  const title = filters.q ? `“${filters.q}”` : filters.category ? categoryMeta(filters.category).label : 'All products';

  const chips = [
    filters.q && { key: 'q', label: `“${filters.q}”` },
    filters.category && { key: 'category', label: categoryMeta(filters.category).label },
    (filters.minPrice || filters.maxPrice) && {
      key: 'price',
      label: filters.minPrice && filters.maxPrice
        ? `${formatCFA(filters.minPrice)} to ${formatCFA(filters.maxPrice)}`
        : filters.minPrice
          ? `From ${formatCFA(filters.minPrice)}`
          : `Up to ${formatCFA(filters.maxPrice)}`
    },
    filters.location && { key: 'location', label: filters.location },
    filters.inStock === 'true' && { key: 'inStock', label: 'In stock' }
  ].filter(Boolean);

  // Offer the assistant's help when a search comes back empty
  const nothingFound = results.isSuccess && !results.isPlaceholderData && total === 0;
  useEffect(() => {
    if (nothingFound) reportStruggle();
  }, [nothingFound]);

  const removeChip = (key) => update(key === 'price' ? { minPrice: null, maxPrice: null } : { [key]: null });

  return (
    <div className="container-page py-6 sm:py-10">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-28">
            <FilterPanel filters={filters} onApply={update} />
          </div>
        </aside>

        <div className="min-w-0">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow mb-1.5">{filters.q ? 'Search results' : 'Marketplace'}</p>
              <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
              <p className="mt-1.5 text-sm text-sage-600">
                {results.isPending ? 'Searching…' : `${formatNumber(total)} listing${total === 1 ? '' : 's'}`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" className="lg:hidden" onClick={() => setFiltersOpen(true)}>
                <SlidersHorizontal className="h-4 w-4" aria-hidden />
                Filters
              </Button>
              <Select
                value={filters.sort || 'newest'}
                onChange={(event) => update({ sort: event.target.value === 'newest' ? null : event.target.value })}
                className="h-9 w-auto rounded-full py-1.5 text-sm"
                aria-label="Sort by"
              >
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {chips.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              {chips.map((chip) => (
                <Chip key={chip.key} onRemove={() => removeChip(chip.key)}>
                  {chip.label}
                </Chip>
              ))}
              <button type="button" onClick={clearAll} className="px-2 text-sm font-semibold text-sage-600 hover:text-leaf-950">
                Clear all
              </button>
            </div>
          )}

          <div className="mt-8">
            {results.isError ? (
              <ErrorState error={results.error} onRetry={results.refetch} />
            ) : !results.isPending && items.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title="No matching products found"
                action={
                  <Button variant="secondary" onClick={clearAll}>
                    Clear filters
                  </Button>
                }
              >
                Please try a broader search or a different category.
              </EmptyState>
            ) : (
              <>
                <ProductGrid
                  items={items}
                  loading={results.isPending}
                  className={cx('lg:grid-cols-3 xl:grid-cols-3', results.isPlaceholderData && 'opacity-60 transition-opacity')}
                />
                {!results.isPending && <AutoLoad results={results} pauseAfter={isPhone ? undefined : LISTINGS_BEFORE_FOOTER} />}
              </>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        footer={
          <Button block size="lg" onClick={() => setFiltersOpen(false)}>
            Show {formatNumber(total)} result{total === 1 ? '' : 's'}
          </Button>
        }
      >
        <FilterPanel filters={filters} onApply={update} />
      </Modal>
    </div>
  );
}

export default function Marketplace() {
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) || undefined]));
  const browsing = FILTER_KEYS.some((key) => filters[key]) || params.get('view') === 'all';

  const update = (changes) => {
    const next = new URLSearchParams(params);
    next.delete('view');
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === undefined || value === '') next.delete(key);
      else next.set(key, value);
    }
    if (![...next.keys()].length) next.set('view', 'all');
    setParams(next);
  };

  return browsing ? <ResultsView filters={filters} update={update} clearAll={() => setParams({ view: 'all' })} /> : <HomeView />;
}
