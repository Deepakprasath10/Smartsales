import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { extractApiError } from '../../services/api';
import { accountService } from '../../services/accountContactService';
import type { AccountDetail, AccountSummary } from '../../types/accountContact';
import { Button } from '../ui/Button';
import { FormField, TextAreaInput, TextInput } from '../ui/FormField';
import { ErrorState } from '../ui/States';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s().]{7,25}$/;

export function AccountFormModal({
  open,
  account,
  onClose,
  onSaved,
}: {
  open: boolean;
  account?: AccountSummary | AccountDetail | null;
  onClose: () => void;
  onSaved: (saved: AccountDetail, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(account);

  const [accountName, setAccountName] = useState('');
  const [industry, setIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setSubmitError(null);
    if (account) {
      setAccountName(account.accountName);
      setIndustry(account.industry ?? '');
      setWebsite(account.website ?? '');
      setPhone(account.phone ?? '');
      setEmail(account.email ?? '');
      setAddress(account.address ?? '');
      setIsActive(account.isActive);
    } else {
      setAccountName('');
      setIndustry('');
      setWebsite('');
      setPhone('');
      setEmail('');
      setAddress('');
      setIsActive(true);
    }
  }, [open, account]);

  if (!open) return null;

  const validate = () => {
    const errors: Record<string, string> = {};
    if (!accountName.trim()) errors.accountName = 'Account name is required.';
    if (email.trim() && !EMAIL_REGEX.test(email.trim())) errors.email = 'Invalid email address.';
    if (phone.trim() && !PHONE_REGEX.test(phone.trim())) {
      errors.phone = 'Phone must be 7–25 valid phone characters.';
    }
    if (website.trim()) {
      try {
        new URL(website.trim());
      } catch {
        errors.website = 'Enter a valid URL (e.g. https://company.com).';
      }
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
        accountName: accountName.trim(),
        industry: industry.trim() || null,
        website: website.trim() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        isActive,
      };
      const saved = isEdit && account
        ? await accountService.update(account.accountId, payload)
        : await accountService.create(payload);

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
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-xl max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isEdit ? `Edit Account: ${account?.accountName}` : 'New Account'}
            </h2>
            <p className="text-xs text-slate-500">Customer organization profile and contact details.</p>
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
          {submitError && <ErrorState title="Could not save account" message={submitError} />}

          <FormField label="Account Name" htmlFor="acc-name" required error={fieldErrors.accountName}>
            <TextInput
              id="acc-name"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="Northwind Logistics Ltd."
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Industry" htmlFor="acc-industry">
              <TextInput
                id="acc-industry"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                placeholder="Supply Chain, Manufacturing..."
              />
            </FormField>

            <FormField label="Phone" htmlFor="acc-phone" error={fieldErrors.phone}>
              <TextInput
                id="acc-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1-555-0140"
              />
            </FormField>

            <FormField label="Email" htmlFor="acc-email" error={fieldErrors.email}>
              <TextInput
                id="acc-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contact@company.com"
              />
            </FormField>

            <FormField label="Website" htmlFor="acc-website" error={fieldErrors.website}>
              <TextInput
                id="acc-website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://company.com"
              />
            </FormField>
          </div>

          <FormField label="Address" htmlFor="acc-address">
            <TextAreaInput
              id="acc-address"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, City, State, Postal Code"
            />
          </FormField>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-slate-300"
            />
            Account is Active
          </label>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Account'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
