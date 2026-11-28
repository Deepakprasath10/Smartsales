import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { extractApiError } from '../../services/api';
import { accountService, contactService } from '../../services/accountContactService';
import type { AccountOption } from '../../types/lead';
import type { Contact, ContactDetail } from '../../types/accountContact';
import { Button } from '../ui/Button';
import { FormField, SelectInput, TextInput } from '../ui/FormField';
import { ErrorState } from '../ui/States';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s().]{7,25}$/;

export function ContactFormModal({
  open,
  contact,
  defaultAccountId,
  onClose,
  onSaved,
}: {
  open: boolean;
  contact?: Contact | ContactDetail | null;
  defaultAccountId?: string;
  onClose: () => void;
  onSaved: (saved: ContactDetail, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(contact);

  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [accountId, setAccountId] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setSubmitError(null);

    accountService.options(true).then(setAccounts).catch(() => {});

    if (contact) {
      setFirstName(contact.firstName);
      setLastName(contact.lastName);
      setAccountId(contact.accountId);
      setJobTitle(contact.jobTitle ?? '');
      setEmail(contact.email ?? '');
      setPhone(contact.phone ?? '');
      setIsActive(contact.isActive);
    } else {
      setFirstName('');
      setLastName('');
      setAccountId(defaultAccountId ?? '');
      setJobTitle('');
      setEmail('');
      setPhone('');
      setIsActive(true);
    }
  }, [open, contact, defaultAccountId]);

  if (!open) return null;

  const validate = () => {
    const errors: Record<string, string> = {};
    if (!firstName.trim()) errors.firstName = 'First name is required.';
    if (!lastName.trim()) errors.lastName = 'Last name is required.';
    if (!accountId) errors.accountId = 'Please associate this contact with an Account.';
    if (email.trim() && !EMAIL_REGEX.test(email.trim())) errors.email = 'Invalid email address.';
    if (phone.trim() && !PHONE_REGEX.test(phone.trim())) {
      errors.phone = 'Phone must be 7–25 valid phone characters.';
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
        accountId,
        jobTitle: jobTitle.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        isActive,
      };
      const saved = isEdit && contact
        ? await contactService.update(contact.contactId, payload)
        : await contactService.create(payload);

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
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {isEdit ? `Edit Contact: ${contact?.fullName}` : 'New Contact'}
            </h2>
            <p className="text-xs text-slate-500">Associate stakeholder contact with an Account.</p>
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
          {submitError && <ErrorState title="Could not save contact" message={submitError} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="First Name" htmlFor="con-first" required error={fieldErrors.firstName}>
              <TextInput
                id="con-first"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Elena"
              />
            </FormField>

            <FormField label="Last Name" htmlFor="con-last" required error={fieldErrors.lastName}>
              <TextInput
                id="con-last"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Rostova"
              />
            </FormField>
          </div>

          <FormField label="Account" htmlFor="con-account" required error={fieldErrors.accountId}>
            <SelectInput
              id="con-account"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              disabled={Boolean(defaultAccountId && !isEdit)}
            >
              <option value="">-- Select Account --</option>
              {accounts.map((a) => (
                <option key={a.accountId} value={a.accountId}>
                  {a.accountName}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField label="Job Title" htmlFor="con-title">
            <TextInput
              id="con-title"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="VP of Commercial Operations"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Email" htmlFor="con-email" error={fieldErrors.email}>
              <TextInput
                id="con-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="elena@company.com"
              />
            </FormField>

            <FormField label="Phone" htmlFor="con-phone" error={fieldErrors.phone}>
              <TextInput
                id="con-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1-555-0141"
              />
            </FormField>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-slate-300"
            />
            Contact is Active
          </label>

          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Contact'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
