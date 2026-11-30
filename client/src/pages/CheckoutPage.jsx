import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Banknote, CheckCircle2, MapPin, Store } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import ProductImage from '../components/ProductImage';
import { Alert, Button, Card, Field, Input, Textarea } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { groupBySeller, useCheckoutBlocker, useFreshCart } from '../hooks/useFreshCart';
import { api } from '../lib/api';
import { formatCFA } from '../lib/format';

function StepCard({ number, title, children }) {
  return (
    <Card className="p-6 sm:p-7">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-leaf-600 text-sm font-bold text-white">{number}</span>
        <h2 className="font-display text-xl font-semibold">{title}</h2>
      </div>
      {children}
    </Card>
  );
}

export default function CheckoutPage() {
  const { user } = useAuth();
  const cart = useFreshCart();
  const blocker = useCheckoutBlocker(cart);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ deliveryAddress: '', contactPhone: user?.phone || '', note: '' });
  const [errors, setErrors] = useState({});

  const placeOrder = useMutation({
    mutationFn: () =>
      api('/api/orders', {
        method: 'POST',
        body: {
          items: cart.items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
          ...form
        }
      }),
    onSuccess: (data) => {
      cart.clear();
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['product'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      navigate('/checkout/success', { replace: true, state: { orders: data.orders } });
    },
    onError: (error) => {
      if (error.details?.productId) queryClient.invalidateQueries({ queryKey: ['product', error.details.productId] });
    }
  });

  if (cart.items.length === 0 && !placeOrder.isSuccess) return <Navigate to="/cart" replace />;

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const submit = (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (form.deliveryAddress.trim().length < 5) nextErrors.deliveryAddress = 'Please enter the delivery address for your order';
    if (form.contactPhone.trim().length < 6) nextErrors.contactPhone = 'Please enter a telephone number the seller can call';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) placeOrder.mutate();
  };

  const groups = groupBySeller(cart.items);

  return (
    <div className="container-page py-8 sm:py-10">
      <Link to="/cart" className="inline-flex items-center gap-1.5 text-sm font-semibold text-sage-600 hover:text-leaf-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to cart
      </Link>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">Checkout</h1>
      <p className="mt-2 text-sage-600">Nearly complete, {user.name.split(' ')[0]}. Please tell the seller where to deliver your order.</p>

      <form onSubmit={submit} className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_400px] lg:items-start" noValidate>
        <div className="space-y-6">
          <StepCard number="1" title="Delivery details">
            <div className="space-y-5">
              <Field label="Delivery address" error={errors.deliveryAddress} hint="Include your neighbourhood, street and a landmark to help the seller find you.">
                {(props) => (
                  <Textarea {...props} rows={3} value={form.deliveryAddress} onChange={set('deliveryAddress')} maxLength={300} placeholder="e.g. Moursal, near the big mosque, blue gate" />
                )}
              </Field>
              <Field label="Phone number" error={errors.contactPhone} hint="The seller will call this number to arrange delivery.">
                {(props) => <Input {...props} type="tel" autoComplete="tel" value={form.contactPhone} onChange={set('contactPhone')} maxLength={30} />}
              </Field>
              <Field label="Note for the seller" optional>
                {(props) => (
                  <Textarea {...props} rows={2} value={form.note} onChange={set('note')} maxLength={500} placeholder="Preferred delivery time, gate code and similar details" />
                )}
              </Field>
            </div>
          </StepCard>

          <StepCard number="2" title="Payment">
            <div className="flex items-start gap-4 rounded-2xl border-2 border-leaf-500 bg-leaf-50 p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-leaf-700 shadow-sm">
                <Banknote className="h-5 w-5" aria-hidden />
              </span>
              <div className="flex-1">
                <p className="font-semibold text-leaf-950">Cash on delivery</p>
                <p className="mt-0.5 text-sm text-leaf-800">Pay each seller when your order arrives. No payment is taken now.</p>
              </div>
              <CheckCircle2 className="h-6 w-6 shrink-0 text-leaf-600" aria-label="Selected" />
            </div>
          </StepCard>
        </div>

        <Card className="p-6 lg:sticky lg:top-28">
          <h2 className="font-display text-xl font-semibold">Your order</h2>
          <div className="mt-5 space-y-5">
            {groups.map((group) => (
              <div key={group.sellerId}>
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sage-500">
                  <Store className="h-3.5 w-3.5" aria-hidden /> {group.sellerName}
                </p>
                <ul className="mt-2.5 space-y-2.5">
                  {group.items.map(({ product, quantity }) => (
                    <li key={product.id} className="flex items-center gap-3 text-sm">
                      <ProductImage product={product} className="h-12 w-12 shrink-0 rounded-xl" iconClassName="h-5 w-5" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-leaf-950">{product.name}</span>
                        <span className="text-xs text-sage-500">
                          {quantity} {product.unit} × {formatCFA(product.price)}
                        </span>
                      </span>
                      <span className="font-semibold">{formatCFA(product.price * quantity)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-baseline justify-between border-t border-sage-100 pt-5">
            <span className="font-semibold text-leaf-950">Total</span>
            <span className="text-2xl font-bold text-leaf-950">{formatCFA(cart.subtotal)}</span>
          </div>
          {groups.length > 1 && <p className="mt-1 text-right text-xs text-sage-500">Sent as {groups.length} orders, one per seller.</p>}
          {form.deliveryAddress.trim().length >= 5 && (
            <p className="mt-4 flex items-start gap-2 rounded-2xl bg-sage-50 p-3 text-sm text-sage-700">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" aria-hidden />
              {form.deliveryAddress}
            </p>
          )}

          {blocker && (
            <Alert className="mt-4">
              {blocker}{' '}
              <Link to="/cart" className="font-semibold underline">
                Review your cart
              </Link>
            </Alert>
          )}
          {placeOrder.isError && (
            <Alert className="mt-4">
              {placeOrder.error.message}
              {placeOrder.error.details?.productId && (
                <>
                  {' '}
                  <Link to="/cart" className="font-semibold underline">
                    Update your cart
                  </Link>
                </>
              )}
            </Alert>
          )}
          <Button type="submit" block size="lg" className="mt-5" loading={placeOrder.isPending} disabled={Boolean(blocker)}>
            Place order · {formatCFA(cart.subtotal)}
          </Button>
          <p className="mt-3 text-center text-xs text-sage-500">By placing this order, you agree to pay the seller on delivery.</p>
        </Card>
      </form>
    </div>
  );
}
