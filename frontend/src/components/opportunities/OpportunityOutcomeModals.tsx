import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, RotateCcw, X, XCircle } from 'lucide-react';
import { extractApiError } from '../../services/api';
import { opportunityService } from '../../services/opportunityService';
import {
  OPPORTUNITY_STAGES,
  type OpportunityDetail,
  type OpportunityStage,
  type OpportunitySummary,
} from '../../types/opportunity';
import { Button } from '../ui/Button';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../ui/FormField';
import { ErrorState } from '../ui/States';

function todayDateInput() {
  return new Date().toISOString().slice(0, 10);
}

export function WinOpportunityModal({
  open,
  opportunity,
  onClose,
  onCompleted,
}: {
  open: boolean;
  opportunity: OpportunitySummary | OpportunityDetail;
  onClose: () => void;
  onCompleted: (updated: OpportunityDetail) => void;
}) {
  const [actualRevenue, setActualRevenue] = useState('');
  const [actualCloseDate, setActualCloseDate] = useState(todayDateInput());
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setActualRevenue(String(opportunity.estimatedRevenue));
      setActualCloseDate(todayDateInput());
      setNotes('');
      setError(null);
    }
  }, [open, opportunity]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const revenue = Number(actualRevenue);
    if (!Number.isFinite(revenue) || revenue < 0) {
      setError('Actual revenue must be zero or greater.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const updated = await opportunityService.win(opportunity.opportunityId, {
        actualRevenue: revenue,
        actualCloseDate: actualCloseDate ? new Date(`${actualCloseDate}T00:00:00Z`).toISOString() : undefined,
        notes: notes.trim() || undefined,
      });
      onCompleted(updated);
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
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">Close Opportunity as Won</h2>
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
            Closing <strong>{opportunity.name}</strong> as Won moves it to stage <strong>Close</strong> with{' '}
            <strong>100%</strong> probability and locks editing unless reopened.
          </p>

          {error && <ErrorState title="Could not mark Won" message={error} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Actual Revenue ($)" htmlFor="win-rev" required>
              <TextInput
                id="win-rev"
                type="number"
                min="0"
                step="0.01"
                required
                value={actualRevenue}
                onChange={(e) => setActualRevenue(e.target.value)}
              />
            </FormField>

            <FormField label="Close Date" htmlFor="win-date" required>
              <TextInput
                id="win-date"
                type="date"
                required
                value={actualCloseDate}
                onChange={(e) => setActualCloseDate(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Closing Notes" htmlFor="win-notes">
            <TextAreaInput
              id="win-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contract signed, annual billing approved..."
            />
          </FormField>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Mark as Won'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function LoseOpportunityModal({
  open,
  opportunity,
  onClose,
  onCompleted,
}: {
  open: boolean;
  opportunity: OpportunitySummary | OpportunityDetail;
  onClose: () => void;
  onCompleted: (updated: OpportunityDetail) => void;
}) {
  const [reason, setReason] = useState('');
  const [actualCloseDate, setActualCloseDate] = useState(todayDateInput());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setReason('');
      setActualCloseDate(todayDateInput());
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError('Please enter a loss reason (at least 3 characters).');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const updated = await opportunityService.lose(opportunity.opportunityId, {
        reason: reason.trim(),
        actualCloseDate: actualCloseDate ? new Date(`${actualCloseDate}T00:00:00Z`).toISOString() : undefined,
      });
      onCompleted(updated);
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
            <h2 className="text-base font-bold text-slate-900">Close Opportunity as Lost</h2>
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
            Record why <strong>{opportunity.name}</strong> was lost. Probability will be set to <strong>0%</strong> and editing will be locked unless reopened.
          </p>

          {error && <ErrorState title="Could not mark Lost" message={error} />}

          <FormField label="Loss Reason" htmlFor="lose-reason" required>
            <TextAreaInput
              id="lose-reason"
              rows={3}
              required
              minLength={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Selected competitor pricing, project deferred to next fiscal year..."
            />
          </FormField>

          <FormField label="Close Date" htmlFor="lose-date" required>
            <TextInput
              id="lose-date"
              type="date"
              required
              value={actualCloseDate}
              onChange={(e) => setActualCloseDate(e.target.value)}
            />
          </FormField>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={submitting}>
              {submitting ? 'Saving...' : 'Mark as Lost'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ReopenOpportunityModal({
  open,
  opportunity,
  onClose,
  onCompleted,
}: {
  open: boolean;
  opportunity: OpportunitySummary | OpportunityDetail;
  onClose: () => void;
  onCompleted: (updated: OpportunityDetail) => void;
}) {
  const [salesStage, setSalesStage] = useState<OpportunityStage>(opportunity.salesStage);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSalesStage(opportunity.salesStage);
      setReason('');
      setError(null);
    }
  }, [open, opportunity]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const updated = await opportunityService.reopen(opportunity.opportunityId, {
        salesStage,
        reason: reason.trim() || undefined,
      });
      onCompleted(updated);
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
            <RotateCcw className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">Reopen Opportunity</h2>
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
            Reopening <strong>{opportunity.name}</strong> unlocks editing and restores it to an active pipeline stage.
          </p>

          {error && <ErrorState title="Could not reopen" message={error} />}

          <FormField label="Resume at Stage" htmlFor="reopen-stage" required>
            <SelectInput
              id="reopen-stage"
              value={salesStage}
              onChange={(e) => setSalesStage(e.target.value as OpportunityStage)}
            >
              {OPPORTUNITY_STAGES.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Reopen Reason" htmlFor="reopen-reason">
            <TextAreaInput
              id="reopen-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Customer budget approved for Q1, revisiting proposal..."
            />
          </FormField>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Reopening...' : 'Reopen Opportunity'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
