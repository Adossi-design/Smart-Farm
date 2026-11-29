import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import OrderCard from '../components/OrderCard';
import { ButtonLink, EmptyState, ErrorState, PageHeader, Pagination, Skeleton, Tabs } from '../components/ui';
import { api } from '../lib/api';
import { ORDER_STATUS } from '../lib/constants';

const STATUS_TABS = [{ value: '', label: 'All' }, ...Object.entries(ORDER_STATUS).map(([value, meta]) => ({ value, label: meta.label }))];

/** Paginated order list for one side of the transaction, filtered by status. */
export function OrderList({ perspective, status, page, onPageChange }) {
  const orders = useQuery({
    queryKey: ['orders', perspective, status, page],
    queryFn: () => api('/api/orders', { query: { as: perspective, status, page, pageSize: 10 } }),
    placeholderData: keepPreviousData
  });

  if (orders.isPending) {
    return (
      <div className="space-y-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-56 rounded-3xl" />
        ))}
      </div>
    );
  }
  if (orders.isError) return <ErrorState error={orders.error} onRetry={orders.refetch} />;
  if (!orders.data.items.length) {
    return (
      <EmptyState
        icon={Package}
        title={status ? `No ${ORDER_STATUS[status].label.toLowerCase()} orders` : 'No orders yet'}
        action={perspective === 'buyer' && !status && <ButtonLink to="/">Browse the market</ButtonLink>}
      >
        {perspective === 'seller' ? 'New orders from buyers will appear here.' : 'Orders you place will appear here, with live updates.'}
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      {orders.data.items.map((order) => (
        <OrderCard key={order.id} order={order} perspective={perspective} />
      ))}
      <Pagination page={page} totalPages={orders.data.totalPages} onChange={onPageChange} className="pt-4" />
    </div>
  );
}

export default function OrdersPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || '';
  const page = Number(params.get('page')) || 1;

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next);
  };

  return (
    <div className="container-page max-w-4xl py-8 sm:py-10">
      <PageHeader eyebrow="Purchases" title="My orders" subtitle="Follow each order as the seller confirms and delivers it, and rate the seller once it arrives." />
      <Tabs tabs={STATUS_TABS} value={status} onChange={(value) => update({ status: value, page: null })} className="mb-6" />
      <OrderList perspective="buyer" status={status || undefined} page={page} onPageChange={(next) => update({ page: next })} />
    </div>
  );
}
