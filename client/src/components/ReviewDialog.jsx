import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { Alert, Button, Field, Modal, StarInput, Textarea } from './ui';

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

export default function ReviewDialog({ order, open, onClose }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const queryClient = useQueryClient();
  const toast = useToast();

  const submit = useMutation({
    mutationFn: () => api(`/api/orders/${order.id}/review`, { method: 'POST', body: { rating, comment } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', order.id] });
      queryClient.invalidateQueries({ queryKey: ['user', order.sellerId] });
      queryClient.invalidateQueries({ queryKey: ['user-reviews', order.sellerId] });
      // Seller ratings appear on product cards too.
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast.success('Thank you for your review.');
      onClose();
    }
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Review ${order.seller?.name || 'the seller'}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => submit.mutate()} disabled={!rating} loading={submit.isPending}>
            Submit review
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-sage-700">How was your order #{order.id}? Your review will help other buyers.</p>
        <div className="flex items-center gap-3">
          <StarInput value={rating} onChange={setRating} />
          <span className="text-sm font-semibold text-leaf-800">{LABELS[rating]}</span>
        </div>
        <Field label="Comment" optional>
          {(props) => (
            <Textarea
              {...props}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1000}
              placeholder="Quality, freshness, delivery…"
            />
          )}
        </Field>
        {submit.isError && <Alert>{submit.error.message}</Alert>}
      </div>
    </Modal>
  );
}
