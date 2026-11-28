import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { extractApiError } from '../../services/api';
import { leadService } from '../../services/leadService';
import {
  LEAD_SOURCE_LABELS,
  type DuplicateLeadMatch,
  type Lead,
  type LeadRating,
  type LeadSource,
  type LeadStatus,
} from '../../types/lead';
import { Button } from '../ui/Button';
import { FormField, SelectInput, TextInput } from '../ui/FormField';
import { ErrorState } from '../ui/States';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s().]{7,25}$/;

export function LeadFormModal({
  open,
  lead,
  onClose,
  onSaved,
}: {
  open: boolean;
  lead?: Lead | null;
  onClose: () => void;
  onSaved: (saved: Lead, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(lead);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [leadSource, setLeadSource] = useState<LeadSource>('Website');
  const [estimatedBudget, setEstimatedBudget] = useState('0');
  const [rating, setRating] = useState<LeadRating>('Warm');
  const [status, setStatus] = useState<LeadStatus>('New');
  const [allowDuplicate, setAllowDuplicate] = useState(false);

  const [duplicates, setDuplicates] = useState<DuplicateLeadMatch[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setSubmitError(null);
    setDuplicates([]);
    setAllowDuplicate(false);

    if (lead) {
      setFirstName(lead.firstName);
      setLastName(lead.lastName);
      setCompanyName(lead.companyName ?? '');
      setEmail(lead.email ?? '');
      setPhone(lead.phone ?? '');
      setWebsite(lead.website ?? '');
      setIndustry(lead.industry ?? '');
      setLeadSource(lead.leadSource);
      setEstimatedBudget(String(lead.estimatedBudget));
      setRating(lead.rating);
      setStatus(lead.status);
    } else {
      setFirstName('');
      setLastName('');
      setCompanyName('');
      setEmail('');
      setPhone('');
      setWebsite('');
      setIndustry('');
      setLeadSource('Website');
      setEstimatedBudget('0');
      setRating('Warm');
      setStatus('New');
    }
  }, [open, lead]);

  // Debounced duplicate lead detection
  useEffect(() => {
    if (!open) return;
    const hasCriteria =
      email.trim().length > 3 ||
      phone.replace(/\D/g, '').length >= 7 ||
      (firstName.trim() && lastName.trim() && companyName.trim());

    if (!hasCriteria) {
      setDuplicates([]);
      return;
    }

    const timer = window.setTimeout(() => {
      leadService
        .checkDuplicates({
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          firstName: firstName.trim() || undefined,
          lastName: lastName.trim() || undefined,
          companyName: companyName.trim() || undefined,
          excludeLeadId: lead?.leadId,
        })
        .then(setDuplicates)
        .catch(() => {});
    }, 350);

    return () => window.clearTimeout(timer);
  }, [open, email, phone, firstName, lastName, companyName, lead?.leadId]);

  if (!open) return null;

  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    if (!firstName.trim()) errors.firstName = 'First name is required.';
    if (!lastName.trim()) errors.lastName = 'Last name is required.';
    if (email.trim() && !EMAIL_REGEX.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (phone.trim() && !PHONE_REGEX.test(phone.trim())) {
      errors.phone = 'Phone must be 7–25 characters (digits, +, -, spaces, parentheses).';
    }
    if (website.trim()) {
      try {
        new URL(website.trim());
      } catch {
        errors.website = 'Enter a valid URL (e.g. https://company.com).';
      }
    }
    const budget = Number(estimatedBudget);
    if (Number.isNaN(budget) || budget < 0) {
      errors.estimatedBudget = 'Estimated budget cannot be negative.';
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
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        companyName: companyName.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        website: website.trim() || null,
        industry: industry.trim() || null,
        leadSource,
        estimatedBudget: Number(estimatedBudget) || 0,
        rating,
        status: isEdit ? status : undefined,
        allowDuplicate,
      };

      const saved = isEdit && lead
        ? await leadService.update(lead.leadId, payload)
        : await leadService.create(payload);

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
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isEdit ? `Edit Lead: ${lead?.fullName}` : 'New Lead'}
            </h2>
            <p className="text-xs text-slate-500">
              {isEdit ? 'Update prospect details and qualification readiness.' : 'Capture a new sales prospect.'}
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
          {submitError && <ErrorState title="Could not save lead" message={submitError} />}

          {duplicates.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 space-y-2">
              <div className="flex items-start gap-2.5 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Potential duplicate lead(s) detected:</div>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5">
                    {duplicates.map((d) => (
                      <li key={d.leadId}>
                        <span className="font-medium">{d.fullName}</span>
                        {d.companyName ? ` (${d.companyName})` : ''} &mdash; {d.matchReason} [{d.status}]
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-amber-900 cursor-pointer pl-6">
                <input
                  type="checkbox"
                  checked={allowDuplicate}
                  onChange={(e) => setAllowDuplicate(e.target.checked)}
                  className="rounded border-amber-400"
                />
                Allow saving anyway (ignore duplicate warning)
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="First Name" htmlFor="lead-first" required error={fieldErrors.firstName}>
              <TextInput
                id="lead-first"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Priya"
              />
            </FormField>

            <FormField label="Last Name" htmlFor="lead-last" required error={fieldErrors.lastName}>
              <TextInput
                id="lead-last"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Nair"
              />
            </FormField>

            <FormField label="Company Name" htmlFor="lead-company">
              <TextInput
                id="lead-company"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Apex Retail Group"
              />
            </FormField>

            <FormField label="Industry" htmlFor="lead-industry">
              <TextInput
                id="lead-industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="Retail, Technology..."
              />
            </FormField>

            <FormField label="Email" htmlFor="lead-email" error={fieldErrors.email}>
              <TextInput
                id="lead-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@company.com"
              />
            </FormField>

            <FormField label="Phone" htmlFor="lead-phone" error={fieldErrors.phone}>
              <TextInput
                id="lead-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1-555-0192"
              />
            </FormField>

            <FormField label="Website" htmlFor="lead-website" error={fieldErrors.website}>
              <TextInput
                id="lead-website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://company.com"
              />
            </FormField>

            <FormField label="Estimated Budget ($)" htmlFor="lead-budget" error={fieldErrors.estimatedBudget}>
              <TextInput
                id="lead-budget"
                type="number"
                step="0.01"
                min="0"
                value={estimatedBudget}
                onChange={(e) => setEstimatedBudget(e.target.value)}
              />
            </FormField>

            <FormField label="Lead Source" htmlFor="lead-source" required>
              <SelectInput
                id="lead-source"
                value={leadSource}
                onChange={(e) => setLeadSource(e.target.value as LeadSource)}
              >
                {(Object.keys(LEAD_SOURCE_LABELS) as LeadSource[]).map((src) => (
                  <option key={src} value={src}>
                    {LEAD_SOURCE_LABELS[src]}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Rating" htmlFor="lead-rating" required>
              <SelectInput
                id="lead-rating"
                value={rating}
                onChange={(e) => setRating(e.target.value as LeadRating)}
              >
                <option value="Hot">Hot</option>
                <option value="Warm">Warm</option>
                <option value="Cold">Cold</option>
              </SelectInput>
            </FormField>

            {isEdit && lead?.status !== 'Disqualified' && (
              <FormField label="Lead Status" htmlFor="lead-status">
                <SelectInput
                  id="lead-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as LeadStatus)}
                >
                  <option value="New">New</option>
                  <option value="Contacted">Contacted</option>
                </SelectInput>
              </FormField>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Lead'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
