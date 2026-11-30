import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, Check, Eye, Inbox, Loader2, PackagePlus, Pencil, Search, Sprout, Star, Trash2, Truck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { OrderActions } from '../components/OrderCard';
import ProductImage from '../components/ProductImage';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  IconButton,
  Modal,
  PageHeader,
  Skeleton,
  Tabs,
  Toggle
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { categoryMeta, ORDER_STATUS, PRODUCT_STATUS } from '../lib/constants';
import { cx } from '../lib/cx';
import { formatCFA, formatCompact, formatDate, timeAgo } from '../lib/format';
import { OrderList } from './OrdersPage';

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

function Kpi({ icon: Icon, label, value, hint, tone = 'leaf' }) {
  const tones = {
    leaf: 'bg-leaf-50 text-leaf-700',
    clay: 'bg-clay-50 text-clay-600',
    sun: 'bg-sun-50 text-sun-600'
  };
  return (
    <Card className="p-5">
      <span className={cx('flex h-10 w-10 items-center justify-center rounded-2xl', tones[tone])}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <p className="mt-4 text-sm font-medium text-sage-600">{label}</p>
      <p className="mt-0.5 font-display text-3xl font-semibold tracking-tight text-leaf-950">{value}</p>
      {hint && <p className="mt-1 text-xs text-sage-500">{hint}</p>}
    </Card>
  );
}

