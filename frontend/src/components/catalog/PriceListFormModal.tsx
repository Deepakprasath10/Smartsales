import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { extractApiError } from '../../services/api';
import { priceListService } from '../../services/catalogService';
import type { CurrencyOption, PriceListDetail, PriceListSummary } from '../../types/catalog';
import { Button } from '../ui/Button';
import { FormField, SelectInput, TextInput } from '../ui/FormField';
import { ErrorState } from '../ui/States';

const FALLBACK_CURRENCIES: CurrencyOption[] = [
  { code: 'USD', label: 'USD — US Dollar' },
  { code: 'EUR', label: 'EUR — Euro' },
  { code: 'GBP', label: 'GBP — British Pound' },
  { code: 'INR', label: 'INR — Indian Rupee' },
];

export function PriceListFormModal({
  open,
  priceList,
  onClose,
  onSaved,
}: {
  open: boolean;
  priceList?: PriceListSummary | PriceListDetail | null;
  onClose: () => void;
  onSaved: (saved: PriceListDetail, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(priceList);

  const [currencies, setCurrencies] = useState<CurrencyOption[]>(FALLBACK_CURRENCIES);
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [isActive, setIsActive] = useState(true);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setSubmitError(null);

    priceListService
      .currencies()
      .then((list) => {
        if (list.length > 0) setCurrencies(list);
      })
      .catch(() => {});

    if (priceList) {
      setName(priceList.name);
      setCurrency(priceList.currency);
      setIsActive(priceList.isActive);
    } else {
      setName('');
      setCurrency('USD');
      setIsActive(true);
    }
  }, [open, priceList]);

  if (!open) return null;

  const validate = () => {
    const errors: Record<string, string> = {};
    if (!name.trim()) errors.name = 'Price list name is required.';
    if (!/^[A-Za-z]{3}$/.test(currency.trim())) {
      errors.currency = 'Select a valid 3-letter ISO currency.';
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
        currency: currency.trim().toUpperCase(),
        isActive,
      };
      const saved = priceList
        ? await priceListService.update(priceList.priceListId, payload)
        : await priceListService.create(payload);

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
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {isEdit ? 'Edit Price List' : 'New Price List'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Define a named pricing catalog and base currency.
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {submitError && <ErrorState title="Could not save price list" message={submitError} />}

          <FormField label="Price List Name" htmlFor="pl-name" required error={fieldErrors.name}>
            <TextInput
              id="pl-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Enterprise EUR 2026"
            />
          </FormField>

          <FormField label="Currency" htmlFor="pl-currency" required error={fieldErrors.currency}>
            <SelectInput
              id="pl-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {currencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Active (applicable for new quotes)</span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Price List'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
