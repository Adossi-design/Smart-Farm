import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, Flag, Package, Search, ShoppingBasket, Store, UserX } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { OrderStatusBadge } from '../components/OrderCard';
import ProductImage from '../components/ProductImage';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Pagination,
  Select,
  Skeleton,
  Tabs,
  Textarea
} from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { ORDER_STATUS, PRODUCT_STATUS, REPORT_REASONS, REPORT_STATUS } from '../lib/constants';
import { cx } from '../lib/cx';
import { formatCFA, formatDate, formatDateTime, formatNumber } from '../lib/format';

function useAdminList(resource, filters) {
  return useQuery({
    queryKey: ['admin', resource, filters],
    queryFn: () => api(`/api/admin/${resource}`, { query: filters }),
    placeholderData: keepPreviousData
  });
}

function useAdminUpdate(resource, successMessage) {
  const queryClient = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: ({ id, ...body }) => api(`/api/admin/${resource}/${id}`, { method: 'PATCH', body }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success(successMessage(data));
    },
    onError: (error) => toast.error(error.message)
  });
}

function SearchForm({ placeholder, onSearch }) {
  const [value, setValue] = useState('');
  return (
    <form
      className="relative w-full sm:w-72"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(value.trim());
      }}
    >
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" aria-hidden />
      <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} className="rounded-full pl-10" aria-label={placeholder} />
    </form>
  );
}

function FilterSelect({ value, onChange, options, label }) {
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-full sm:w-48" aria-label={label}>
      <option value="">All {label.toLowerCase()}</option>
      {Object.entries(options).map(([key, meta]) => (
        <option key={key} value={key}>
          {meta.label || meta}
        </option>
      ))}
    </Select>
  );
}

