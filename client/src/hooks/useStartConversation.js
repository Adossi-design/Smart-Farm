import { useMutation } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';

/**
 * Opens (or creates) the conversation with another user and navigates to it.
 * An optional product is passed along so the composer can reference it.
 */
export function useStartConversation() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const mutation = useMutation({
    mutationFn: ({ userId }) => api('/api/conversations', { method: 'POST', body: { userId } }),
    onSuccess: (data, { product }) => {
      navigate(`/messages/${data.conversation.id}`, { state: product ? { product } : undefined });
    },
    onError: (error) => toast.error(error.message)
  });

  const start = (userId, product) => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(location.pathname)}`);
      return;
    }
    mutation.mutate({ userId, product });
  };

  return { start, isPending: mutation.isPending };
}
