import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { local } from '../lib/storage';

const CART_KEY = 'toumai.cart';
const CartContext = createContext(null);

// A snapshot of the listing is kept so the cart can render offline; the cart page refreshes it.
const snapshot = (product) => ({
  id: product.id,
  name: product.name,
  price: product.price,
  unit: product.unit,
  stock: product.stock,
  imageUrl: product.imageUrl,
  category: product.category,
  sellerId: product.sellerId,
  sellerName: product.seller?.name || product.sellerName || 'Seller'
});

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    const stored = local.get(CART_KEY, []);
    return Array.isArray(stored) ? stored : [];
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    local.set(CART_KEY, items);
  }, [items]);

  const add = useCallback((product, quantity = 1) => {
    setItems((current) => {
      const existing = current.find((item) => item.product.id === product.id);
      if (existing) {
        return current.map((item) =>
          item.product.id === product.id
            ? { product: snapshot(product), quantity: Math.min(item.quantity + quantity, product.stock) }
            : item
        );
      }
      return [...current, { product: snapshot(product), quantity: Math.min(quantity, product.stock) }];
    });
  }, []);

  const setQuantity = useCallback((productId, quantity) => {
    setItems((current) =>
      current.map((item) => (item.product.id === productId ? { ...item, quantity: Math.max(1, quantity) } : item))
    );
  }, []);

  const refresh = useCallback((product) => {
    setItems((current) =>
      current.map((item) => (item.product.id === product.id ? { ...item, product: snapshot(product) } : item))
    );
  }, []);

  const remove = useCallback((productId) => {
    setItems((current) => current.filter((item) => item.product.id !== productId));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const value = useMemo(
    () => ({
      items,
      count: items.reduce((sum, item) => sum + item.quantity, 0),
      lineCount: items.length,
      subtotal: items.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
      quantityOf: (productId) => items.find((item) => item.product.id === productId)?.quantity || 0,
      add,
      setQuantity,
      refresh,
      remove,
      clear,
      drawerOpen,
      openDrawer,
      closeDrawer
    }),
    [items, add, setQuantity, refresh, remove, clear, drawerOpen, openDrawer, closeDrawer]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used inside CartProvider');
  return context;
}
