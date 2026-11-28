import { useEffect, useState, type FormEvent } from 'react';
import { X, XCircle } from 'lucide-react';
import { extractApiError } from '../../services/api';
import { leadService } from '../../services/leadService';
import type { Lead } from '../../types/lead';
import { Button } from '../ui/Button';
import { FormField, TextAreaInput } from '../ui/FormField';
import { ErrorState } from '../ui/States';

export function DisqualifyLeadModal({
  open,
  lead,
  onClose,
  onDisqualified,
}: {
  open: boolean;
  lead: Lead;
  onClose: () => void;
  onDisqualified: (updated: Lead) => void;
}) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError('Please enter a disqualification reason (at least 3 characters).');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const updated = await leadService.disqualify(lead.leadId, reason.trim());
      onDisqualified(updated);
      onClose();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <XCircle className="h-5 w-5 text-rose-600" />
            <h2 className="text-base font-bold text-slate-900">Disqualify Lead</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-600">
            Provide a reason for disqualifying <strong>{lead.fullName}</strong>. Disqualified leads are retained for reporting and cannot be qualified later.
          </p>

          {error && <ErrorState title="Unable to disqualify" message={error} />}

          <FormField label="Disqualification Reason" htmlFor="disq-reason" required>
            <TextAreaInput
              id="disq-reason"
              rows={3}
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., No budget approved, unresponsive after 5 attempts, out of region..."
            />
          </FormField>

          <div className="pt-2 flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={submitting}>
              {submitting ? 'Disqualifying...' : 'Confirm Disqualification'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
