import { ArrowLeft, Banknote, ShoppingBasket } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { CartLines } from '../components/CartContents';
import { Alert, Button, ButtonLink, Card, EmptyState, PageHeader } from '../components/ui';
import { groupBySeller, useCheckoutBlocker, useFreshCart } from '../hooks/useFreshCart';
import { formatCFA } from '../lib/format';

export default function CartPage() {
  const navigate = useNavigate();
  const cart = useFreshCart();
  const blocker = useCheckoutBlocker(cart);

  if (cart.items.length === 0) {
    return (
      <div className="container-page py-12">
        <EmptyState icon={ShoppingBasket} title="Your cart is empty" action={<ButtonLink to="/">Browse the market</ButtonLink>}>
          Add fresh products from any seller and complete a single checkout.
        </EmptyState>
      </div>
    );
  }

  const sellers = groupBySeller(cart.items).length;

  return (
    <div className="container-page py-8 sm:py-10">
      <PageHeader
        eyebrow="Cart"
        title="Your cart"
        subtitle={`${cart.lineCount} item${cart.lineCount === 1 ? '' : 's'} from ${sellers} seller${sellers === 1 ? '' : 's'}`}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
        <Card className="p-5 sm:p-7">
          <CartLines cart={cart} />
        </Card>

        <Card className="p-6 lg:sticky lg:top-28">
          <h2 className="font-display text-xl font-semibold">Summary</h2>
          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-sage-600">Items</dt>
              <dd className="font-medium">{formatCFA(cart.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sage-600">Delivery</dt>
              <dd className="text-sage-600">To be arranged with each seller</dd>
            </div>
            <div className="flex items-baseline justify-between border-t border-sage-100 pt-4">
              <dt className="font-semibold text-leaf-950">Total</dt>
              <dd className="text-2xl font-bold text-leaf-950">{formatCFA(cart.subtotal)}</dd>
            </div>
          </dl>
          <p className="mt-5 flex gap-3 rounded-2xl bg-leaf-50 p-4 text-sm text-leaf-900">
            <Banknote className="h-5 w-5 shrink-0 text-leaf-600" aria-hidden />
            {sellers > 1
              ? `Your cart becomes ${sellers} orders, one per seller. Pay each seller in cash on delivery.`
              : 'Please pay the seller in cash when your order is delivered.'}
          </p>
          {blocker && <Alert className="mt-4">{blocker}</Alert>}
          <Button block size="lg" className="mt-5" disabled={Boolean(blocker)} onClick={() => navigate('/checkout')}>
            Go to checkout
          </Button>
          <Link to="/" className="mt-4 flex items-center justify-center gap-1.5 text-sm font-semibold text-sage-600 hover:text-leaf-800">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Continue shopping
          </Link>
        </Card>
      </div>
    </div>
  );
}
