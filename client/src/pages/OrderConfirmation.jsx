import { Banknote, Check, MessageCircle, PackageCheck, Store } from 'lucide-react';
import { Navigate, useLocation } from 'react-router-dom';
import { Sprig } from '../components/Botanical';
import { OrderStatusBadge } from '../components/OrderCard';
import { ButtonLink, Card } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { formatCFA } from '../lib/format';

export default function OrderConfirmation() {
  const { user } = useAuth();
  const orders = useLocation().state?.orders;
  if (!orders?.length) return <Navigate to="/orders" replace />;

  const total = orders.reduce((sum, order) => sum + order.total, 0);
  const next = [
    [PackageCheck, 'The seller confirms', 'You will receive a notification as soon as the seller accepts.'],
    [MessageCircle, 'Agree on delivery', 'The seller may call or send you a message to arrange the details.'],
    [Banknote, 'Pay on delivery', `Have ${formatCFA(total)} ready in cash when it arrives.`]
  ];

  return (
    <div className="container-page max-w-2xl py-12 text-center sm:py-16">
      <div className="relative mx-auto h-32 w-32">
        <Sprig className="absolute -left-10 bottom-0 h-32 -rotate-[30deg] text-leaf-300" />
        <Sprig className="absolute -right-10 bottom-0 h-28 rotate-[30deg] text-leaf-400" />
        <span className="relative flex h-32 w-32 animate-fade-up items-center justify-center rounded-full bg-leaf-600 text-white shadow-lift ring-8 ring-leaf-100">
          <Check className="h-14 w-14" strokeWidth={2.5} aria-hidden />
        </span>
      </div>
      <h1 className="mt-8 font-display text-4xl font-semibold tracking-tight">Thank you, {user.name.split(' ')[0]}!</h1>
      <p className="mt-3 text-lg text-sage-600">
        {orders.length === 1 ? 'Your order has been sent to the seller.' : `Your ${orders.length} orders have been sent to the sellers.`}
      </p>

      <Card className="mt-10 divide-y divide-sage-100 text-left">
        {orders.map((order) => (
          <div key={order.id} className="flex items-center gap-4 p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-leaf-50 text-leaf-700">
              <Store className="h-5 w-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-leaf-950">{order.seller?.name}</p>
              <p className="text-sm text-sage-600">
                Order #{order.id} · {order.items.length} item{order.items.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="text-right">
              <p className="font-bold text-leaf-950">{formatCFA(order.total)}</p>
              <OrderStatusBadge status={order.status} />
            </div>
          </div>
        ))}
      </Card>

      <ol className="mt-10 grid gap-4 text-left sm:grid-cols-3">
        {next.map(([Icon, title, text], index) => (
          <li key={title} className="rounded-3xl bg-white p-5 ring-1 ring-sage-200">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-leaf-100 text-leaf-700">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <p className="mt-4 text-xs font-bold uppercase tracking-widest text-leaf-600">Next · {index + 1}</p>
            <p className="mt-1 font-semibold text-leaf-950">{title}</p>
            <p className="mt-1 text-sm text-sage-600">{text}</p>
          </li>
        ))}
      </ol>

      <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
        <ButtonLink to="/orders" size="lg">
          Track my orders
        </ButtonLink>
        <ButtonLink to="/" size="lg" variant="secondary">
          Continue shopping
        </ButtonLink>
      </div>
    </div>
  );
}
