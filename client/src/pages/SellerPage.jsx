import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { CalendarDays, MapPin, MessageCircle, PackageOpen, Star } from 'lucide-react';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { LeafPattern, Sprig } from '../components/Botanical';
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard';
import ReportButton from '../components/ReportDialog';
import {
  Avatar,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
  Skeleton,
  Spinner,
  Stars,
  Tabs
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useStartConversation } from '../hooks/useStartConversation';
import { api } from '../lib/api';
import { formatDate, formatNumber } from '../lib/format';

function Listings({ sellerId }) {
  const [page, setPage] = useState(1);
  const listings = useQuery({
    queryKey: ['products', { sellerId, page }],
    queryFn: () => api('/api/products', { query: { sellerId, page, pageSize: 12 } }),
    placeholderData: keepPreviousData
  });

  if (listings.isPending) {
    return (
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    );
  }
  if (listings.isError) return <ErrorState error={listings.error} onRetry={listings.refetch} />;
  if (!listings.data.items.length) {
    return (
      <EmptyState icon={PackageOpen} title="No listings right now">
        This producer has no products for sale at present. Please check again later.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
        {listings.data.items.map((p) => (
          <ProductCard key={p.id} product={p} showSeller={false} />
        ))}
      </div>
      <Pagination page={page} totalPages={listings.data.totalPages} onChange={setPage} />
    </div>
  );
}

function Reviews({ seller }) {
  const [page, setPage] = useState(1);
  const reviews = useQuery({
    queryKey: ['user-reviews', seller.id, page],
    queryFn: () => api(`/api/users/${seller.id}/reviews`, { query: { page } }),
    placeholderData: keepPreviousData
  });

  if (reviews.isPending) return <Spinner />;
  if (reviews.isError) return <ErrorState error={reviews.error} onRetry={reviews.refetch} />;
  if (!reviews.data.items.length) {
    return (
      <EmptyState icon={Star} title="No reviews yet">
        Reviews appear here after buyers receive their orders.
      </EmptyState>
    );
  }

  const { breakdown, total } = reviews.data;
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[300px_1fr]">
      <Card className="self-start p-6">
        <p className="font-display text-6xl font-semibold text-leaf-950">{Number(seller.ratingAvg).toFixed(1)}</p>
        <Stars value={seller.ratingAvg} size="lg" className="mt-2" />
        <p className="mt-2 text-sm text-sage-600">
          Based on {formatNumber(total)} review{total === 1 ? '' : 's'}
        </p>
        <div className="mt-6 space-y-2">
          {[5, 4, 3, 2, 1].map((stars) => {
            const count = breakdown?.[stars] || 0;
            return (
              <div key={stars} className="flex items-center gap-3 text-sm">
                <span className="w-3 font-semibold text-sage-700">{stars}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-sage-100">
                  <div className="h-full rounded-full bg-sun-400" style={{ width: total ? `${(count / total) * 100}%` : 0 }} />
                </div>
                <span className="w-6 text-right text-sage-500">{count}</span>
              </div>
            );
          })}
        </div>
      </Card>

      <div className="space-y-4">
        <ul className="space-y-4">
          {reviews.data.items.map((review) => (
            <li key={review.id}>
              <Card className="p-5">
                <div className="flex items-center gap-3">
                  <Avatar user={review.buyer} size="md" />
                  <div className="flex-1">
                    <p className="font-semibold text-leaf-950">{review.buyer?.name || 'Buyer'}</p>
                    <p className="text-xs text-sage-500">{formatDate(review.createdAt)}</p>
                  </div>
                  <Stars value={review.rating} />
                </div>
                {review.comment && <p className="mt-3 leading-relaxed text-sage-800">{review.comment}</p>}
              </Card>
            </li>
          ))}
        </ul>
        <Pagination page={page} totalPages={reviews.data.totalPages} onChange={setPage} />
      </div>
    </div>
  );
}

export default function SellerPage() {
  const sellerId = Number(useParams().id);
  const { user: me } = useAuth();
  const { start, isPending } = useStartConversation();
  const [tab, setTab] = useState('listings');

  const profile = useQuery({
    queryKey: ['user', sellerId],
    queryFn: () => api(`/api/users/${sellerId}`).then((d) => d.user)
  });

  if (profile.isPending) {
    return (
      <div className="container-page py-8">
        <Skeleton className="h-48 rounded-[2.5rem]" />
        <Skeleton className="-mt-12 ml-8 h-28 w-28 rounded-full" />
      </div>
    );
  }
  if (profile.isError) {
    return (
      <div className="container-page py-12">
        {profile.error.status === 404 ? (
          <EmptyState title="This producer is not available" action={<ButtonLink to="/">Back to the market</ButtonLink>} />
        ) : (
          <ErrorState error={profile.error} onRetry={profile.refetch} />
        )}
      </div>
    );
  }

  const seller = profile.data;
  const isMe = me?.id === seller.id;
  const stats = [
    [seller.ratingCount ? Number(seller.ratingAvg).toFixed(1) : 'New', seller.ratingCount ? `${seller.ratingCount} reviews` : 'No reviews yet'],
    [formatNumber(seller.deliveredOrders || 0), 'orders delivered'],
    [formatNumber(seller.activeListings), 'live listings']
  ];

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="relative h-44 overflow-hidden rounded-[2.5rem] bg-leaf-900 sm:h-56">
        <LeafPattern className="text-white opacity-[0.05]" size={84} />
        <Sprig className="absolute -bottom-12 right-10 h-64 rotate-[22deg] text-leaf-700" veins={false} />
        <Sprig className="absolute -bottom-16 right-44 h-52 -rotate-[18deg] text-leaf-800" veins={false} />
        <Sprig className="absolute -top-16 left-1/3 h-48 rotate-[160deg] text-leaf-800" veins={false} />
      </div>

      <div className="px-2 sm:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <Avatar user={seller} size="2xl" className="-mt-14 rounded-full ring-[6px] ring-sage-50" />
            <div className="pb-1">
              <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{seller.name}</h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-sage-600">
                {seller.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" aria-hidden /> {seller.location}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <CalendarDays className="h-4 w-4" aria-hidden /> Selling since {formatDate(seller.createdAt)}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 pb-1">
            {isMe ? (
              <ButtonLink to="/account" variant="secondary">
                Edit profile
              </ButtonLink>
            ) : (
              <>
                <Button onClick={() => start(seller.id)} loading={isPending}>
                  <MessageCircle className="h-4 w-4" aria-hidden /> Message
                </Button>
                <ReportButton targetType="user" targetId={seller.id} label="Report" />
              </>
            )}
          </div>
        </div>

        {seller.bio && <p className="mt-5 max-w-3xl text-[17px] leading-relaxed text-sage-800">{seller.bio}</p>}

        <dl className="mt-6 grid max-w-xl grid-cols-3 gap-3">
          {stats.map(([value, label]) => (
            <div key={label} className="rounded-2xl border border-sage-200 bg-white px-4 py-3">
              <dt className="sr-only">{label}</dt>
              <dd className="font-display text-2xl font-semibold text-leaf-950">{value}</dd>
              <dd className="text-xs text-sage-600">{label}</dd>
            </div>
          ))}
        </dl>
      </div>

      <Tabs
        className="mt-10"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'listings', label: `Products (${seller.activeListings})` },
          { value: 'reviews', label: `Reviews (${seller.ratingCount})` }
        ]}
      />
      <div className="mt-8">{tab === 'listings' ? <Listings sellerId={seller.id} /> : <Reviews seller={seller} />}</div>
    </div>
  );
}
