import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  Check,
  CheckCheck,
  Clock3,
  ImagePlus,
  Info,
  MessagesSquare,
  Search,
  SendHorizontal,
  Store,
  X
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { LeafPattern, SprigPair } from '../components/Botanical';
import { OrderStatusBadge } from '../components/OrderCard';
import ProductImage from '../components/ProductImage';
import ReportButton from '../components/ReportDialog';
import { Avatar, Button, ButtonLink, Drawer, EmptyState, ErrorState, IconButton, Rating, Skeleton, Spinner, Tabs } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';
import { useToast } from '../context/ToastContext';
import { api, assetUrl } from '../lib/api';
import { QUICK_REPLIES } from '../lib/constants';
import { cx } from '../lib/cx';
import { dayLabel, formatCFA, formatDate, formatTime, presenceLabel, timeAgo } from '../lib/format';
import { session } from '../lib/storage';

const GROUP_GAP_MS = 5 * 60 * 1000;
const TYPING_IDLE_MS = 3000;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/* ---------- Conversation list ---------- */

function ConversationRow({ conversation, active, meId }) {
  const { isOnline, isTyping } = useRealtime();
  const other = conversation.otherUser;
  const typing = isTyping(conversation.id);
  const mine = conversation.lastMessageSenderId === meId;
  const unread = conversation.unreadCount > 0;

  return (
    <Link
      to={`/messages/${conversation.id}`}
      className={cx(
        'flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors',
        active ? 'bg-leaf-50 ring-1 ring-inset ring-leaf-600/10' : 'hover:bg-sage-50'
      )}
      aria-current={active ? 'page' : undefined}
    >
      <Avatar user={other} size="lg" online={isOnline(other?.id, other?.online)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className={cx('truncate text-[15px]', unread ? 'font-bold text-leaf-950' : 'font-semibold text-leaf-950')}>{other?.name}</p>
          <span className={cx('shrink-0 text-xs', unread ? 'font-semibold text-leaf-600' : 'text-sage-500')}>
            {timeAgo(conversation.lastMessageAt)}
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          {typing ? (
            <p className="truncate text-sm font-medium italic text-leaf-600">typing…</p>
          ) : (
            <p className={cx('flex min-w-0 items-center gap-1 text-sm', unread ? 'font-medium text-sage-900' : 'text-sage-600')}>
              {mine &&
                (conversation.lastMessageRead ? (
                  <CheckCheck className="h-4 w-4 shrink-0 text-leaf-500" aria-label="Read" />
                ) : (
                  <Check className="h-4 w-4 shrink-0 text-sage-400" aria-label="Sent" />
                ))}
              <span className="truncate">{conversation.lastMessageText || 'Say hello 👋'}</span>
            </p>
          )}
          {unread && (
            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-leaf-600 px-1.5 text-[11px] font-bold text-white">
              {conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}

function ConversationList({ conversations, activeId, meId }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const unreadTotal = (conversations.data || []).filter((c) => c.unreadCount > 0).length;
  const shown = (conversations.data || []).filter(
    (c) =>
      (filter === 'all' || c.unreadCount > 0) &&
      (!search.trim() || c.otherUser?.name.toLowerCase().includes(search.trim().toLowerCase()))
  );

  return (
    <div className="flex h-full flex-col">
      <div className="space-y-3 px-4 pb-3 pt-5">
        <h1 className="font-display text-2xl font-semibold">Messages</h1>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" aria-hidden />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search conversations"
            className="h-10 w-full rounded-full bg-sage-100 pl-10 pr-4 text-sm placeholder:text-sage-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-leaf-500/15"
            aria-label="Search conversations"
          />
        </div>
        <Tabs
          value={filter}
          onChange={setFilter}
          tabs={[
            { value: 'all', label: 'All' },
            { value: 'unread', label: 'Unread', count: unreadTotal }
          ]}
        />
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-24 md:pb-4">
        {conversations.isPending ? (
          <div className="space-y-2 px-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 py-2">
                <Skeleton className="h-14 w-14 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-3/4" />
                </div>
              </div>
            ))}
          </div>
        ) : conversations.isError ? (
          <ErrorState error={conversations.error} onRetry={conversations.refetch} />
        ) : !conversations.data.length ? (
          <EmptyState icon={MessagesSquare} title="No conversations yet" compact>
            Open a listing and tap “Ask the seller” to start chatting.
          </EmptyState>
        ) : !shown.length ? (
          <p className="px-4 py-10 text-center text-sm text-sage-500">No conversations match.</p>
        ) : (
          <div className="space-y-0.5">
            {shown.map((c) => (
              <ConversationRow key={c.id} conversation={c} active={c.id === activeId} meId={meId} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- Messages ---------- */

// Marks where consecutive messages from the same person (within a few minutes) start and end.
function annotate(items) {
  return items.map((message, index) => {
    const prev = items[index - 1];
    const next = items[index + 1];
    const day = dayLabel(message.createdAt);
    const sameDayPrev = prev && dayLabel(prev.createdAt) === day;
    const joinsPrev =
      sameDayPrev && prev.senderId === message.senderId && new Date(message.createdAt) - new Date(prev.createdAt) < GROUP_GAP_MS;
    const joinsNext =
      next &&
      dayLabel(next.createdAt) === day &&
      next.senderId === message.senderId &&
      new Date(next.createdAt) - new Date(message.createdAt) < GROUP_GAP_MS;
    return { message, showDay: !sameDayPrev, first: !joinsPrev, last: !joinsNext };
  });
}

function ProductReference({ product, mine }) {
  return (
    <Link
      to={`/products/${product.id}`}
      className={cx(
        'mb-1.5 flex items-center gap-2.5 rounded-2xl p-1.5 pr-3 transition-colors',
        mine ? 'bg-white/10 hover:bg-white/15' : 'bg-sage-50 hover:bg-sage-100'
      )}
    >
      <ProductImage product={product} className="h-11 w-11 shrink-0 rounded-xl" iconClassName="h-4 w-4" />
      <span className="min-w-0 text-xs">
        <span className="block truncate font-semibold">{product.name}</span>
        <span className={mine ? 'text-leaf-100' : 'text-sage-600'}>
          {formatCFA(product.price)} / {product.unit}
        </span>
      </span>
    </Link>
  );
}

function MessageBubble({ message, mine, first, last, other, onOpenImage, onRetry, onMediaLoad }) {
  const imageSrc = message.localImage ? message.imageUrl : assetUrl(message.imageUrl);
  const onlyImage = message.imageUrl && !message.body && !message.product;

  return (
    <div className={cx('flex items-end gap-2', mine ? 'justify-end' : 'justify-start', first ? 'mt-3' : 'mt-0.5')}>
      {!mine && <span className="w-8 shrink-0">{last && <Avatar user={other} size="sm" />}</span>}
      <div className={cx('flex max-w-[78%] flex-col sm:max-w-[62%]', mine ? 'items-end' : 'items-start')}>
        <div
          className={cx(
            'relative leading-relaxed shadow-sm',
            onlyImage ? 'p-1' : 'px-3.5 py-2',
            mine ? 'bg-leaf-700 text-white' : 'bg-white text-sage-900 ring-1 ring-sage-200/80',
            'rounded-3xl',
            mine ? [!first && 'rounded-tr-lg', last ? 'rounded-br-md' : 'rounded-br-lg'] : [!first && 'rounded-tl-lg', last ? 'rounded-bl-md' : 'rounded-bl-lg'],
            message.pending && 'opacity-75'
          )}
        >
          {message.product && <ProductReference product={message.product} mine={mine} />}
          {message.imageUrl && (
            <button
              type="button"
              onClick={() => onOpenImage(imageSrc)}
              className={cx('block overflow-hidden rounded-[1.25rem]', !onlyImage && 'mb-1.5 mt-0.5')}
              aria-label="Open photo"
            >
              <img src={imageSrc} alt="Photo message" onLoad={onMediaLoad} className="max-h-72 w-full min-w-[11rem] max-w-[280px] object-cover" />
            </button>
          )}
          {message.body && <p className="whitespace-pre-wrap break-words text-[15px]">{message.body}</p>}
          <span
            className={cx(
              'flex items-center justify-end gap-1 whitespace-nowrap text-[11px]',
              onlyImage ? 'absolute bottom-2.5 right-3 rounded-full bg-black/40 px-2 py-0.5 text-white' : 'mt-0.5',
              !onlyImage && (mine ? 'text-leaf-200' : 'text-sage-400')
            )}
          >
            {formatTime(message.createdAt)}
            {mine &&
              (message.pending ? (
                <Clock3 className="h-3.5 w-3.5" aria-label="Sending" />
              ) : message.failed ? null : message.readAt ? (
                <CheckCheck className={cx('h-4 w-4', onlyImage ? 'text-leaf-300' : 'text-leaf-200')} aria-label="Seen" />
              ) : (
                <Check className="h-3.5 w-3.5 opacity-70" aria-label="Sent" />
              ))}
          </span>
        </div>
        {message.failed && (
          <button type="button" onClick={() => onRetry(message)} className="mt-1 flex items-center gap-1 text-xs font-semibold text-clay-600">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden /> Not sent · Tap to retry
          </button>
        )}
      </div>
    </div>
  );
}

function TypingBubble({ other }) {
  return (
    <div className="mt-3 flex items-end gap-2" role="status">
      <Avatar user={other} size="sm" />
      <div className="flex items-center gap-1 rounded-3xl rounded-bl-md bg-white px-4 py-3.5 shadow-sm ring-1 ring-sage-200/80">
        <span className="sr-only">{other?.name} is typing</span>
        {[0, 150, 300].map((delay) => (
          <span key={delay} className="h-2 w-2 animate-bounce rounded-full bg-leaf-400" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </div>
    </div>
  );
}

function Lightbox({ src, onClose }) {
  useEffect(() => {
    const onKey = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] flex animate-fade-up items-center justify-center bg-leaf-950/90 p-4" onClick={onClose} role="dialog" aria-label="Photo">
      <IconButton variant="white" className="absolute right-4 top-4" onClick={onClose} aria-label="Close photo">
        <X className="h-5 w-5" />
      </IconButton>
      <img src={src} alt="" className="max-h-full max-w-full rounded-2xl object-contain shadow-pop" />
    </div>
  );
}

/* ---------- Composer ---------- */

function Composer({ conversationId, onSend, disabled, product, onRemoveProduct, quickReplies }) {
  const draftKey = `toumai.draft.${conversationId}`;
  const [text, setText] = useState(() => session.get(draftKey, ''));
  const [image, setImage] = useState(null);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const toast = useToast();
  const { sendTyping } = useRealtime();
  const typingState = useRef({ active: false, timer: null });

  const stopTyping = useCallback(() => {
    clearTimeout(typingState.current.timer);
    if (typingState.current.active) {
      typingState.current.active = false;
      sendTyping(conversationId, false);
    }
  }, [conversationId, sendTyping]);

  useEffect(() => stopTyping, [stopTyping]);
  useEffect(() => session.set(draftKey, text), [draftKey, text]);
  useEffect(() => () => image && URL.revokeObjectURL(image.preview), [image]);

  // Grow the textarea with its content, up to a limit.
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  useEffect(() => {
    if (window.matchMedia('(min-width: 768px)').matches) inputRef.current?.focus();
  }, [conversationId]);

  const onChange = (event) => {
    setText(event.target.value);
    if (!typingState.current.active) {
      typingState.current.active = true;
      sendTyping(conversationId, true);
    }
    clearTimeout(typingState.current.timer);
    typingState.current.timer = setTimeout(stopTyping, TYPING_IDLE_MS);
  };

  const pickImage = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return toast.error('Send a JPEG, PNG or WebP photo');
    if (file.size > MAX_IMAGE_BYTES) return toast.error('Photos must be 5 MB or smaller');
    setImage({ file, preview: URL.createObjectURL(file) });
  };

  const submit = (body = text) => {
    const trimmed = body.trim();
    if ((!trimmed && !image) || disabled) return;
    onSend({ body: trimmed, file: image?.file, product });
    stopTyping();
    setText('');
    setImage(null);
    onRemoveProduct();
    inputRef.current?.focus();
  };

  if (disabled) {
    return (
      <p className="border-t border-sage-200 bg-white px-4 py-5 text-center text-sm text-sage-500">
        This account is no longer active, so you can’t reply.
      </p>
    );
  }

  return (
    <div className="border-t border-sage-200 bg-white px-3 pb-3 pt-2.5 pb-safe sm:px-4">
      {quickReplies && (
        <div className="scrollbar-none -mx-1 mb-2.5 flex gap-2 overflow-x-auto px-1">
          {QUICK_REPLIES.map((reply) => (
            <button
              key={reply}
              type="button"
              onClick={() => submit(reply)}
              className="shrink-0 rounded-full border border-leaf-200 bg-leaf-50 px-3.5 py-1.5 text-xs font-semibold text-leaf-800 transition hover:border-leaf-400"
            >
              {reply}
            </button>
          ))}
        </div>
      )}
      {(product || image) && (
        <div className="mb-2.5 flex flex-wrap gap-2">
          {product && (
            <div className="flex items-center gap-2 rounded-2xl bg-sage-50 py-1.5 pl-1.5 pr-2 text-sm ring-1 ring-sage-200">
              <ProductImage product={product} className="h-9 w-9 rounded-xl" iconClassName="h-4 w-4" />
              <span className="max-w-[12rem] truncate">
                About <span className="font-semibold">{product.name}</span>
              </span>
              <button type="button" onClick={onRemoveProduct} className="rounded-full p-1 text-sage-400 hover:bg-sage-200 hover:text-sage-700" aria-label="Remove listing">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
          {image && (
            <div className="relative">
              <img src={image.preview} alt="Photo to send" className="h-16 w-16 rounded-2xl object-cover ring-1 ring-sage-200" />
              <button
                type="button"
                onClick={() => setImage(null)}
                className="absolute -right-1.5 -top-1.5 rounded-full bg-leaf-950 p-1 text-white shadow"
                aria-label="Remove photo"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <IconButton onClick={() => fileRef.current?.click()} aria-label="Attach a photo" className="mb-0.5 text-leaf-700 hover:bg-leaf-50">
          <ImagePlus className="h-5 w-5" />
        </IconButton>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickImage} />
        <textarea
          ref={inputRef}
          value={text}
          onChange={onChange}
          onBlur={stopTyping}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder={product ? `Ask about ${product.name}…` : 'Write a message…'}
          className="min-h-11 flex-1 resize-none rounded-3xl border border-sage-200 bg-sage-50 px-4 py-2.5 text-[15px] leading-6 placeholder:text-sage-400 focus:border-leaf-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-leaf-500/15"
          aria-label="Message"
        />
        <button
          type="submit"
          disabled={!text.trim() && !image}
          className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-leaf-600 text-white transition hover:bg-leaf-700 disabled:bg-sage-200 disabled:text-sage-400"
          aria-label="Send"
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
}

/* ---------- Details panel ---------- */

function DetailsPanel({ other, items }) {
  const { isOnline, lastSeenOf } = useRealtime();
  const orders = useQuery({
    queryKey: ['orders', 'with', other.id],
    queryFn: () => api('/api/orders', { query: { with: other.id, pageSize: 5 } }).then((d) => d.items)
  });
  const discussed = [...new Map(items.filter((m) => m.product).map((m) => [m.product.id, m.product])).values()].slice(-4).reverse();
  const live = { ...other, online: isOnline(other.id, other.online), lastSeenAt: lastSeenOf(other.id, other.lastSeenAt) };

  return (
    <div className="space-y-7 p-5">
      <div className="flex flex-col items-center text-center">
        <Avatar user={other} size="xl" online={live.online} />
        <p className="mt-3 font-display text-xl font-semibold text-leaf-950">{other.name}</p>
        <p className="text-sm capitalize text-sage-600">
          {other.role}
          {other.location && ` · ${other.location}`}
        </p>
        <p className={cx('mt-1 text-xs font-semibold', live.online ? 'text-leaf-600' : 'text-sage-500')}>{presenceLabel(live)}</p>
        {other.role === 'seller' && (
          <>
            <Rating value={other.ratingAvg} count={other.ratingCount} className="mt-2" />
            <ButtonLink to={`/sellers/${other.id}`} variant="secondary" size="sm" className="mt-4">
              <Store className="h-4 w-4" aria-hidden /> Visit shop
            </ButtonLink>
          </>
        )}
      </div>

      <section>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-sage-500">Orders together</h3>
        {orders.isPending ? (
          <Spinner className="py-4" />
        ) : !orders.data?.length ? (
          <p className="rounded-2xl bg-sage-50 px-4 py-3 text-sm text-sage-600">No orders between you yet.</p>
        ) : (
          <ul className="space-y-2">
            {orders.data.map((order) => (
              <li key={order.id}>
                <Link to={`/orders/${order.id}`} className="flex items-center justify-between gap-2 rounded-2xl bg-sage-50 px-3.5 py-2.5 text-sm hover:bg-sage-100">
                  <span>
                    <span className="block font-semibold text-leaf-950">#{order.id} · {formatCFA(order.total)}</span>
                    <span className="text-xs text-sage-500">{formatDate(order.createdAt)}</span>
                  </span>
                  <OrderStatusBadge status={order.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {discussed.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-sage-500">Listings in this chat</h3>
          <ul className="space-y-2">
            {discussed.map((product) => (
              <li key={product.id}>
                <Link to={`/products/${product.id}`} className="flex items-center gap-3 rounded-2xl p-1.5 hover:bg-sage-50">
                  <ProductImage product={product} className="h-11 w-11 rounded-xl" iconClassName="h-4 w-4" />
                  <span className="min-w-0 text-sm">
                    <span className="block truncate font-semibold text-leaf-950">{product.name}</span>
                    <span className="text-sage-600">
                      {formatCFA(product.price)} / {product.unit}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="border-t border-sage-100 pt-4 text-center">
        <ReportButton targetType="user" targetId={other.id} label={`Report ${other.name.split(' ')[0]}`} />
      </div>
    </div>
  );
}

/* ---------- Thread ---------- */

function Thread({ id }) {
  const { user } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { isOnline, lastSeenOf, isTyping } = useRealtime();
  const scrollRef = useRef(null);
  const [atBottom, setAtBottom] = useState(true);
  const atBottomRef = useRef(true);
  const [newBelow, setNewBelow] = useState(0);
  const [lightbox, setLightbox] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [product, setProduct] = useState(location.state?.product || null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const previousHeight = useRef(null);
  const firstUnreadId = useRef(undefined);

  const conversation = useQuery({
    queryKey: ['conversation', id],
    queryFn: () => api(`/api/conversations/${id}`).then((d) => d.conversation)
  });
  const messages = useQuery({
    queryKey: ['messages', id],
    queryFn: () => api(`/api/conversations/${id}/messages`)
  });

  const items = useMemo(() => messages.data?.items || [], [messages.data]);
  const annotated = useMemo(() => annotate(items), [items]);
  const lastId = items.at(-1)?.id;
  const firstId = items[0]?.id;
  const hasUnread = items.some((m) => m.senderId !== user.id && !m.readAt && !m.pending);

  // Remember where unread messages started when the thread was opened, for the "New messages" divider.
  if (messages.data && firstUnreadId.current === undefined) {
    firstUnreadId.current = items.find((m) => m.senderId !== user.id && !m.readAt)?.id ?? null;
  }

  const markRead = useMutation({
    mutationFn: () => api(`/api/conversations/${id}/read`, { method: 'POST' }),
    onSuccess: () => {
      const now = new Date().toISOString();
      queryClient.setQueryData(['messages', id], (current) =>
        current && { ...current, items: current.items.map((m) => (m.senderId !== user.id && !m.readAt ? { ...m, readAt: now } : m)) }
      );
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
    }
  });
  const markedUpTo = useRef(null);
  const { mutate: markReadNow } = markRead;
  useEffect(() => {
    if (hasUnread && markedUpTo.current !== lastId) {
      markedUpTo.current = lastId;
      markReadNow();
    }
  }, [hasUnread, lastId, markReadNow]);

  const scrollToBottom = useCallback((behavior = 'auto') => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior });
    setNewBelow(0);
  }, []);

  // Follow new messages when already at the bottom (or when I sent them); otherwise count them.
  const lastMessage = items.at(-1);
  useLayoutEffect(() => {
    if (!lastMessage) return;
    if (atBottom || lastMessage.senderId === user.id) scrollToBottom();
    else setNewBelow((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId]);

  const typing = isTyping(id);
  useEffect(() => {
    if (typing && atBottom) scrollToBottom('smooth');
  }, [typing, atBottom, scrollToBottom]);

  // Keep the visible message in place after older ones are prepended.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && previousHeight.current !== null) {
      el.scrollTop += el.scrollHeight - previousHeight.current;
      previousHeight.current = null;
    }
  }, [firstId]);

  const loadOlder = async () => {
    if (!firstId) return;
    setLoadingOlder(true);
    try {
      const older = await api(`/api/conversations/${id}/messages`, { query: { before: firstId } });
      previousHeight.current = scrollRef.current?.scrollHeight ?? null;
      queryClient.setQueryData(['messages', id], (current) => ({ items: [...older.items, ...(current?.items || [])], hasMore: older.hasMore }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoadingOlder(false);
    }
  };

  // Shows the message immediately, then swaps in the saved one (or marks it failed).
  const send = async ({ body, file, product: about }) => {
    const tempId = `temp-${Date.now()}`;
    const temp = {
      id: tempId,
      conversationId: id,
      senderId: user.id,
      body,
      imageUrl: file ? URL.createObjectURL(file) : null,
      localImage: Boolean(file),
      product: about || null,
      createdAt: new Date().toISOString(),
      readAt: null,
      pending: true
    };
    const patch = (fn) => queryClient.setQueryData(['messages', id], (current) => current && { ...current, items: fn(current.items) });
    patch((list) => [...list, temp]);

    try {
      let payload = { body, productId: about?.id };
      if (file) {
        payload = new FormData();
        payload.append('body', body);
        payload.append('image', file);
        if (about) payload.append('productId', about.id);
      }
      const { message } = await api(`/api/conversations/${id}/messages`, { method: 'POST', body: payload });
      patch((list) => {
        const rest = list.filter((m) => m.id !== tempId);
        return rest.some((m) => m.id === message.id) ? rest : [...rest, message];
      });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
    } catch (err) {
      patch((list) => list.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true, retry: { body, file, product: about } } : m)));
      toast.error(err.message);
    }
  };

  const retry = (message) => {
    queryClient.setQueryData(['messages', id], (current) => current && { ...current, items: current.items.filter((m) => m.id !== message.id) });
    send(message.retry);
  };

  if (conversation.isPending) return <Spinner className="flex-1" />;
  if (conversation.isError) {
    return (
      <EmptyState
        className="m-auto"
        title="Conversation not found"
        action={
          <ButtonLink to="/messages" variant="secondary">
            Back to messages
          </ButtonLink>
        }
      />
    );
  }

  const other = conversation.data.otherUser;
  const live = { ...other, online: isOnline(other.id, other.online), lastSeenAt: lastSeenOf(other.id, other.lastSeenAt) };
  const showQuickReplies = other.role === 'seller' && user.role !== 'admin' && (items.length === 0 || Boolean(product));

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-sage-200 bg-white/90 px-3 py-3 backdrop-blur sm:px-5">
          <Link to="/messages" className="rounded-full p-2 text-sage-600 hover:bg-sage-100 md:hidden" aria-label="All conversations">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <Avatar user={other} online={live.online} />
          <div className="min-w-0 flex-1">
            {other.role === 'seller' ? (
              <Link to={`/sellers/${other.id}`} className="block truncate font-semibold text-leaf-950 hover:text-leaf-700">
                {other.name}
              </Link>
            ) : (
              <p className="truncate font-semibold text-leaf-950">{other.name}</p>
            )}
            <p className={cx('truncate text-xs font-medium', typing || live.online ? 'text-leaf-600' : 'text-sage-500')}>
              {typing ? 'typing…' : presenceLabel(live)}
            </p>
          </div>
          <IconButton onClick={() => setDetailsOpen(true)} aria-label="Conversation details" className="xl:hidden">
            <Info className="h-5 w-5" />
          </IconButton>
        </header>

        <div className="relative min-h-0 flex-1 bg-sage-50">
          <LeafPattern className="text-leaf-700 opacity-[0.03]" size={110} />
          <div
            ref={scrollRef}
            onScroll={(event) => {
              const el = event.currentTarget;
              const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
              atBottomRef.current = bottom;
              setAtBottom(bottom);
              if (bottom) setNewBelow(0);
            }}
            className="absolute inset-0 overflow-y-auto px-3 py-4 sm:px-6"
          >
            <div className="relative mx-auto max-w-3xl">
              {messages.isPending && <Spinner />}
              {messages.isError && <ErrorState error={messages.error} onRetry={messages.refetch} />}
              {messages.data?.hasMore && (
                <div className="pb-2 text-center">
                  <Button variant="white" size="sm" onClick={loadOlder} loading={loadingOlder}>
                    Load earlier messages
                  </Button>
                </div>
              )}
              {messages.data && items.length === 0 && (
                <div className="flex flex-col items-center py-12 text-center">
                  <SprigPair className="h-16 w-16" />
                  <p className="mt-4 font-display text-lg font-semibold text-leaf-950">Start the conversation</p>
                  <p className="mt-1 max-w-xs text-sm text-sage-600">
                    Ask {other.name.split(' ')[0]} about freshness, quantities or delivery. Messages are private between you two.
                  </p>
                </div>
              )}
              {annotated.map(({ message, showDay, first, last }) => (
                <Fragment key={message.id}>
                  {showDay && (
                    <div className="my-5 flex justify-center">
                      <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-sage-600 shadow-sm ring-1 ring-sage-200/70">
                        {dayLabel(message.createdAt)}
                      </span>
                    </div>
                  )}
                  {message.id === firstUnreadId.current && (
                    <div className="my-4 flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-leaf-600">
                      <span className="h-px flex-1 bg-leaf-200" />
                      New messages
                      <span className="h-px flex-1 bg-leaf-200" />
                    </div>
                  )}
                  <MessageBubble
                    message={message}
                    mine={message.senderId === user.id}
                    first={first}
                    last={last}
                    other={other}
                    onOpenImage={setLightbox}
                    onRetry={retry}
                    onMediaLoad={() => atBottomRef.current && scrollToBottom()}
                  />
                </Fragment>
              ))}
              {typing && <TypingBubble other={other} />}
            </div>
          </div>
          {!atBottom && (
            <button
              type="button"
              onClick={() => scrollToBottom('smooth')}
              className="absolute bottom-4 right-4 flex h-10 items-center gap-1.5 rounded-full bg-white px-3 text-sm font-semibold text-leaf-800 shadow-lift ring-1 ring-sage-200"
              aria-label="Jump to latest message"
            >
              <ArrowDown className="h-4 w-4" />
              {newBelow > 0 && `${newBelow} new`}
            </button>
          )}
        </div>

        <Composer
          key={id}
          conversationId={id}
          onSend={send}
          disabled={other.status !== 'active'}
          product={product}
          onRemoveProduct={() => setProduct(null)}
          quickReplies={showQuickReplies}
        />
      </div>

      <aside className="hidden w-80 shrink-0 overflow-y-auto border-l border-sage-200 bg-white xl:block">
        <DetailsPanel other={other} items={items} />
      </aside>
      <Drawer open={detailsOpen} onClose={() => setDetailsOpen(false)} title="Details">
        <DetailsPanel other={other} items={items} />
      </Drawer>
      {lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}
    </div>
  );
}

export default function MessagesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { conversationId } = useParams();
  const activeId = conversationId ? Number(conversationId) : null;

  const conversations = useQuery({
    queryKey: ['conversations'],
    queryFn: () => api('/api/conversations').then((d) => d.items)
  });

  // On wide screens, open the most recent conversation instead of an empty pane.
  useEffect(() => {
    if (!activeId && conversations.data?.length && window.matchMedia('(min-width: 768px)').matches) {
      navigate(`/messages/${conversations.data[0].id}`, { replace: true });
    }
  }, [activeId, conversations.data, navigate]);

  return (
    <div className="h-[calc(100dvh-72px)] md:container-page md:py-4">
      <div className="flex h-full overflow-hidden bg-white md:rounded-4xl md:border md:border-sage-200 md:shadow-card">
        <aside className={cx('w-full shrink-0 border-sage-200 md:w-[340px] md:border-r', activeId && 'hidden md:block')}>
          <ConversationList conversations={conversations} activeId={activeId} meId={user.id} />
        </aside>
        <section className={cx('min-w-0 flex-1', activeId ? 'flex' : 'hidden md:flex')}>
          {activeId ? (
            <Thread key={activeId} id={activeId} />
          ) : (
            <EmptyState className="m-auto" icon={MessagesSquare} title="Your conversations">
              Chats with buyers and sellers appear here. Pick one on the left to continue.
            </EmptyState>
          )}
        </section>
      </div>
    </div>
  );
}