function SalesChart({ series }) {
  const max = Math.max(...series.map((point) => point.revenue), 1);
  const total = series.reduce((sum, point) => sum + point.revenue, 0);
  const orders = series.reduce((sum, point) => sum + point.orders, 0);

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-sage-600">Delivered sales · last 30 days</p>
          <p className="mt-1 font-display text-3xl font-semibold tracking-tight text-leaf-950">{formatCFA(total)}</p>
        </div>
        <Badge tone="green">
          {orders} order{orders === 1 ? '' : 's'}
        </Badge>
      </div>
      <div className="mt-6">
        <div className="relative ml-12 h-44">
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-between" aria-hidden>
            {[max, max / 2, 0].map((value, i) => (
              <div key={i} className="relative h-px border-t border-dashed border-sage-200">
                <span className="absolute -left-12 -top-2 w-10 text-right text-[10px] text-sage-400">{formatCompact(value)}</span>
              </div>
            ))}
          </div>
          <div className="relative flex h-full items-end gap-[3px]" role="img" aria-label={`Sales over the last 30 days, ${formatCFA(total)} in total`}>
            {series.map((point, index) => (
              <div key={point.date} className="group relative flex h-full flex-1 items-end">
                <div
                  className={cx(
                    'w-full rounded-t-md transition-colors',
                    index === series.length - 1 ? 'bg-leaf-600' : 'bg-leaf-200 group-hover:bg-leaf-500'
                  )}
                  style={{ height: `${point.revenue ? Math.max(4, (point.revenue / max) * 100) : 1.5}%` }}
                />
                <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 whitespace-nowrap rounded-xl bg-leaf-950 px-3 py-2 text-xs text-white shadow-pop group-hover:block">
                  <p className="font-bold">{formatCFA(point.revenue)}</p>
                  <p className="text-leaf-200">
                    {point.orders} order{point.orders === 1 ? '' : 's'} · {formatDate(point.date)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="ml-12 mt-2 flex justify-between text-xs text-sage-500">
          <span>{formatDate(series[0].date)}</span>
          <span>{formatDate(series[15].date)}</span>
          <span>Today</span>
        </div>
      </div>
    </Card>
  );
}

function NeedsAttention() {
  const pending = useQuery({
    queryKey: ['orders', 'seller', 'pending', 1],
    queryFn: () => api('/api/orders', { query: { as: 'seller', status: 'pending', pageSize: 4 } })
  });

  return (
    <Card className="flex flex-col p-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-semibold">Requires your attention</h2>
        {pending.data?.total > 0 && <Badge tone="red">{pending.data.total} new</Badge>}
      </div>
      <div className="mt-4 flex-1">
        {pending.isPending ? (
          <div className="space-y-3">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        ) : !pending.data?.items.length ? (
          <div className="flex h-full flex-col items-center justify-center rounded-3xl bg-leaf-50 px-6 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-leaf-600 shadow-sm">
              <Check className="h-6 w-6" aria-hidden />
            </span>
            <p className="mt-3 font-semibold text-leaf-950">You are up to date</p>
            <p className="text-sm text-sage-600">New orders will appear here.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {pending.data.items.map((order) => (
              <li key={order.id} className="rounded-2xl border border-sage-200 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/orders/${order.id}`} className="min-w-0">
                    <p className="truncate text-sm font-semibold text-leaf-950 hover:text-leaf-700">
                      {order.buyer?.name} · #{order.id}
                    </p>
                    <p className="truncate text-xs text-sage-600">
                      {order.items.map((item) => `${item.quantity} ${item.unit} ${item.productName}`).join(', ')}
                    </p>
                  </Link>
                  <div className="text-right">
                    <p className="text-sm font-bold text-leaf-950">{formatCFA(order.total)}</p>
                    <p className="text-[11px] text-sage-500">{timeAgo(order.createdAt)}</p>
                  </div>
                </div>
                <OrderActions order={order} perspective="seller" className="mt-3" />
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

const ORDER_FILTERS = [{ value: '', label: 'All' }, ...Object.entries(ORDER_STATUS).map(([value, meta]) => ({ value, label: meta.label }))];

function OrdersTab() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  return (
    <div className="space-y-6">
      <Tabs
        tabs={ORDER_FILTERS}
        value={status}
        onChange={(value) => {
          setStatus(value);
          setPage(1);
        }}
      />
      <OrderList perspective="seller" status={status || undefined} page={page} onPageChange={setPage} />
    </div>
  );
}

/** Stock editor that saves on its own shortly after the seller stops changing it. */
function StockEditor({ product }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [value, setValue] = useState(product.stock);
  const [saved, setSaved] = useState(false);
  const timer = useRef(null);

  useEffect(() => setValue(product.stock), [product.stock]);

  const save = useMutation({
    mutationFn: (stock) => api(`/api/products/${product.id}`, { method: 'PATCH', body: { stock } }),
    onSuccess: (data) => {
      queryClient.setQueryData(['my-products'], (list) => list?.map((p) => (p.id === product.id ? data.product : p)));
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['seller-stats'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    },
    onError: (error) => {
      toast.error(error.message);
      setValue(product.stock);
    }
  });

  const change = (next) => {
    const clean = Math.max(0, Math.min(1_000_000, Number.isFinite(next) ? next : 0));
    setValue(clean);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => clean !== product.stock && save.mutate(clean), 700);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="flex items-center gap-2">
      <div className="inline-flex h-9 items-center rounded-full border border-sage-300 bg-white">
        <button type="button" onClick={() => change(value - 1)} disabled={value <= 0} className="h-full w-8 rounded-l-full text-leaf-900 hover:bg-sage-50 disabled:text-sage-300" aria-label={`Decrease stock of ${product.name}`}>
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          value={value}
          onChange={(event) => change(Number.parseInt(event.target.value, 10))}
          className="h-full w-14 bg-transparent text-center text-sm font-semibold [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
          aria-label={`Stock of ${product.name}`}
        />
        <button type="button" onClick={() => change(value + 1)} className="h-full w-8 rounded-r-full text-leaf-900 hover:bg-sage-50" aria-label={`Increase stock of ${product.name}`}>
          +
        </button>
      </div>
      <span className="w-12 text-xs text-sage-500">
        {save.isPending ? <Loader2 className="h-4 w-4 animate-spin text-leaf-600" aria-label="Saving" /> : saved ? <Check className="h-4 w-4 text-leaf-600" aria-label="Saved" /> : product.unit}
      </span>
    </div>
  );
}

function ListingsTab() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState(null);

  const listings = useQuery({ queryKey: ['my-products'], queryFn: () => api('/api/products/mine').then((d) => d.items) });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['my-products'] });
    queryClient.invalidateQueries({ queryKey: ['seller-stats'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
    queryClient.invalidateQueries({ queryKey: ['product'] });
  };

  const setStatus = useMutation({
    mutationFn: ({ id, status }) => api(`/api/products/${id}`, { method: 'PATCH', body: { status } }),
    onSuccess: (data) => {
      invalidate();
      toast.success(data.product.status === 'active' ? `“${data.product.name}” is live` : `“${data.product.name}” is hidden from the market`);
    },
    onError: (error) => toast.error(error.message)
  });

  const remove = useMutation({
    mutationFn: (id) => api(`/api/products/${id}`, { method: 'DELETE' }),
    onSuccess: (data) => {
      invalidate();
      toast.success(data.archived ? 'This listing has past orders, so it was hidden instead of deleted' : 'Listing deleted');
      setDeleting(null);
    },
    onError: (error) => {
      toast.error(error.message);
      setDeleting(null);
    }
  });

  if (listings.isPending) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24 rounded-3xl" />
        ))}
      </div>
    );
  }
  if (listings.isError) return <ErrorState error={listings.error} onRetry={listings.refetch} />;
  if (!listings.data.length) {
    return (
      <EmptyState
        icon={Sprout}
        title="You have no listings yet"
        action={
          <ButtonLink to="/seller/listings/new">
            <PackagePlus className="h-4 w-4" aria-hidden /> Create your first listing
          </ButtonLink>
        }
      >
        Add your products with a photograph, price and available quantity.
      </EmptyState>
    );
  }

  const shown = listings.data.filter((p) => !search.trim() || p.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <>
      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" aria-hidden />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search your listings"
          className="h-10 w-full rounded-full border border-sage-200 bg-white pl-10 pr-4 text-sm focus:border-leaf-500 focus:outline-none focus:ring-4 focus:ring-leaf-500/15"
          aria-label="Search your listings"
        />
      </div>
      <Card className="divide-y divide-sage-100">
        {shown.map((product) => {
          const status = PRODUCT_STATUS[product.status];
          const removed = product.status === 'removed';
          return (
            <div key={product.id} className="flex flex-wrap items-center gap-4 p-4 sm:flex-nowrap sm:px-5">
              <ProductImage product={product} className="h-16 w-16 shrink-0 rounded-2xl" iconClassName="h-6 w-6" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/products/${product.id}`} className="truncate font-semibold text-leaf-950 hover:text-leaf-700">
                    {product.name}
                  </Link>
                  <Badge tone={status.tone}>{status.label}</Badge>
                  {product.status === 'active' && product.stock === 0 && <Badge tone="amber">Sold out</Badge>}
                  {product.status === 'active' && product.stock > 0 && product.stock <= 5 && <Badge tone="amber">Low stock</Badge>}
                </div>
                <p className="text-sm text-sage-600">
                  {formatCFA(product.price)} / {product.unit} · {categoryMeta(product.category).label}
                </p>
              </div>
              {removed ? (
                <p className="w-full text-xs text-sage-500 sm:w-56">An administrator removed this listing, so buyers can no longer see it.</p>
              ) : (
                <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end">
                  <StockEditor product={product} />
                  <Toggle
                    checked={product.status === 'active'}
                    onChange={(checked) => setStatus.mutate({ id: product.id, status: checked ? 'active' : 'archived' })}
                    label={<span className="sr-only">Show {product.name} on the market</span>}
                  />
                  <div className="flex">
                    <Link
                      to={`/seller/listings/${product.id}/edit`}
                      className="flex h-10 w-10 items-center justify-center rounded-full text-sage-600 hover:bg-sage-100 hover:text-leaf-950"
                      aria-label={`Edit ${product.name}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Link>
                    <IconButton onClick={() => setDeleting(product)} aria-label={`Delete ${product.name}`} className="hover:bg-clay-50 hover:text-clay-600">
                      <Trash2 className="h-4 w-4" />
                    </IconButton>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {!shown.length && <p className="p-8 text-center text-sm text-sage-500">No listings match “{search}”.</p>}
      </Card>

      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete this listing?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate(deleting.id)}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-sage-700">
          “{deleting?.name}” will be removed from the market. If it appears in past orders it is hidden instead, so order history stays intact.
        </p>
      </Modal>
    </>
  );
}

export default function SellerDashboard() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'listings' ? 'listings' : 'orders';
  const stats = useQuery({ queryKey: ['seller-stats'], queryFn: () => api('/api/me/seller-stats') });
  const s = stats.data;
  const monthSales = s?.series.reduce((sum, point) => sum + point.revenue, 0) ?? 0;

  return (
    <div className="container-page py-8 sm:py-10">
      <PageHeader
        eyebrow="Seller dashboard"
        title={`${greeting()}, ${user.name.split(' ')[0]}`}
        subtitle="Here is an overview of your shop today."
        actions={
          <>
            <ButtonLink to={`/sellers/${user.id}`} variant="secondary">
              <Eye className="h-4 w-4" aria-hidden /> View shop
            </ButtonLink>
            <ButtonLink to="/seller/listings/new">
              <PackagePlus className="h-4 w-4" aria-hidden /> New listing
            </ButtonLink>
          </>
        }
      />

      {s ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi icon={Inbox} label="New orders" value={s.pendingOrders} hint={s.pendingOrders ? 'Awaiting your response' : 'All orders answered'} tone={s.pendingOrders ? 'clay' : 'leaf'} />
          <Kpi icon={Truck} label="In progress" value={s.openOrders} hint="Confirmed or ready" />
          <Kpi icon={Banknote} label="Sales, 30 days" value={formatCompact(monthSales)} hint={`${formatCFA(s.deliveredRevenue)} all time`} />
          <Kpi
            icon={Star}
            label="Your rating"
            value={s.ratingCount ? Number(s.ratingAvg).toFixed(1) : 'New'}
            hint={s.ratingCount ? `${s.ratingCount} reviews` : 'No reviews yet'}
            tone="sun"
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-40 rounded-3xl" />
          ))}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        {s ? <SalesChart series={s.series} /> : <Skeleton className="h-80 rounded-3xl" />}
        <NeedsAttention />
      </div>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4">
        <Tabs
          value={tab}
          onChange={(value) => setParams(value === 'orders' ? {} : { tab: value })}
          tabs={[
            { value: 'orders', label: 'All orders', count: s?.pendingOrders },
            { value: 'listings', label: `Listings${s ? ` (${s.activeListings} live)` : ''}` }
          ]}
        />
        {s?.lowStockListings > 0 && tab === 'orders' && (
          <button type="button" onClick={() => setParams({ tab: 'listings' })} className="text-sm font-semibold text-sun-700 hover:underline">
            {s.lowStockListings} listing{s.lowStockListings === 1 ? '' : 's'} low on stock
          </button>
        )}
      </div>
      <div className="mt-6">{tab === 'orders' ? <OrdersTab /> : <ListingsTab />}</div>
    </div>
  );
}
