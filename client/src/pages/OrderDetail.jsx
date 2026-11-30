import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Banknote, Check, MapPin, MessageCircle, Phone, StickyNote, Store, X } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { OrderActions, OrderStatusBadge } from '../components/OrderCard';
import ProductImage from '../components/ProductImage';
import { Avatar, ButtonLink, Button, Card, EmptyState, ErrorState, Spinner, Stars } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useStartConversation } from '../hooks/useStartConversation';
import { api } from '../lib/api';
import { ORDER_STATUS, ORDER_STEPS, ORDER_STEP_TIME } from '../lib/constants';
import { cx } from '../lib/cx';
import { formatCFA, formatDateTime } from '../lib/format';

function Timeline({ order }) {
  const cancelled = order.status === 'cancelled';
  const current = ORDER_STEPS.indexOf(order.status);
  const steps = cancelled
    ? [...ORDER_STEPS.filter((step) => step === 'pending' || order[ORDER_STEP_TIME[step]]), 'cancelled']
    : ORDER_STEPS;

  return (
    <ol className="relative">
      {steps.map((step, index) => {
        const time = step === 'cancelled' ? order.cancelledAt : order[ORDER_STEP_TIME[step]];
        const done = cancelled ? true : index <= current;
        const isCurrent = cancelled ? step === 'cancelled' : index === current;
        const last = index === steps.length - 1;
        return (
          <li key={step} className="relative flex gap-4 pb-7 last:pb-0">
            {!last && <span className={cx('absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5', done && !isCurrent ? 'bg-leaf-400' : 'bg-sage-200')} />}
            <span
              className={cx(
                'relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                step === 'cancelled'
                  ? 'bg-clay-500 text-white'
                  : done
                    ? 'bg-leaf-600 text-white'
                    : 'bg-sage-100 text-sage-400',
                isCurrent && step !== 'cancelled' && 'ring-4 ring-leaf-100'
              )}
            >
              {step === 'cancelled' ? <X className="h-4 w-4" aria-hidden /> : done ? <Check className="h-4 w-4" strokeWidth={3} aria-hidden /> : <span className="h-2 w-2 rounded-full bg-sage-300" />}
            </span>
            <div className="pt-1">
              <p className={cx('font-semibold', done ? 'text-leaf-950' : 'text-sage-400')}>{ORDER_STATUS[step].label}</p>
              <p className={cx('text-sm', done ? 'text-sage-600' : 'text-sage-400')}>
                {step === 'cancelled' ? `Cancelled by the ${order.cancelledBy || 'seller'}. The items were returned to stock.` : ORDER_STATUS[step].description}
              </p>
              {time && <p className="mt-0.5 text-xs font-medium text-sage-500">{formatDateTime(time)}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export default function OrderDetail() {
  const orderId = Number(useParams().id);
  const { user } = useAuth();
  const { start, isPending } = useStartConversation();

  const query = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => api(`/api/orders/${orderId}`).then((d) => d.order)
  });

  if (query.isPending) return <Spinner className="py-32" />;
  if (query.isError) {
    return (
      <div className="container-page py-12">
        {query.error.status === 404 ? (
          <EmptyState title="Order not found" action={<ButtonLink to="/orders">Back to orders</ButtonLink>} />
        ) : (
          <ErrorState error={query.error} onRetry={query.refetch} />
        )}
      </div>
    );
  }

  const order = query.data;
  const perspective = order.sellerId === user.id ? 'seller' : 'buyer';
  const isSeller = perspective === 'seller';
  const counterpart = isSeller ? order.buyer : order.seller;
  const active = !['delivered', 'cancelled'].includes(order.status);
  const phone = isSeller ? order.contactPhone : order.seller?.phone;

  return (
    <div className="container-page py-8 sm:py-10">
      <Link to={isSeller ? '/seller' : '/orders'} className="inline-flex items-center gap-1.5 text-sm font-semibold text-sage-600 hover:text-leaf-800">
        <ArrowLeft className="h-4 w-4" aria-hidden /> {isSeller ? 'Seller dashboard' : 'My orders'}
      </Link>

      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-4xl font-semibold tracking-tight">Order #{order.id}</h1>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="mt-2 text-sage-600">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <OrderActions order={order} perspective={perspective} size="md" />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
        <div className="space-y-6">
          <Card className="p-6 sm:p-7">
            <h2 className="mb-6 font-display text-xl font-semibold">Progress</h2>
            <Timeline order={order} />
          </Card>

          <Card className="p-6 sm:p-7">
            <h2 className="font-display text-xl font-semibold">Items</h2>
            <ul className="mt-5 divide-y divide-sage-100">
              {order.items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-3.5 first:pt-0">
                  <ProductImage
                    product={{ name: item.productName, imageUrl: item.product?.imageUrl, category: item.product?.category }}
                    className="h-16 w-16 shrink-0 rounded-2xl"
                    iconClassName="h-6 w-6"
                  />
                  <div className="min-w-0 flex-1">
                    <Link to={`/products/${item.productId}`} className="block truncate font-semibold text-leaf-950 hover:text-leaf-700">
                      {item.productName}
                    </Link>
                    <p className="text-sm text-sage-600">
                      {item.quantity} {item.unit} × {formatCFA(item.unitPrice)}
                    </p>
                  </div>
                  <p className="font-semibold">{formatCFA(item.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex items-baseline justify-between border-t border-sage-100 pt-4">
              <span className="font-semibold text-leaf-950">Total</span>
              <span className="text-2xl font-bold text-leaf-950">{formatCFA(order.total)}</span>
            </div>
          </Card>

          {order.review && (
            <Card className="p-6 sm:p-7">
              <h2 className="font-display text-xl font-semibold">{isSeller ? 'Buyer review' : 'Your review'}</h2>
              <Stars value={order.review.rating} size="md" className="mt-3" />
              {order.review.comment && <p className="mt-2 text-sage-800">{order.review.comment}</p>}
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <p className="eyebrow">{isSeller ? 'Buyer' : 'Seller'}</p>
            <div className="mt-3 flex items-center gap-3">
              <Avatar user={counterpart} size="lg" />
              <div className="min-w-0">
                {isSeller ? (
                  <p className="truncate text-lg font-semibold text-leaf-950">{counterpart?.name}</p>
                ) : (
                  <Link to={`/sellers/${order.sellerId}`} className="block truncate text-lg font-semibold text-leaf-950 hover:text-leaf-700">
                    {counterpart?.name}
                  </Link>
                )}
                {!isSeller && order.seller?.location && <p className="text-sm text-sage-600">{order.seller.location}</p>}
              </div>
            </div>
            <div className="mt-5 grid gap-2">
              <Button variant="soft" onClick={() => start(counterpart.id)} loading={isPending}>
                <MessageCircle className="h-4 w-4" aria-hidden /> Message {isSeller ? 'buyer' : 'seller'}
              </Button>
              {active && phone && (
                <a
                  href={`tel:${phone}`}
                  className="flex h-11 items-center justify-center gap-2 rounded-full border border-sage-300 bg-white text-sm font-semibold text-leaf-950 hover:bg-sage-50"
                >
                  <Phone className="h-4 w-4" aria-hidden /> {phone}
                </a>
              )}
              {!isSeller && (
                <ButtonLink to={`/sellers/${order.sellerId}`} variant="ghost">
                  <Store className="h-4 w-4" aria-hidden /> Visit shop
                </ButtonLink>
              )}
            </div>
          </Card>

          <Card className="space-y-4 p-6 text-sm">
            <h2 className="font-display text-lg font-semibold">Delivery</h2>
            <p className="flex items-start gap-3 text-sage-800">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" aria-hidden />
              {order.deliveryAddress}
            </p>
            {isSeller && (
              <p className="flex items-center gap-3 text-sage-800">
                <Phone className="h-4 w-4 shrink-0 text-leaf-600" aria-hidden />
                {order.contactPhone}
              </p>
            )}
            {order.note && (
              <p className="flex items-start gap-3 text-sage-800">
                <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" aria-hidden />
                {order.note}
              </p>
            )}
          </Card>

          <Card className="flex items-center gap-4 p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-leaf-50 text-leaf-700">
              <Banknote className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="font-semibold text-leaf-950">Cash on delivery</p>
              <p className="text-sm text-sage-600">{order.status === 'delivered' ? `${formatCFA(order.total)} paid on delivery` : `${formatCFA(order.total)} due on delivery`}</p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
