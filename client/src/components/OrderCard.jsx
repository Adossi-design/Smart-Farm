import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronRight, MapPin, Phone } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { ORDER_STATUS, ORDER_STEPS } from '../lib/constants';
import { cx } from '../lib/cx';
import { formatCFA, formatDate, formatDateTime } from '../lib/format';
import ProductImage from './ProductImage';
import ReviewDialog from './ReviewDialog';
import { Avatar, Badge, Button, Card, Modal, Stars } from './ui';

export function OrderStatusBadge({ status }) {
  const meta = ORDER_STATUS[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

/** Compact horizontal progress: pending → confirmed → ready → delivered. */
export function OrderProgress({ status }) {
  if (status === 'cancelled') return null;
  const current = ORDER_STEPS.indexOf(status);
  return (
    <ol className="flex items-center" aria-label="Order progress">
      {ORDER_STEPS.map((step, index) => (
        <li key={step} className={cx('flex items-center', index < ORDER_STEPS.length - 1 && 'flex-1')}>
          <span
            className={cx(
              'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold transition-colors',
              index < current && 'bg-leaf-600 text-white',
              index === current && 'bg-leaf-600 text-white ring-4 ring-leaf-100',
              index > current && 'bg-sage-100 text-sage-500'
            )}
            title={ORDER_STATUS[step].label}
          >
            {index < current ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> : index + 1}
          </span>
          <span className={cx('ml-2 hidden text-xs font-semibold sm:inline', index <= current ? 'text-leaf-900' : 'text-sage-400')}>
            {ORDER_STATUS[step].label}
          </span>
          {index < ORDER_STEPS.length - 1 && (
            <span className={cx('mx-2 h-0.5 flex-1 rounded-full', index < current ? 'bg-leaf-500' : 'bg-sage-200')} />
          )}
        </li>
      ))}
    </ol>
  );
}

// Actions available to each side, mirroring ORDER_TRANSITIONS on the server.
const ACTIONS = {
  seller: {
    pending: [
      { status: 'confirmed', label: 'Accept order' },
      { status: 'cancelled', label: 'Decline', variant: 'danger-outline', confirm: true }
    ],
    confirmed: [
      { status: 'ready', label: 'Mark as ready' },
      { status: 'cancelled', label: 'Cancel order', variant: 'danger-outline', confirm: true }
    ],
    ready: [{ status: 'delivered', label: 'Mark as delivered' }]
  },
  buyer: {
    pending: [{ status: 'cancelled', label: 'Cancel order', variant: 'danger-outline', confirm: true }]
  }
};

/** Status buttons (plus the review button for delivered orders), with confirmation for cancellations. */
export function OrderActions({ order, perspective, size = 'sm', className }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [confirming, setConfirming] = useState(null);
  const [reviewing, setReviewing] = useState(false);

  const updateStatus = useMutation({
    mutationFn: (status) => api(`/api/orders/${order.id}/status`, { method: 'PATCH', body: { status } }),
    onSuccess: (data, status) => {
      queryClient.setQueryData(['order', order.id], data.order);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['seller-stats'] });
      queryClient.invalidateQueries({ queryKey: ['my-products'] });
      toast.success(status === 'cancelled' ? `Order #${order.id} cancelled` : `Order #${order.id} marked ${ORDER_STATUS[status].label.toLowerCase()}`);
      setConfirming(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setConfirming(null);
    }
  });

  const actions = ACTIONS[perspective][order.status] || [];
  const canReview = perspective === 'buyer' && order.status === 'delivered' && !order.review;
  if (!actions.length && !canReview) return null;

  return (
    <div className={cx('flex flex-wrap gap-2', className)}>
      {canReview && (
        <Button variant="sun" size={size} onClick={() => setReviewing(true)}>
          Rate this seller
        </Button>
      )}
      {actions.map((action) => (
        <Button
          key={action.status}
          size={size}
          variant={action.variant || 'primary'}
          onClick={() => (action.confirm ? setConfirming(action) : updateStatus.mutate(action.status))}
          loading={updateStatus.isPending && updateStatus.variables === action.status}
          disabled={updateStatus.isPending}
        >
          {action.label}
        </Button>
      ))}

      <Modal
        open={Boolean(confirming)}
        onClose={() => setConfirming(null)}
        title={confirming?.label || ''}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirming(null)}>
              Keep order
            </Button>
            <Button variant="danger" onClick={() => updateStatus.mutate(confirming.status)} loading={updateStatus.isPending}>
              {confirming?.label}
            </Button>
          </>
        }
      >
        <p className="text-sm text-sage-700">Order #{order.id} will be cancelled and its items will be returned to stock. This action cannot be undone.</p>
      </Modal>
      {reviewing && <ReviewDialog order={order} open={reviewing} onClose={() => setReviewing(false)} />}
    </div>
  );
}

