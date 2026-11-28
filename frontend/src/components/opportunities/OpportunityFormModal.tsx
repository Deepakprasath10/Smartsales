import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { extractApiError } from '../../services/api';
import { accountService, contactService } from '../../services/accountContactService';
import { opportunityService } from '../../services/opportunityService';
import type { Contact } from '../../types/accountContact';
import type { AccountOption } from '../../types/lead';
import {
  OPPORTUNITY_STAGES,
  type OpportunityDetail,
  type OpportunityStage,
  type OpportunitySummary,
} from '../../types/opportunity';
import { Button } from '../ui/Button';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../ui/FormField';
import { ErrorState } from '../ui/States';

const DEFAULT_STAGE_PROBABILITY: Record<OpportunityStage, number> = {
  Qualify: 25,
  Develop: 50,
  Propose: 75,
  Close: 90,
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}

function toDateInputValue(iso: string | null | undefined) {
  if (!iso) return '';
  return iso.slice(0, 10);
}

export function OpportunityFormModal({
  open,
  opportunity,
  defaultAccountId,
  onClose,
  onSaved,
}: {
  open: boolean;
  opportunity?: OpportunitySummary | OpportunityDetail | null;
  defaultAccountId?: string;
  onClose: () => void;
  onSaved: (saved: OpportunityDetail, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(opportunity);

  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loadingContacts, setLoadingContacts] = useState(false);

  const [name, setName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [primaryContactId, setPrimaryContactId] = useState('');
  const [estimatedRevenue, setEstimatedRevenue] = useState('0');
  const [probability, setProbability] = useState('25');
  const [probabilityTouched, setProbabilityTouched] = useState(false);
  const [expectedCloseDate, setExpectedCloseDate] = useState('');
  const [salesStage, setSalesStage] = useState<OpportunityStage>('Qualify');
  const [description, setDescription] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setSubmitError(null);

    accountService.options(false).then(setAccounts).catch(() => {});

    if (opportunity) {
      setName(opportunity.name);
      setAccountId(opportunity.accountId);
      setPrimaryContactId(opportunity.primaryContactId ?? '');
      setEstimatedRevenue(String(opportunity.estimatedRevenue));
      setProbability(String(opportunity.probability));
      setProbabilityTouched(true);
      setExpectedCloseDate(toDateInputValue(opportunity.expectedCloseDate));
      setSalesStage(opportunity.salesStage);
      setDescription(opportunity.description ?? '');
    } else {
      setName('');
      setAccountId(defaultAccountId ?? '');
      setPrimaryContactId('');
      setEstimatedRevenue('0');
      setProbability('25');
      setProbabilityTouched(false);
      setExpectedCloseDate('');
      setSalesStage('Qualify');
      setDescription('');
    }
  }, [open, opportunity, defaultAccountId]);

  useEffect(() => {
    if (!open || !accountId) {
      setContacts([]);
      return;
    }

    let cancelled = false;
    setLoadingContacts(true);
    contactService
      .list({ accountId, isActive: 'true', pageSize: 100, sortBy: 'name', sortDirection: 'asc' })
      .then((res) => {
        if (!cancelled) {
          setContacts(res.items);
        }
      })
      .catch(() => {
        if (!cancelled) setContacts([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingContacts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, accountId]);

  if (!open) return null;

  const parsedRevenue = Number(estimatedRevenue);
  const parsedProbability = Number(probability);
  const previewWeighted =
    Number.isFinite(parsedRevenue) && Number.isFinite(parsedProbability)
      ? Math.max(0, parsedRevenue) * Math.min(100, Math.max(0, parsedProbability)) / 100
      : 0;

  const handleStageChange = (nextStage: OpportunityStage) => {
    setSalesStage(nextStage);
    if (!probabilityTouched) {
      setProbability(String(DEFAULT_STAGE_PROBABILITY[nextStage]));
    }
  };

  const handleAccountChange = (nextAccountId: string) => {
    setAccountId(nextAccountId);
    setPrimaryContactId('');
  };

  const validate = () => {
    const errors: Record<string, string> = {};
    if (!name.trim()) errors.name = 'Opportunity name is required.';
    if (!accountId) errors.accountId = 'Please select an Account.';
    if (!Number.isFinite(parsedRevenue) || parsedRevenue < 0) {
      errors.estimatedRevenue = 'Estimated revenue must be zero or greater.';
    }
    if (!Number.isInteger(parsedProbability) || parsedProbability < 0 || parsedProbability > 100) {
      errors.probability = 'Probability must be an integer between 0 and 100.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        accountId,
        primaryContactId: primaryContactId || null,
        estimatedRevenue: parsedRevenue,
        probability: parsedProbability,
        expectedCloseDate: expectedCloseDate ? new Date(`${expectedCloseDate}T00:00:00Z`).toISOString() : null,
        salesStage,
        description: description.trim() || null,
      };

      const saved = opportunity
        ? await opportunityService.update(opportunity.opportunityId, payload)
        : await opportunityService.create(payload);

      onSaved(saved, isEdit);
      onClose();
    } catch (err) {
      setSubmitError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {isEdit ? 'Edit Opportunity' : 'New Opportunity'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Associate an account, primary contact, expected revenue, and sales stage.
            </p>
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
          {submitError && <ErrorState title="Could not save opportunity" message={submitError} />}

          <FormField label="Opportunity Name" htmlFor="opp-name" required error={fieldErrors.name}>
            <TextInput
              id="opp-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Northwind Q4 Enterprise Expansion"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Account" htmlFor="opp-account" required error={fieldErrors.accountId}>
              <SelectInput
                id="opp-account"
                required
                value={accountId}
                onChange={(e) => handleAccountChange(e.target.value)}
              >
                <option value="">Select an account...</option>
                {accounts.map((acc) => (
                  <option key={acc.accountId} value={acc.accountId}>
                    {acc.accountName}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Primary Contact" htmlFor="opp-contact">
              <SelectInput
                id="opp-contact"
                value={primaryContactId}
                disabled={!accountId || loadingContacts}
                onChange={(e) => setPrimaryContactId(e.target.value)}
              >
                <option value="">
                  {!accountId
                    ? 'Select an account first'
                    : loadingContacts
                    ? 'Loading contacts...'
                    : 'No primary contact'}
                </option>
                {contacts.map((c) => (
                  <option key={c.contactId} value={c.contactId}>
                    {c.fullName}{c.jobTitle ? ` (${c.jobTitle})` : ''}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              label="Estimated Revenue ($)"
              htmlFor="opp-revenue"
              required
              error={fieldErrors.estimatedRevenue}
            >
              <TextInput
                id="opp-revenue"
                type="number"
                min="0"
                step="0.01"
                required
                value={estimatedRevenue}
                onChange={(e) => setEstimatedRevenue(e.target.value)}
              />
            </FormField>

            <FormField label="Probability (%)" htmlFor="opp-probability" required error={fieldErrors.probability}>
              <TextInput
                id="opp-probability"
                type="number"
                min="0"
                max="100"
                step="1"
                required
                value={probability}
                onChange={(e) => {
                  setProbabilityTouched(true);
                  setProbability(e.target.value);
                }}
              />
            </FormField>

            <FormField label="Sales Stage" htmlFor="opp-stage" required>
              <SelectInput
                id="opp-stage"
                value={salesStage}
                onChange={(e) => handleStageChange(e.target.value as OpportunityStage)}
              >
                {OPPORTUNITY_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <FormField label="Expected Closing Date" htmlFor="opp-close-date">
              <TextInput
                id="opp-close-date"
                type="date"
                value={expectedCloseDate}
                onChange={(e) => setExpectedCloseDate(e.target.value)}
              />
            </FormField>

            <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Weighted Revenue Preview
              </div>
              <div className="text-lg font-bold text-slate-900 mt-0.5 tabular-nums">
                {formatCurrency(previewWeighted)}
              </div>
            </div>
          </div>

          <FormField label="Description" htmlFor="opp-description">
            <TextAreaInput
              id="opp-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Key deliverables, buying committee notes, timeline, or competitive context..."
            />
          </FormField>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Opportunity'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
