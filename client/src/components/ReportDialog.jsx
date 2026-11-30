import { useMutation } from '@tanstack/react-query';
import { Flag } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { REPORT_REASONS } from '../lib/constants';
import { Alert, Button, Field, Modal, Select, Textarea } from './ui';

/** A "Report" link that opens a dialog for reporting a listing or a user. */
export default function ReportButton({ targetType, targetId, label = 'Report' }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');

  const submit = useMutation({
    mutationFn: () => api('/api/reports', { method: 'POST', body: { targetType, targetId, reason, details } }),
    onSuccess: () => {
      toast.success('Thank you. An administrator will review your report.');
      setOpen(false);
      setReason('');
      setDetails('');
    }
  });

  const openDialog = () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(location.pathname)}`);
      return;
    }
    submit.reset();
    setOpen(true);
  };

  return (
    <>
      <button type="button" onClick={openDialog} className="inline-flex items-center gap-1.5 text-xs font-medium text-sage-500 hover:text-clay-600">
        <Flag className="h-3.5 w-3.5" aria-hidden />
        {label}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={targetType === 'product' ? 'Report this listing' : 'Report this seller'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => submit.mutate()} disabled={!reason} loading={submit.isPending}>
              Submit report
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="What is the problem?">
            {(props) => (
              <Select {...props} value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="" disabled>
                  Choose a reason
                </option>
                {REPORT_REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Details" optional hint="Please describe what happened, including any relevant dates or order numbers.">
            {(props) => <Textarea {...props} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} />}
          </Field>
          {submit.isError && <Alert>{submit.error.message}</Alert>}
        </div>
      </Modal>
    </>
  );
}