export default function OrderCard({ order, perspective }) {
  const isSeller = perspective === 'seller';
  const counterpart = isSeller ? order.buyer : order.seller;
  const shown = order.items.slice(0, 4);
  const extra = order.items.length - shown.length;
  const summary = order.items.map((item) => item.productName).join(', ');

  return (
    <Card className="overflow-hidden transition-shadow hover:shadow-lift">
      <div className="flex flex-wrap items-center gap-3 border-b border-sage-100 px-5 py-4">
        <Avatar user={counterpart} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-leaf-950">{counterpart?.name}</p>
          <p className="text-xs text-sage-500">
            Order #{order.id} · {formatDate(order.createdAt)}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="space-y-4 px-5 py-4">
        <div className="flex items-center gap-4">
          <div className="flex -space-x-3">
            {shown.map((item) => (
              <ProductImage
                key={item.id}
                product={{ name: item.productName, imageUrl: item.product?.imageUrl, category: item.product?.category }}
                className="h-14 w-14 rounded-2xl ring-4 ring-white"
                iconClassName="h-5 w-5"
              />
            ))}
            {extra > 0 && (
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-sage-100 text-sm font-semibold text-sage-700 ring-4 ring-white">
                +{extra}
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-1 text-sm font-medium text-leaf-950">{summary}</p>
            <p className="text-lg font-bold text-leaf-950">{formatCFA(order.total)}</p>
          </div>
        </div>

        <OrderProgress status={order.status} />
        {order.status === 'cancelled' && (
          <p className="text-sm text-sage-600">
            Cancelled by the {order.cancelledBy || 'seller'}
            {order.cancelledAt && ` on ${formatDateTime(order.cancelledAt)}`}.
          </p>
        )}

        {isSeller && order.status !== 'delivered' && order.status !== 'cancelled' && (
          <div className="grid gap-2 rounded-2xl bg-sage-50 p-3 text-sm sm:grid-cols-2">
            <a href={`tel:${order.contactPhone}`} className="flex items-center gap-2 font-medium text-leaf-900 hover:text-leaf-700">
              <Phone className="h-4 w-4 text-leaf-600" aria-hidden /> {order.contactPhone}
            </a>
            <p className="flex items-start gap-2 text-sage-700">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-leaf-600" aria-hidden />
              <span className="line-clamp-2">{order.deliveryAddress}</span>
            </p>
          </div>
        )}

        {order.review && (
          <div className="flex items-center gap-2 text-sm text-sage-600">
            <Stars value={order.review.rating} />
            {isSeller ? 'Buyer review' : 'Your review'}
            {order.review.comment && <span className="line-clamp-1 italic">“{order.review.comment}”</span>}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sage-100 bg-sage-50/60 px-5 py-3">
        <OrderActions order={order} perspective={perspective} />
        <Link to={`/orders/${order.id}`} className="ml-auto flex items-center gap-1 text-sm font-semibold text-leaf-700 hover:text-leaf-800">
          Details <ChevronRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </Card>
  );
}
