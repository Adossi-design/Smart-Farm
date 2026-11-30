import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { apiOrigin } from '../lib/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const RealtimeContext = createContext({
  isOnline: (_userId, fallback) => Boolean(fallback),
  lastSeenOf: (_userId, fallback) => fallback,
  isTyping: () => false,
  sendTyping: () => {}
});

// A typing indicator expires on its own in case the "stopped typing" event is lost.
const TYPING_TTL_MS = 6000;

/** Keeps a socket open while signed in and turns server events into cache and UI state. */
export function RealtimeProvider({ children }) {
  const { token, user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;

  const socketRef = useRef(null);
  const [presence, setPresence] = useState(() => new Map());
  const [typing, setTyping] = useState(() => new Map());
  const typingTimers = useRef(new Map());

  const userId = user?.id;

  const setTypingFor = useCallback((conversationId, isTyping) => {
    clearTimeout(typingTimers.current.get(conversationId));
    setTyping((current) => {
      const next = new Map(current);
      if (isTyping) next.set(conversationId, true);
      else next.delete(conversationId);
      return next;
    });
    if (isTyping) {
      typingTimers.current.set(
        conversationId,
        setTimeout(() => setTypingFor(conversationId, false), TYPING_TTL_MS)
      );
    }
  }, []);

  useEffect(() => {
    if (!token || !userId) return undefined;

    const socket = io(apiOrigin, { auth: { token }, transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('message:new', ({ conversationId, message }) => {
      queryClient.setQueryData(['messages', conversationId], (current) => {
        if (!current || current.items.some((m) => m.id === message.id)) return current;
        return { ...current, items: [...current.items, message] };
      });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
      if (message.senderId !== userId) {
        setTypingFor(conversationId, false);
        if (pathRef.current !== `/messages/${conversationId}`) {
          toast.info(message.imageUrl && !message.body ? 'New photo message' : 'You have a new message', {
            label: 'Open',
            onClick: () => navigate(`/messages/${conversationId}`)
          });
        }
      }
    });

    socket.on('messages:read', ({ conversationId }) => {
      queryClient.invalidateQueries({ queryKey: ['messages', conversationId] });
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['unread-count'] });
    });

    socket.on('typing', ({ conversationId, isTyping }) => setTypingFor(conversationId, isTyping));

    socket.on('presence', ({ userId: who, online, lastSeenAt }) => {
      setPresence((current) => new Map(current).set(who, { online, lastSeenAt }));
    });

    const onOrderChange = (event) => (payload) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', payload.orderId] });
      queryClient.invalidateQueries({ queryKey: ['seller-stats'] });
      if (event === 'order:new' && payload.sellerId === userId) {
        toast.info(`New order #${payload.orderId} received`, { label: 'View', onClick: () => navigate(`/orders/${payload.orderId}`) });
      }
      if (event === 'order:updated' && payload.buyerId === userId && ['confirmed', 'ready', 'delivered'].includes(payload.status)) {
        const text = { confirmed: 'has been accepted by the seller', ready: 'is ready', delivered: 'has been delivered' }[payload.status];
        toast.info(`Order #${payload.orderId} ${text}`, { label: 'View', onClick: () => navigate(`/orders/${payload.orderId}`) });
      }
    };
    socket.on('order:new', onOrderChange('order:new'));
    socket.on('order:updated', onOrderChange('order:updated'));

    const timers = typingTimers.current;
    return () => {
      socket.disconnect();
      socketRef.current = null;
      timers.forEach(clearTimeout);
      timers.clear();
    };
  }, [token, userId, queryClient, toast, navigate, setTypingFor]);

  const value = useMemo(
    () => ({
      isOnline: (id, fallback) => presence.get(id)?.online ?? Boolean(fallback),
      lastSeenOf: (id, fallback) => presence.get(id)?.lastSeenAt ?? fallback,
      isTyping: (conversationId) => typing.has(conversationId),
      sendTyping: (conversationId, isTyping) => socketRef.current?.emit('typing', { conversationId, isTyping })
    }),
    [presence, typing]
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export const useRealtime = () => useContext(RealtimeContext);
