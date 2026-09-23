import { useQuery } from '@tanstack/react-query';
import { Banknote, CalendarDays, ChevronRight, MapPin, MessageCircle, Pencil, ShoppingBag, Truck } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Sprig } from '../components/Botanical';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import ReportButton from '../components/ReportDialog';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Price,
  QuantityStepper,
  Rating,
  SectionHeader,
  Skeleton
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useStartConversation } from '../hooks/useStartConversation';
import { api } from '../lib/api';
import { categoryMeta, PRODUCT_STATUS } from '../lib/constants';
import { cx } from '../lib/cx';
import { formatCFA, formatDate, formatNumber, timeAgo } from '../lib/format';

function StockMeter({ product }) {
  if (product.stock <= 0) return <Badge tone="stone">Sold out</Badge>;
  const low = product.stock <= 5;
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-sage-200">
        <div
          className={cx('h-full rounded-full', low ? 'bg-sun-500' : 'bg-leaf-500')}
          style={{ width: `${Math.min(100, Math.max(8, (product.stock / 100) * 100))}%` }}
        />
      </div>
      <span className={cx('text-sm font-semibold', low ? 'text-sun-700' : 'text-leaf-700')}>
        {low ? `Only ${product.stock} ${product.unit} left` : `${formatNumber(product.stock)} ${product.unit} available`}
      </span>
    </div>
  );
}

