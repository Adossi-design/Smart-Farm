import { useQueries } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { api } from '../lib/api';

/** Groups cart lines by seller, since each seller receives a separate order. */
export function groupBySeller(items) {
  const groups = new Map();
  for (const item of items) {
    const key = item.product.sellerId;
    if (!groups.has(key)) groups.set(key, { sellerId: key, sellerName: item.product.sellerName, items: [] });
    groups.get(key).items.push(item);
  }
  return [...groups.values()];
}

/** Re-fetches every listing in the cart so prices and stock are current. */
export function useFreshCart() {
  const cart = useCart();
  const results = useQueries({
    queries: cart.items.map((item) => ({
      queryKey: ['product', item.product.id],
      queryFn: () => api(`/api/products/${item.product.id}`).then((d) => d.product),
      retry: false
    }))
  });

  const freshness = results.map((r) => `${r.dataUpdatedAt}:${r.errorUpdatedAt}`).join('|');

  useEffect(() => {
    results.forEach((result, index) => {
      const item = cart.items[index];
      if (!item || !result.data) return;
      cart.refresh(result.data);
      if (result.data.stock > 0 && item.quantity > result.data.stock) cart.setQuantity(item.product.id, result.data.stock);
    });
    // Runs when any listing finishes (re)loading; `results` itself is a new array every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [freshness]);

  const problems = new Map();
  results.forEach((result, index) => {
    const item = cart.items[index];
    if (!item) return;
    const product = result.data;
    if (result.error?.status === 404 || (product && (product.status !== 'active' || product.stock <= 0))) {
      problems.set(item.product.id, 'No longer available');
    } else if (product && item.quantity > product.stock) {
      problems.set(item.product.id, `Only ${product.stock} ${product.unit} available`);
    }
  });

  return { ...cart, problems, checking: results.some((r) => r.isFetching) };
}

/** Why checkout is blocked, if it is. */
export function useCheckoutBlocker(cart) {
  const { user } = useAuth();
  if (user?.role === 'admin') return 'Administrator accounts cannot place orders.';
  if (cart.problems.size > 0) return 'Please remove unavailable items before checking out.';
  if (user && cart.items.some((item) => item.product.sellerId === user.id)) {
    return 'Your cart contains your own listing. Please remove it to continue.';
  }
  return null;
}
