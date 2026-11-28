import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { extractApiError } from '../../services/api';
import { leadService } from '../../services/leadService';
import type { AccountOption, Lead, QualifyLeadResult } from '../../types/lead';
import { Button } from '../ui/Button';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../ui/FormField';
import { ErrorState } from '../ui/States';

export function QualifyLeadModal({
  open,
  lead,
  onClose,
  onQualified,
}: {
  open: boolean;
  lead: Lead;
  onClose: () => void;
  onQualified: (result: QualifyLeadResult) => void;
}) {
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [existingAccountId, setExistingAccountId] = useState('');
  const [accountName, setAccountName] = useState('');
  const [opportunityName, setOpportunityName] = useState('');
  const [estimatedRevenue, setEstimatedRevenue] = useState('');
  const [expectedCloseDate, setExpectedCloseDate] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setExistingAccountId('');
    const defaultAccount = lead.companyName || lead.fullName;
    setAccountName(defaultAccount);
    setOpportunityName(`${defaultAccount} - ${lead.fullName}`);
    setEstimatedRevenue(String(lead.estimatedBudget));
    setExpectedCloseDate(new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10));
    setDescription('');

    leadService.getAccountOptions().then(setAccounts).catch(() => {});
  }, [open, lead]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await leadService.qualify(lead.leadId, {
        existingAccountId: existingAccountId || null,
        accountName: existingAccountId ? null : accountName.trim() || null,
        opportunityName: opportunityName.trim() || null,
        estimatedRevenue: estimatedRevenue === '' ? null : Number(estimatedRevenue),
        expectedCloseDate: expectedCloseDate ? new Date(expectedCloseDate).toISOString() : null,
        description: description.trim() || null,
      });
      onQualified(result);
      onClose();
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">Qualify Lead</h2>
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

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3">
            In a single database transaction, SmartSales will reuse a matching Account or create a new one,
            create or reuse the Contact for <strong>{lead.fullName}</strong>, open a new{' '}
            <strong>Opportunity</strong>, link all records, and mark this Lead as <strong>Qualified</strong>.
          </p>

          {error && <ErrorState title="Qualification failed" message={error} />}

          <FormField
            label="Link to Existing Account (optional)"
            htmlFor="qualify-existing-acc"
            hint="Leave blank to auto-match by company name or create a new Account."
          >
            <SelectInput
              id="qualify-existing-acc"
              value={existingAccountId}
              onChange={(e) => setExistingAccountId(e.target.value)}
            >
              <option value="">-- Auto-match / Create New Account --</option>
              {accounts.map((acc) => (
                <option key={acc.accountId} value={acc.accountId}>
                  {acc.accountName}
                </option>
              ))}
            </SelectInput>
          </FormField>

          {!existingAccountId && (
            <FormField label="Account Name" htmlFor="qualify-account-name" required>
              <TextInput
                id="qualify-account-name"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
              />
            </FormField>
          )}

          <FormField label="Opportunity Name" htmlFor="qualify-opp-name" required>
            <TextInput
              id="qualify-opp-name"
              required
              value={opportunityName}
              onChange={(e) => setOpportunityName(e.target.value)}
            />
          </FormField>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Estimated Revenue ($)" htmlFor="qualify-rev">
              <TextInput
                id="qualify-rev"
                type="number"
                step="0.01"
                min="0"
                value={estimatedRevenue}
                onChange={(e) => setEstimatedRevenue(e.target.value)}
              />
            </FormField>

            <FormField label="Expected Close Date" htmlFor="qualify-close">
              <TextInput
                id="qualify-close"
                type="date"
                value={expectedCloseDate}
                onChange={(e) => setExpectedCloseDate(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Opportunity Notes" htmlFor="qualify-desc">
            <TextAreaInput
              id="qualify-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional scope or discovery notes..."
            />
          </FormField>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Qualifying...' : 'Qualify Lead'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