function ProductRow({ title, eyebrow, items, action }) {
  if (!items.length) return null;
  return (
    <section className="mt-20">
      <SectionHeader eyebrow={eyebrow} title={title} action={action} />
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}

function SellerPanel({ product }) {
  const { user } = useAuth();
  const { start, isPending } = useStartConversation();
  const profile = useQuery({
    queryKey: ['user', product.sellerId],
    queryFn: () => api(`/api/users/${product.sellerId}`).then((d) => d.user)
  });
  const seller = { ...product.seller, ...(profile.data || {}) };

  return (
    <Card className="relative overflow-hidden p-6 sm:p-8">
      <Sprig className="pointer-events-none absolute -right-4 -top-10 h-44 rotate-[30deg] text-leaf-50" veins={false} />
      <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
        <Avatar user={seller} size="xl" />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Sold by</p>
          <Link to={`/sellers/${seller.id}`} className="mt-1 block font-display text-2xl font-semibold text-leaf-950 hover:text-leaf-700">
            {seller.name}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-sage-600">
            <Rating value={seller.ratingAvg} count={seller.ratingCount} />
            {seller.location && (
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden />
                {seller.location}
              </span>
            )}
            {seller.createdAt && (
              <span className="flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden />
                Selling since {formatDate(seller.createdAt)}
              </span>
            )}
            {seller.deliveredOrders > 0 && <span>{formatNumber(seller.deliveredOrders)} orders delivered</span>}
          </div>
          {seller.bio && <p className="mt-3 max-w-2xl text-sage-700">{seller.bio}</p>}
        </div>
        <div className="flex gap-2 sm:flex-col">
          <ButtonLink to={`/sellers/${seller.id}`} variant="secondary">
            Visit shop
          </ButtonLink>
          {user?.id !== seller.id && (
            <Button variant="soft" onClick={() => start(seller.id, product)} loading={isPending}>
              <MessageCircle className="h-4 w-4" aria-hidden /> Message
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}

function ProductSkeleton() {
  return (
    <div className="container-page py-8">
      <Skeleton className="h-4 w-48" />
      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[1.1fr_1fr]">
        <Skeleton className="aspect-square rounded-[2.5rem]" />
        <div className="space-y-4">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-12 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-36 w-full rounded-3xl" />
        </div>
      </div>
    </div>
  );
}

export default function ProductPage() {
  const productId = Number(useParams().id);
  const { user } = useAuth();
  const cart = useCart();
  const toast = useToast();
  const { start: startConversation, isPending: opening } = useStartConversation();
  const [quantity, setQuantity] = useState(1);

  const query = useQuery({
    queryKey: ['product', productId],
    queryFn: () => api(`/api/products/${productId}`).then((d) => d.product)
  });
  const product = query.data;

  const fromSeller = useQuery({
    queryKey: ['products', { sellerId: product?.sellerId, pageSize: 5 }],
    queryFn: () => api('/api/products', { query: { sellerId: product.sellerId, pageSize: 5 } }),
    enabled: Boolean(product)
  });
  const similar = useQuery({
    queryKey: ['products', { category: product?.category, pageSize: 9 }],
    queryFn: () => api('/api/products', { query: { category: product.category, pageSize: 9 } }),
    enabled: Boolean(product)
  });
  const fresh = useQuery({
    queryKey: ['products', { sort: 'newest', pageSize: 8 }],
    queryFn: () => api('/api/products', { query: { sort: 'newest', pageSize: 8 } }),
    enabled: Boolean(product)
  });

  if (query.isPending) return <ProductSkeleton />;
  if (query.isError) {
    return (
      <div className="container-page py-12">
        {query.error.status === 404 ? (
          <EmptyState title="This listing is no longer available" action={<ButtonLink to="/">Back to the market</ButtonLink>}>
            The seller may have sold out or removed it.
          </EmptyState>
        ) : (
          <ErrorState error={query.error} onRetry={query.refetch} />
        )}
      </div>
    );
  }

  const category = categoryMeta(product.category);
  const isOwner = user?.id === product.sellerId;
  const canBuy = product.status === 'active' && product.stock > 0 && !isOwner && user?.role !== 'admin';
  const inCart = cart.quantityOf(product.id);
  const maxAddable = Math.max(0, product.stock - inCart);
  const chosen = Math.min(quantity, Math.max(1, maxAddable));

  const addToCart = () => {
    cart.add(product, chosen);
    toast.success(`Added ${chosen} ${product.unit} of ${product.name}`, { label: 'View cart', onClick: cart.openDrawer });
    setQuantity(1);
  };

  const moreFromSeller = (fromSeller.data?.items || []).filter((p) => p.id !== product.id).slice(0, 4);
  // Same category first, topped up with other fresh listings so the row is never sparse.
  const shown = new Set([product.id, ...moreFromSeller.map((p) => p.id)]);
  const alsoLike = [...(similar.data?.items || []), ...(fresh.data?.items || [])]
    .filter((p) => !shown.has(p.id) && shown.add(p.id))
    .slice(0, 4);

  return (
    <div className="container-page py-6 sm:py-8">
      <nav className="flex items-center gap-1.5 text-sm text-sage-600" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-leaf-800">
          Market
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-sage-400" aria-hidden />
        <Link to={`/?category=${product.category}`} className="hover:text-leaf-800">
          {category.label}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-sage-400" aria-hidden />
        <span className="truncate font-medium text-leaf-950">{product.name}</span>
      </nav>

      {product.status !== 'active' && (
        <Alert tone="amber" className="mt-4">
          This listing is {PRODUCT_STATUS[product.status].label.toLowerCase()} and not visible to buyers.
        </Alert>
      )}

      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        <div className="relative">
          <div className="absolute -inset-3 rotate-[-2deg] rounded-[3rem] bg-leaf-100 sm:-inset-4" aria-hidden />
          <Sprig className="absolute -right-6 -top-8 z-10 h-36 rotate-[28deg] text-leaf-500 drop-shadow-sm" />
          <ProductImage product={product} className="relative aspect-square w-full rounded-[2.5rem] shadow-lift" iconClassName="h-24 w-24" />
        </div>

        <div className="lg:sticky lg:top-28 lg:self-start">
          <Link
            to={`/?category=${product.category}`}
            className="inline-flex items-center gap-2 rounded-full bg-leaf-50 px-3 py-1 text-sm font-semibold text-leaf-700 ring-1 ring-inset ring-leaf-600/15 hover:bg-leaf-100"
          >
            <category.icon className="h-4 w-4" aria-hidden />
            {category.label}
          </Link>
          <h1 className="mt-4 font-display text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{product.name}</h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-sage-600">
            by{' '}
            <Link to={`/sellers/${product.sellerId}`} className="font-semibold text-leaf-800 hover:underline">
              {product.seller.name}
            </Link>
            <span aria-hidden>·</span>
            <Rating value={product.seller.ratingAvg} count={product.seller.ratingCount} />
            {product.location && (
              <>
                <span aria-hidden>·</span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" aria-hidden />
                  {product.location}
                </span>
              </>
            )}
          </p>

          <Card className="mt-6 p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <Price amount={product.price} unit={product.unit} size="xl" />
              <StockMeter product={product} />
            </div>

            {isOwner ? (
              <ButtonLink to={`/seller/listings/${product.id}/edit`} variant="secondary" block size="lg" className="mt-6">
                <Pencil className="h-4 w-4" aria-hidden /> Edit this listing
              </ButtonLink>
            ) : canBuy ? (
              <>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <QuantityStepper value={chosen} onChange={setQuantity} max={Math.max(1, maxAddable)} />
                  <p className="text-sm text-sage-600">
                    Total <span className="text-base font-bold text-leaf-950">{formatCFA(product.price * chosen)}</span>
                  </p>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <Button size="lg" onClick={addToCart} disabled={maxAddable === 0}>
                    <ShoppingBag className="h-5 w-5" aria-hidden />
                    {maxAddable === 0 ? 'All stock in your cart' : 'Add to cart'}
                  </Button>
                  <Button size="lg" variant="secondary" onClick={() => startConversation(product.sellerId, product)} loading={opening}>
                    <MessageCircle className="h-5 w-5" aria-hidden /> Ask the seller
                  </Button>
                </div>
                {inCart > 0 && (
                  <p className="mt-3 text-sm text-sage-600">
                    {inCart} {product.unit} already in your{' '}
                    <button type="button" onClick={cart.openDrawer} className="font-semibold text-leaf-700 hover:underline">
                      cart
                    </button>
                  </p>
                )}
              </>
            ) : (
              product.stock <= 0 &&
              user?.role !== 'admin' && (
                <Button variant="secondary" block size="lg" className="mt-6" onClick={() => startConversation(product.sellerId, product)} loading={opening}>
                  <MessageCircle className="h-4 w-4" aria-hidden /> Ask when it’s back in stock
                </Button>
              )
            )}
          </Card>

          <ul className="mt-6 space-y-3 text-sm">
            {[
              [Banknote, 'Pay in cash on delivery', 'Nothing is charged online.'],
              [Truck, 'Delivery arranged with the seller', product.location ? `Available in ${product.location}. Agree on the details in chat.` : 'Agree on the details in chat.'],
              [MessageCircle, 'Questions before you buy?', 'Ask the seller in chat before you order.']
            ].map(([Icon, title, text]) => (
              <li key={title} className="flex gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-leaf-50 text-leaf-700">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span>
                  <span className="block font-semibold text-leaf-950">{title}</span>
                  <span className="text-sage-600">{text}</span>
                </span>
              </li>
            ))}
          </ul>
          {!isOwner && (
            <div className="mt-6">
              <ReportButton targetType="product" targetId={product.id} label="Report this listing" />
            </div>
          )}
        </div>
      </div>

      <section className="mt-16 grid grid-cols-1 gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        <div>
          <h2 className="font-display text-2xl font-semibold">About this product</h2>
          <p className="mt-4 whitespace-pre-line text-[17px] leading-relaxed text-sage-800">
            {product.description || 'The seller has not added a description yet. Ask them in chat for details.'}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-px self-start overflow-hidden rounded-3xl border border-sage-200 bg-sage-200 text-sm">
          {[
            ['Category', category.label],
            ['Sold per', product.unit],
            ['Available', product.stock > 0 ? `${formatNumber(product.stock)} ${product.unit}` : 'Sold out'],
            ['Location', product.location || 'Not specified'],
            ['Listed', timeAgo(product.createdAt)],
            ['Payment', 'Cash on delivery']
          ].map(([label, value]) => (
            <div key={label} className="bg-white p-4">
              <dt className="text-xs font-semibold uppercase tracking-wider text-sage-500">{label}</dt>
              <dd className="mt-1 font-semibold text-leaf-950 first-letter:uppercase">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-16">
        <SellerPanel product={product} />
      </div>

      <ProductRow
        eyebrow="Same seller"
        title={`More from ${product.seller.name}`}
        items={moreFromSeller}
        action={
          <Link to={`/sellers/${product.sellerId}`} className="text-sm font-semibold text-leaf-700 hover:text-leaf-800">
            View shop
          </Link>
        }
      />
      <ProductRow eyebrow="Fresh picks" title="You might also like" items={alsoLike} />

      {canBuy && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-sage-200 bg-white/95 px-4 py-3 pb-safe backdrop-blur-xl md:hidden">
          <div className="min-w-0 flex-1">
            <Price amount={product.price} unit={product.unit} />
            <p className="truncate text-xs text-sage-500">{product.seller.name}</p>
          </div>
          <Button size="lg" onClick={addToCart} disabled={maxAddable === 0}>
            <ShoppingBag className="h-5 w-5" aria-hidden /> Add
          </Button>
        </div>
      )}
    </div>
  );
}