function Table({ head, children }) {
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[680px] text-left text-sm">
        <thead className="border-b border-sage-200 bg-sage-50/80 text-xs uppercase tracking-wider text-sage-500">
          <tr>
            {head.map((h) => (
              <th key={h} className="px-5 py-3.5 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-sage-100">{children}</tbody>
      </table>
    </Card>
  );
}

function ListState({ query, empty, children }) {
  if (query.isPending) return <Skeleton className="h-72 rounded-3xl" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  if (!query.data.items.length) return <EmptyState title={empty} compact />;
  return children;
}

function Kpi({ icon: Icon, label, value, tone = 'leaf' }) {
  const tones = { leaf: 'bg-leaf-50 text-leaf-700', clay: 'bg-clay-50 text-clay-600', sun: 'bg-sun-50 text-sun-600', sky: 'bg-sky-50 text-sky-700' };
  return (
    <Card className="flex items-center gap-4 p-5">
      <span className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl', tones[tone])}>
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <div>
        <p className="text-sm text-sage-600">{label}</p>
        <p className="font-display text-2xl font-semibold text-leaf-950">{value}</p>
      </div>
    </Card>
  );
}

function Overview({ onOpenReports }) {
  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => api('/api/admin/stats') });
  if (stats.isPending) return <Skeleton className="h-96 rounded-3xl" />;
  if (stats.isError) return <ErrorState error={stats.error} onRetry={stats.refetch} />;

  const s = stats.data;
  const totalOrders = Object.values(s.ordersByStatus).reduce((a, b) => a + b, 0);
  const openReports = s.reportsByStatus.open || 0;

  return (
    <div className="space-y-6">
      {openReports > 0 && (
        <Card tone="amber" className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="flex items-center gap-3 font-medium text-sun-700">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-sun-600">
              <Flag className="h-5 w-5" aria-hidden />
            </span>
            {openReports} open report{openReports === 1 ? '' : 's'} waiting for review
          </p>
          <Button size="sm" variant="secondary" onClick={onOpenReports}>
            Review reports
          </Button>
        </Card>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Kpi icon={ShoppingBasket} label="Buyers" value={formatNumber(s.usersByRole.buyer || 0)} tone="sky" />
        <Kpi icon={Store} label="Sellers" value={formatNumber(s.usersByRole.seller || 0)} />
        <Kpi icon={UserX} label="Suspended accounts" value={formatNumber(s.usersByStatus.suspended || 0)} tone="clay" />
        <Kpi icon={Package} label="Live listings" value={formatNumber(s.productsByStatus.active || 0)} />
        <Kpi icon={ShoppingBasket} label="Orders" value={formatNumber(totalOrders)} tone="sun" />
        <Kpi icon={Banknote} label="Delivered value" value={formatCFA(s.deliveredValue)} />
      </div>
      <Card className="p-6">
        <h2 className="font-display text-xl font-semibold">Orders by status</h2>
        <div className="mt-5 space-y-3">
          {Object.entries(ORDER_STATUS).map(([status, meta]) => {
            const count = s.ordersByStatus[status] || 0;
            return (
              <div key={status} className="flex items-center gap-4 text-sm">
                <span className="w-36 shrink-0 font-medium text-sage-700">{meta.label}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-sage-100">
                  <div className="h-full rounded-full bg-leaf-500" style={{ width: totalOrders ? `${(count / totalOrders) * 100}%` : 0 }} />
                </div>
                <span className="w-10 text-right font-semibold text-leaf-950">{count}</span>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function Users() {
  const [filters, setFilters] = useState({ q: '', role: '', status: '', page: 1 });
  const list = useAdminList('users', filters);
  const update = useAdminUpdate('users', (d) => `${d.user.name} is now ${d.user.status}`);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <SearchForm placeholder="Search name or email" onSearch={(q) => setFilters({ ...filters, q, page: 1 })} />
        <FilterSelect label="Roles" value={filters.role} onChange={(role) => setFilters({ ...filters, role, page: 1 })} options={{ buyer: 'Buyers', seller: 'Sellers', admin: 'Admins' }} />
        <FilterSelect label="Statuses" value={filters.status} onChange={(status) => setFilters({ ...filters, status, page: 1 })} options={{ active: 'Active', suspended: 'Suspended' }} />
      </div>
      <ListState query={list} empty="No users match">
        <Table head={['User', 'Role', 'Status', 'Joined', '']}>
          {list.data?.items.map((u) => (
            <tr key={u.id} className="hover:bg-sage-50/60">
              <td className="px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <Avatar user={u} size="sm" />
                  <div className="min-w-0">
                    {u.role === 'seller' ? (
                      <Link to={`/sellers/${u.id}`} className="font-semibold text-leaf-950 hover:text-leaf-700">
                        {u.name}
                      </Link>
                    ) : (
                      <p className="font-semibold text-leaf-950">{u.name}</p>
                    )}
                    <p className="truncate text-xs text-sage-500">{u.email}</p>
                  </div>
                </div>
              </td>
              <td className="px-5 py-3.5 capitalize">{u.role}</td>
              <td className="px-5 py-3.5">
                <Badge tone={u.status === 'active' ? 'green' : 'red'}>{u.status}</Badge>
              </td>
              <td className="px-5 py-3.5 text-sage-600">{formatDate(u.createdAt)}</td>
              <td className="px-5 py-3.5 text-right">
                {u.role !== 'admin' && (
                  <Button
                    size="sm"
                    variant={u.status === 'active' ? 'danger-outline' : 'secondary'}
                    loading={update.isPending && update.variables?.id === u.id}
                    onClick={() => update.mutate({ id: u.id, status: u.status === 'active' ? 'suspended' : 'active' })}
                  >
                    {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </Table>
      </ListState>
      <Pagination page={filters.page} totalPages={list.data?.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
    </div>
  );
}

function Listings() {
  const [filters, setFilters] = useState({ q: '', status: '', page: 1 });
  const list = useAdminList('products', filters);
  const update = useAdminUpdate('products', (d) => (d.product.status === 'removed' ? `“${d.product.name}” removed` : `“${d.product.name}” restored`));

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <SearchForm placeholder="Search listings" onSearch={(q) => setFilters({ ...filters, q, page: 1 })} />
        <FilterSelect label="Statuses" value={filters.status} onChange={(status) => setFilters({ ...filters, status, page: 1 })} options={PRODUCT_STATUS} />
      </div>
      <ListState query={list} empty="No listings match">
        <Table head={['Listing', 'Seller', 'Price', 'Stock', 'Status', '']}>
          {list.data?.items.map((p) => (
            <tr key={p.id} className="hover:bg-sage-50/60">
              <td className="px-5 py-3">
                <Link to={`/products/${p.id}`} className="flex items-center gap-3 font-semibold text-leaf-950 hover:text-leaf-700">
                  <ProductImage product={p} className="h-10 w-10 shrink-0 rounded-xl" iconClassName="h-4 w-4" />
                  <span className="truncate">{p.name}</span>
                </Link>
              </td>
              <td className="px-5 py-3">
                <Link to={`/sellers/${p.sellerId}`} className="hover:text-leaf-700">
                  {p.seller?.name}
                </Link>
              </td>
              <td className="px-5 py-3 whitespace-nowrap">
                {formatCFA(p.price)} / {p.unit}
              </td>
              <td className="px-5 py-3">{formatNumber(p.stock)}</td>
              <td className="px-5 py-3">
                <Badge tone={PRODUCT_STATUS[p.status].tone}>{PRODUCT_STATUS[p.status].label}</Badge>
              </td>
              <td className="px-5 py-3 text-right">
                <Button
                  size="sm"
                  variant={p.status === 'removed' ? 'secondary' : 'danger-outline'}
                  loading={update.isPending && update.variables?.id === p.id}
                  onClick={() => update.mutate({ id: p.id, status: p.status === 'removed' ? 'active' : 'removed' })}
                >
                  {p.status === 'removed' ? 'Restore' : 'Remove'}
                </Button>
              </td>
            </tr>
          ))}
        </Table>
      </ListState>
      <Pagination page={filters.page} totalPages={list.data?.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
    </div>
  );
}

function Orders() {
  const [filters, setFilters] = useState({ status: '', page: 1 });
  const list = useAdminList('orders', filters);

  return (
    <div className="space-y-4">
      <FilterSelect label="Statuses" value={filters.status} onChange={(status) => setFilters({ status, page: 1 })} options={ORDER_STATUS} />
      <ListState query={list} empty="No orders yet">
        <Table head={['Order', 'Buyer', 'Seller', 'Items', 'Total', 'Status']}>
          {list.data?.items.map((o) => (
            <tr key={o.id} className="hover:bg-sage-50/60">
              <td className="px-5 py-3.5">
                <p className="font-semibold text-leaf-950">#{o.id}</p>
                <p className="text-xs text-sage-500">{formatDateTime(o.createdAt)}</p>
              </td>
              <td className="px-5 py-3.5">{o.buyer?.name}</td>
              <td className="px-5 py-3.5">{o.seller?.name}</td>
              <td className="max-w-xs truncate px-5 py-3.5 text-sage-600">{o.items.map((i) => `${i.quantity} ${i.unit} ${i.productName}`).join(', ')}</td>
              <td className="px-5 py-3.5 font-semibold">{formatCFA(o.total)}</td>
              <td className="px-5 py-3.5">
                <OrderStatusBadge status={o.status} />
              </td>
            </tr>
          ))}
        </Table>
      </ListState>
      <Pagination page={filters.page} totalPages={list.data?.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
    </div>
  );
}

function ReportCard({ report }) {
  const [note, setNote] = useState(report.adminNote || '');
  const update = useAdminUpdate('reports', (d) => `Report marked ${d.report.status}`);
  const reason = REPORT_REASONS.find((r) => r.value === report.reason)?.label || report.reason;
  const target = report.target;
  const targetLink = target && (report.targetType === 'product' ? `/products/${target.id}` : `/sellers/${target.id}`);

  return (
    <Card className="space-y-4 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-clay-50 text-clay-600">
            <Flag className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="font-semibold text-leaf-950">{reason}</p>
            <p className="text-xs text-sage-500">
              By {report.reporter?.name} ({report.reporter?.email}) · {formatDateTime(report.createdAt)}
            </p>
          </div>
        </div>
        <Badge tone={REPORT_STATUS[report.status].tone}>{REPORT_STATUS[report.status].label}</Badge>
      </div>
      <p className="text-sm">
        <span className="text-sage-500">{report.targetType === 'product' ? 'Listing' : 'User'}: </span>
        {target ? (
          <Link to={targetLink} className="font-semibold text-leaf-700 hover:underline">
            {target.name}
          </Link>
        ) : (
          <span className="text-sage-400">deleted</span>
        )}
        {target?.status && target.status !== 'active' && (
          <Badge tone="stone" className="ml-2">
            {target.status}
          </Badge>
        )}
      </p>
      {report.details && <p className="rounded-2xl bg-sage-50 p-4 text-sm text-sage-800">{report.details}</p>}
      <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Internal note (what action was taken)" maxLength={1000} aria-label="Admin note" />
      <div className="flex flex-wrap justify-end gap-2">
        {report.status !== 'open' ? (
          <Button size="sm" variant="secondary" onClick={() => update.mutate({ id: report.id, status: 'open', adminNote: note })} loading={update.isPending}>
            Reopen
          </Button>
        ) : (
          <>
            <Button size="sm" variant="secondary" onClick={() => update.mutate({ id: report.id, status: 'dismissed', adminNote: note })} disabled={update.isPending}>
              Dismiss
            </Button>
            <Button size="sm" onClick={() => update.mutate({ id: report.id, status: 'resolved', adminNote: note })} loading={update.isPending}>
              Mark resolved
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}

function Reports() {
  const [filters, setFilters] = useState({ status: 'open', page: 1 });
  const list = useAdminList('reports', filters);

  return (
    <div className="space-y-4">
      <FilterSelect label="Statuses" value={filters.status} onChange={(status) => setFilters({ status, page: 1 })} options={REPORT_STATUS} />
      <ListState query={list} empty={filters.status === 'open' ? 'There are no open reports.' : 'No reports'}>
        <div className="grid gap-4 lg:grid-cols-2">
          {list.data?.items.map((report) => (
            <ReportCard key={report.id} report={report} />
          ))}
        </div>
      </ListState>
      <Pagination page={filters.page} totalPages={list.data?.totalPages} onChange={(page) => setFilters({ ...filters, page })} />
    </div>
  );
}

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'users', label: 'Users' },
  { value: 'listings', label: 'Listings' },
  { value: 'orders', label: 'Orders' },
  { value: 'reports', label: 'Reports' }
];

export default function AdminPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'overview';
  const setTab = (value) => setParams(value === 'overview' ? {} : { tab: value });
  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => api('/api/admin/stats') });

  return (
    <div className="container-page py-8 sm:py-10">
      <PageHeader eyebrow="Admin" title="Marketplace administration" subtitle="Manage users, listings, orders and reports across Toumaï Market." />
      <Tabs
        className="mb-8"
        value={tab}
        onChange={setTab}
        tabs={TABS.map((t) => (t.value === 'reports' ? { ...t, count: stats.data?.reportsByStatus.open } : t))}
      />
      {tab === 'overview' && <Overview onOpenReports={() => setTab('reports')} />}
      {tab === 'users' && <Users />}
      {tab === 'listings' && <Listings />}
      {tab === 'orders' && <Orders />}
      {tab === 'reports' && <Reports />}
    </div>
  );
}
