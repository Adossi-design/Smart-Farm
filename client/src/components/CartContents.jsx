import { ShoppingBasket, Store, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { groupBySeller, useCheckoutBlocker, useFreshCart } from '../hooks/useFreshCart';
import { formatCFA } from '../lib/format';
import ProductImage from './ProductImage';
import { Alert, Button, Drawer, EmptyState, QuantityStepper } from './ui';

/** Cart items grouped by seller, with quantity controls and availability warnings. */
export function CartLines({ cart, onNavigate }) {
  return (
    <div className="divide-y divide-sage-100">
      {groupBySeller(cart.items).map((group) => (
        <section key={group.sellerId} className="py-4 first:pt-0 last:pb-0">
          <div className="mb-3 flex items-center justify-between gap-3">
            <Link
              to={`/sellers/${group.sellerId}`}
              onClick={onNavigate}
              className="flex min-w-0 items-center gap-2 text-sm font-semibold text-leaf-950 hover:text-leaf-700"
            >
              <Store className="h-4 w-4 shrink-0 text-leaf-600" aria-hidden />
              <span className="truncate">{group.sellerName}</span>
            </Link>
            <span className="text-sm font-semibold text-sage-700">
              {formatCFA(group.items.reduce((sum, item) => sum + item.product.price * item.quantity, 0))}
            </span>
          </div>
          <ul className="space-y-3">
            {group.items.map(({ product, quantity }) => {
              const problem = cart.problems.get(product.id);
              return (
                <li key={product.id} className="flex gap-3">
                  <Link to={`/products/${product.id}`} onClick={onNavigate} className="shrink-0">
                    <ProductImage product={product} className="h-20 w-20 rounded-2xl" iconClassName="h-7 w-7" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/products/${product.id}`}
                        onClick={onNavigate}
                        className="line-clamp-2 text-sm font-semibold text-leaf-950 hover:text-leaf-700"
                      >
                        {product.name}
                      </Link>
                      <button
                        type="button"
                        onClick={() => cart.remove(product.id)}
                        className="-mr-1 rounded-full p-1.5 text-sage-400 hover:bg-clay-50 hover:text-clay-600"
                        aria-label={`Remove ${product.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-xs text-sage-600">
                      {formatCFA(product.price)} / {product.unit}
                    </p>
                    {problem ? (
                      <p className="mt-2 text-sm font-medium text-clay-600">{problem}</p>
                    ) : (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <QuantityStepper size="sm" value={quantity} max={product.stock} onChange={(next) => cart.setQuantity(product.id, next)} />
                        <span className="text-sm font-bold text-leaf-950">{formatCFA(product.price * quantity)}</span>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** The slide-over cart, opened from the header or after adding an item. */
export default function CartDrawer() {
  const { drawerOpen, closeDrawer } = useCart();
  return drawerOpen ? <OpenCartDrawer onClose={closeDrawer} /> : null;
}

function OpenCartDrawer({ onClose }) {
  const cart = useFreshCart();
  const navigate = useNavigate();
  const blocker = useCheckoutBlocker(cart);
  const sellers = groupBySeller(cart.items).length;

  return (
    <Drawer
      open
      onClose={onClose}
      title={cart.count ? `Your cart (${cart.count})` : 'Your cart'}
      footer={
        cart.items.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-sage-600">Total · pay on delivery</span>
              <span className="text-xl font-bold text-leaf-950">{formatCFA(cart.subtotal)}</span>
            </div>
            {blocker && <Alert className="py-2">{blocker}</Alert>}
            <Button
              block
              size="lg"
              disabled={Boolean(blocker)}
              onClick={() => {
                onClose();
                navigate('/checkout');
              }}
            >
              Checkout
            </Button>
            {sellers > 1 && <p className="text-center text-xs text-sage-500">Split into {sellers} orders, one per seller.</p>}
          </div>
        )
      }
    >
      {cart.items.length === 0 ? (
        <EmptyState
          icon={ShoppingBasket}
          title="Your cart is empty"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                onClose();
                navigate('/');
              }}
            >
              Browse the market
            </Button>
          }
        >
          Add fresh products from any seller and complete a single checkout.
        </EmptyState>
      ) : (
        <div className="px-5 py-5">
          <CartLines cart={cart} onNavigate={onClose} />
        </div>
      )}
    </Drawer>
  );
}
