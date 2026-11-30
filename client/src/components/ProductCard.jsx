import { ShoppingCart, Star } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { cx } from '../lib/cx';
import ProductImage from './ProductImage';
import { Badge, Price, Skeleton } from './ui';

const NEW_FOR_MS = 3 * 24 * 60 * 60 * 1000;

/** Round "+" that adds one unit to the cart, then shows how many are in it. */
function QuickAdd({ product }) {
  const { user } = useAuth();
  const cart = useCart();
  const toast = useToast();
  const [bump, setBump] = useState(0);

  const inCart = cart.quantityOf(product.id);
  const blocked = product.stock <= 0 || user?.id === product.sellerId || user?.role === 'admin';
  if (blocked && !inCart) return null;
  const canAdd = !blocked && inCart < product.stock;

  const add = (event) => {
    event.preventDefault();
    if (!canAdd) return;
    cart.add(product, 1);
    setBump((n) => n + 1);
    toast.success(`${product.name} added to your cart`, { label: 'View cart', onClick: cart.openDrawer });
  };

  return (
    <button
      type="button"
      onClick={add}
      disabled={!canAdd}
      className={cx(
        'pointer-events-auto absolute bottom-3 right-3 flex h-10 min-w-10 items-center justify-center rounded-full px-2 shadow-lift transition-all hover:scale-105 disabled:hover:scale-100',
        inCart ? 'bg-leaf-600 text-white' : 'bg-white text-leaf-700 hover:bg-leaf-600 hover:text-white'
      )}
      aria-label={inCart ? `${inCart} in cart, add one more ${product.name}` : `Add ${product.name} to cart`}
    >
      {inCart ? (
        <span key={bump} className="animate-pop text-sm font-bold">
          {inCart}
        </span>
      ) : (
        <ShoppingCart className="h-5 w-5" strokeWidth={2.25} />
      )}
    </button>
  );
}

export default function ProductCard({ product, showSeller = true, className }) {
  const soldOut = product.stock <= 0;
  const lowStock = !soldOut && product.stock <= 5;
  const isNew = Date.now() - new Date(product.createdAt).getTime() < NEW_FOR_MS;

  return (
    <article className={cx('group relative', className)}>
      <Link to={`/products/${product.id}`} className="block rounded-3xl">
        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-sage-100">
          <ProductImage
            product={product}
            className={cx('h-full w-full transition duration-500 group-hover:scale-[1.04]', soldOut && 'opacity-60 grayscale-[35%]')}
          />
          <div className="absolute left-3 top-3 flex gap-1.5">
            {soldOut ? (
              <Badge tone="dark">Sold out</Badge>
            ) : lowStock ? (
              <Badge tone="white">Only {product.stock} left</Badge>
            ) : isNew ? (
              <Badge tone="white">New</Badge>
            ) : null}
          </div>
        </div>
        <div className="px-1 pt-3">
          <Price amount={product.price} unit={product.unit} />
          <h3 className="mt-0.5 line-clamp-1 font-medium text-sage-900 transition-colors group-hover:text-leaf-700">{product.name}</h3>
          <p className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-sage-600">
            {showSeller && product.seller?.ratingCount > 0 && (
              <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-leaf-950">
                <Star className="h-3 w-3 fill-sun-400 text-sun-400" aria-hidden />
                {Number(product.seller.ratingAvg).toFixed(1)}
              </span>
            )}
            {showSeller && product.seller && <span className="truncate">{product.seller.name}</span>}
            {showSeller && product.seller && product.location && <span aria-hidden>·</span>}
            {product.location && <span className="truncate">{product.location}</span>}
          </p>
        </div>
      </Link>
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[4/3]">
        <QuickAdd product={product} />
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <Skeleton className="aspect-[4/3] rounded-3xl" />
      <Skeleton className="mt-3 h-5 w-24" />
      <Skeleton className="mt-2 h-4 w-3/4" />
      <Skeleton className="mt-2 h-3 w-1/2" />
    </div>
  );
}
