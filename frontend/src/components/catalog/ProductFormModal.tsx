import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { extractApiError } from '../../services/api';
import { productService } from '../../services/catalogService';
import type { ProductDetail, ProductSummary } from '../../types/catalog';
import { Button } from '../ui/Button';
import { FormField, TextAreaInput, TextInput } from '../ui/FormField';
import { ErrorState } from '../ui/States';

export function ProductFormModal({
  open,
  product,
  onClose,
  onSaved,
}: {
  open: boolean;
  product?: ProductSummary | ProductDetail | null;
  onClose: () => void;
  onSaved: (saved: ProductDetail, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(product);

  const [productCode, setProductCode] = useState('');
  const [productName, setProductName] = useState('');
  const [unit, setUnit] = useState('Unit');
  const [defaultPrice, setDefaultPrice] = useState('0');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setSubmitError(null);

    if (product) {
      setProductCode(product.productCode);
      setProductName(product.productName);
      setUnit(product.unit);
      setDefaultPrice(String(product.defaultPrice));
      setDescription(product.description ?? '');
      setIsActive(product.isActive);
    } else {
      setProductCode('');
      setProductName('');
      setUnit('Unit');
      setDefaultPrice('0');
      setDescription('');
      setIsActive(true);
    }
  }, [open, product]);

  if (!open) return null;

  const validate = () => {
    const errors: Record<string, string> = {};
    if (!productCode.trim()) errors.productCode = 'Product code is required.';
    if (!productName.trim()) errors.productName = 'Product name is required.';
    if (!unit.trim()) errors.unit = 'Unit of measurement is required.';
    const price = Number(defaultPrice);
    if (!Number.isFinite(price) || price < 0) {
      errors.defaultPrice = 'Default price must be zero or greater.';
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
        productCode: productCode.trim().toUpperCase(),
        productName: productName.trim(),
        unit: unit.trim(),
        defaultPrice: Number(defaultPrice),
        description: description.trim() || null,
        isActive,
      };
      const saved = product
        ? await productService.update(product.productId, payload)
        : await productService.create(payload);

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
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {isEdit ? 'Edit Product' : 'New Product'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Define SKU code, unit of measurement, default list price, and active status.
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
          {submitError && <ErrorState title="Could not save product" message={submitError} />}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Product Code" htmlFor="prod-code" required error={fieldErrors.productCode}>
              <TextInput
                id="prod-code"
                required
                value={productCode}
                onChange={(e) => setProductCode(e.target.value)}
                placeholder="e.g., CRM-PRO-1Y"
              />
            </FormField>

            <div className="sm:col-span-2">
              <FormField label="Product Name" htmlFor="prod-name" required error={fieldErrors.productName}>
                <TextInput
                  id="prod-name"
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="e.g., SmartSales Pro Annual Seat"
                />
              </FormField>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField
              label="Unit of Measurement"
              htmlFor="prod-unit"
              required
              error={fieldErrors.unit}
              hint="e.g., Unit, Seat/Year, Hour, Package"
            >
              <TextInput
                id="prod-unit"
                required
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Seat/Year"
              />
            </FormField>

            <FormField
              label="Default Price ($)"
              htmlFor="prod-price"
              required
              error={fieldErrors.defaultPrice}
            >
              <TextInput
                id="prod-price"
                type="number"
                min="0"
                step="0.01"
                required
                value={defaultPrice}
                onChange={(e) => setDefaultPrice(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Description" htmlFor="prod-desc">
            <TextAreaInput
              id="prod-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Included capabilities, service terms, or SKU details..."
            />
          </FormField>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Active (eligible for price lists and new quotes)</span>
          </label>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Product'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
