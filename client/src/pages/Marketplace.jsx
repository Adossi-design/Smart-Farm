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
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import heroChili from '../assets/hero-chili.webp';
import heroField from '../assets/hero-field.webp';
import heroMangoes from '../assets/hero-mangoes.webp';
import heroTomatoes from '../assets/hero-tomatoes.webp';
import { LeafPattern, Sprig } from '../components/Botanical';
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard';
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
  Toggle
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, assetUrl } from '../lib/api';
import { CATEGORIES, categoryMeta, SORTS } from '../lib/constants';
import { cx } from '../lib/cx';
import { formatCFA, formatNumber } from '../lib/format';

const FILTER_KEYS = ['q', 'category', 'location', 'minPrice', 'maxPrice', 'sort', 'inStock'];
const POPULAR_SEARCHES = ['Tomatoes', 'Mangoes', 'Fish', 'Honey', 'Millet'];

/* ---------- Home ---------- */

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
      className="mt-8 flex max-w-lg items-center gap-2 rounded-full bg-white p-1.5 shadow-pop"
    >
      <Search className="ml-3 h-5 w-5 shrink-0 text-sage-500" aria-hidden />
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="What are you looking for?"
        className="h-11 min-w-0 flex-1 bg-transparent text-[15px] text-leaf-950 placeholder:text-sage-500 focus:outline-none"
        aria-label="Search the market"
      />
      <Button type="submit" className="px-6">
        Search
      </Button>
    </form>
  );
}

function Hero({ listingCount, sellerCount }) {
  return (
    <section className="relative overflow-hidden rounded-[2.5rem] bg-leaf-900 text-white">
      <LeafPattern className="text-white opacity-[0.035]" size={96} />
      <Sprig className="pointer-events-none absolute -bottom-16 -left-10 h-72 -rotate-[28deg] text-leaf-800" veins={false} />
      <div className="relative grid grid-cols-1 items-center gap-12 px-6 py-12 sm:px-12 lg:grid-cols-[1.1fr_1fr] lg:py-16">
        <div className="animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-leaf-100 ring-1 ring-inset ring-white/15">
            <Sprout className="h-3.5 w-3.5 text-leaf-300" aria-hidden />
            Straight from farms, lakes and herds across Chad
          </span>
          <h1 className="mt-6 font-display text-[2.6rem] font-semibold leading-[1.03] tracking-tight text-white sm:text-6xl">
            Fresh from the farm,
            <br />
            <span className="font-medium italic text-leaf-300">straight to your door.</span>
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-leaf-100/85">
            Buy vegetables, grains, fish, meat and more from the people who produce them — and pay in cash when your order arrives.
          </p>
          <HeroSearch />
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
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
          <ul className="mt-9 flex flex-wrap gap-x-7 gap-y-3 text-sm font-medium text-leaf-100">
            {[
              [Banknote, 'Pay on delivery'],
              [MessageCircle, 'Chat with sellers'],
              [ShieldCheck, 'Rated by real buyers']
            ].map(([Icon, label]) => (
              <li key={label} className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-leaf-300" aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto h-[380px] w-full max-w-[520px] sm:h-[460px]" aria-hidden>
          <img src={heroTomatoes} alt="" className="absolute right-0 top-0 h-[66%] w-[64%] rounded-[2.5rem] object-cover shadow-pop" />
          <img
            src={heroMangoes}
            alt=""
            className="absolute bottom-0 left-0 h-[54%] w-[60%] rounded-[2.5rem] rounded-bl-[6rem] object-cover shadow-pop"
          />
          <img
            src={heroChili}
            alt=""
            className="absolute bottom-[6%] right-[4%] h-28 w-28 rounded-full object-cover shadow-pop ring-[6px] ring-leaf-900 sm:h-36 sm:w-36"
          />
          <Sprig className="absolute left-[18%] top-[-6%] h-44 -rotate-12 text-leaf-600" />
          {listingCount > 0 && (
            <div className="absolute left-0 top-[16%] w-52 animate-fade-up rounded-3xl bg-white p-4 text-leaf-950 shadow-pop">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-leaf-100 text-leaf-700">
                  <Leaf className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xl font-bold leading-none">{formatNumber(listingCount)}</p>
                  <p className="text-xs text-sage-600">fresh listings</p>
                </div>
              </div>
              {sellerCount > 0 && (
                <p className="mt-3 border-t border-sage-100 pt-2.5 text-xs text-sage-600">
                  From <span className="font-semibold text-leaf-950">{sellerCount} local producers</span>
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
      <div ref={scroller} className="scrollbar-none -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0">
        {CATEGORIES.map((category) => (
          <Link
            key={category.value}
            to={`/?category=${category.value}`}
            className="group flex w-[5.5rem] shrink-0 snap-start flex-col items-center gap-2.5 sm:w-28"
          >
            <span className="h-[5.5rem] w-[5.5rem] overflow-hidden rounded-full bg-sage-100 ring-2 ring-transparent ring-offset-2 ring-offset-sage-50 transition group-hover:ring-leaf-300 sm:h-28 sm:w-28">
              <img src={category.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
            </span>
            <span className="text-center text-[13px] font-semibold leading-tight text-leaf-950 sm:text-sm">{category.label}</span>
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
        : items.map((product) => <ProductCard key={product.id} product={product} />)}
    </div>
  );
}

function SellerCard({ seller }) {
  const previews = seller.previews || [];
  return (
    <Link
      to={`/sellers/${seller.id}`}
      className="group overflow-hidden rounded-3xl border border-sage-200/80 bg-white shadow-card transition hover:-translate-y-1 hover:shadow-lift"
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

function HowItWorks() {
  const steps = [
    [Search, 'Find fresh food', 'Browse by category, search, or ask the assistant. Every listing shows the price, stock and where it comes from.'],
    [MessageCircle, 'Order and chat', 'Place your order and agree the delivery details with the seller directly in chat.'],
    [Banknote, 'Pay on delivery', 'Pay the seller in cash when your order arrives, then rate them to help other buyers.']
  ];
  return (
    <section id="how-it-works" className="scroll-mt-28">
      <SectionHeader eyebrow="How it works" title="From their field to your table" />
      <div className="grid gap-4 md:grid-cols-3">
        {steps.map(([Icon, title, text], index) => (
          <div key={title} className="relative overflow-hidden rounded-3xl border border-sage-200/80 bg-white p-6 shadow-card">
            <Sprig className="pointer-events-none absolute -right-6 -top-6 h-28 rotate-[35deg] text-leaf-50" veins={false} />
            <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-leaf-600 text-white">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <p className="relative mt-5 text-xs font-bold uppercase tracking-widest text-leaf-600">Step {index + 1}</p>
            <h3 className="relative mt-1 font-display text-xl font-semibold">{title}</h3>
            <p className="relative mt-2 text-sm leading-relaxed text-sage-600">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function SellerCta() {
  return (
    <section className="relative overflow-hidden rounded-[2.5rem] bg-leaf-100">
      <div className="grid items-stretch lg:grid-cols-2">
        <div className="relative z-10 px-6 py-12 sm:px-12 lg:py-16">
          <p className="eyebrow">For farmers and producers</p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Sell your harvest to buyers across Chad</h2>
          <ul className="mt-6 space-y-3 text-sage-800">
            {[
              'List a product in two minutes, with photos',
              'Receive orders and chat with buyers in one place',
              'No fees — buyers pay you directly on delivery'
            ].map((point) => (
              <li key={point} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-leaf-600 text-white">
                  <Leaf className="h-3 w-3" aria-hidden />
                </span>
                {point}
              </li>
            ))}
          </ul>
          <ButtonLink to="/register?role=seller" size="lg" className="mt-8">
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
    </section>
  );
}

function HomeView() {
  const { user } = useAuth();
  const fresh = useQuery({
    queryKey: ['products', { sort: 'newest', pageSize: 8 }],
    queryFn: () => api('/api/products', { query: { sort: 'newest', pageSize: 8 } })
  });
  const sellers = useQuery({
    queryKey: ['sellers', 'top'],
    queryFn: () => api('/api/users', { query: { sort: 'rating', limit: 4 } }).then((d) => d.items)
  });
  const allSellers = useQuery({
    queryKey: ['sellers', 'count'],
    queryFn: () => api('/api/users', { query: { limit: 24 } }).then((d) => d.items.length)
  });

  return (
    <div className="container-page space-y-16 py-6 sm:space-y-20 sm:py-8">
      <Hero listingCount={fresh.data?.total} sellerCount={allSellers.data} />
      <CategoryRail />

      <section>
        <SectionHeader
          eyebrow="Just listed"
          title="Fresh this week"
          action={
            <Link to="/?view=all" className="flex items-center gap-1 text-sm font-semibold text-leaf-700 hover:text-leaf-800">
              See all <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          }
        />
        {fresh.isError ? (
          <ErrorState error={fresh.error} onRetry={fresh.refetch} />
        ) : (
          <ProductGrid items={fresh.data?.items || []} loading={fresh.isPending} />
        )}
      </section>

      {(sellers.isPending || sellers.data?.length > 0) && (
        <section>
          <SectionHeader eyebrow="Trusted by buyers" title="Top-rated producers" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {sellers.isPending
              ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-60 rounded-3xl" />)
              : sellers.data.map((seller) => <SellerCard key={seller.id} seller={seller} />)}
          </div>
        </section>
      )}

      <HowItWorks />
      {user?.role !== 'seller' && user?.role !== 'admin' && <SellerCta />}
    </div>
  );
}

/* ---------- Results ---------- */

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
            <span className="text-sage-400">–</span>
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

  const results = useInfiniteQuery({
    queryKey: ['products', 'infinite', query],
    queryFn: ({ pageParam }) => api('/api/products', { query: { ...query, page: pageParam, pageSize: 12 } }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
    placeholderData: keepPreviousData
  });

  const items = results.data?.pages.flatMap((page) => page.items) || [];
  const total = results.data?.pages[0]?.total ?? 0;
  const title = filters.q ? `“${filters.q}”` : filters.category ? categoryMeta(filters.category).label : 'All fresh products';

  const chips = [
    filters.q && { key: 'q', label: `“${filters.q}”` },
    filters.category && { key: 'category', label: categoryMeta(filters.category).label },
    (filters.minPrice || filters.maxPrice) && {
      key: 'price',
      label: filters.minPrice && filters.maxPrice
        ? `${formatCFA(filters.minPrice)} – ${formatCFA(filters.maxPrice)}`
        : filters.minPrice
          ? `From ${formatCFA(filters.minPrice)}`
          : `Up to ${formatCFA(filters.maxPrice)}`
    },
    filters.location && { key: 'location', label: filters.location },
    filters.inStock === 'true' && { key: 'inStock', label: 'In stock' }
  ].filter(Boolean);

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
                title="Nothing matches yet"
                action={
                  <Button variant="secondary" onClick={clearAll}>
                    Clear filters
                  </Button>
                }
              >
                Try a broader search or another category. New listings are added every day.
              </EmptyState>
            ) : (
              <>
                <ProductGrid
                  items={items}
                  loading={results.isPending}
                  className={cx('lg:grid-cols-3 xl:grid-cols-3', results.isPlaceholderData && 'opacity-60 transition-opacity')}
                />
                {results.hasNextPage && (
                  <div className="mt-12 flex flex-col items-center gap-2">
                    <Button variant="secondary" size="lg" onClick={() => results.fetchNextPage()} loading={results.isFetchingNextPage}>
                      Show more
                    </Button>
                    <p className="text-xs text-sage-500">
                      Showing {items.length} of {total}
                    </p>
                  </div>
                )}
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
