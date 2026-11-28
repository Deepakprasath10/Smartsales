import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Edit2,
  Plus,
  Power,
  Trash2,
  X,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { formatMoney, priceListService, productService } from '../services/catalogService';
import { useToast } from '../context/ToastContext';
import type { PriceListDetail, PriceListItem, ProductOption } from '../types/catalog';
import { PriceListFormModal } from '../components/catalog/PriceListFormModal';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { FormField, SelectInput, TextInput } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

export function PriceListDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [priceList, setPriceList] = useState<PriceListDetail | null>(null);
  const [activeProducts, setActiveProducts] = useState<ProductOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedProductId, setSelectedProductId] = useState('');
  const [newUnitPrice, setNewUnitPrice] = useState('0');
  const [addingItem, setAddingItem] = useState(false);

  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState('');
  const [savingItemPrice, setSavingItemPrice] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteListOpen, setDeleteListOpen] = useState(false);
  const [deletingList, setDeletingList] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [detailRes, optionsRes] = await Promise.all([
        priceListService.getById(id),
        productService.options(),
      ]);
      setPriceList(detailRes);
      setActiveProducts(optionsRes);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const existingProductIds = new Set((priceList?.items ?? []).map((i) => i.productId));
  const availableProducts = activeProducts.filter((p) => !existingProductIds.has(p.productId));

  useEffect(() => {
    if (availableProducts.length > 0 && !availableProducts.some((p) => p.productId === selectedProductId)) {
      const first = availableProducts[0];
      setSelectedProductId(first.productId);
      setNewUnitPrice(String(first.defaultPrice));
    } else if (availableProducts.length === 0) {
      setSelectedProductId('');
      setNewUnitPrice('0');
    }
  }, [availableProducts, selectedProductId]);

  const handleProductSelectionChange = (nextProductId: string) => {
    setSelectedProductId(nextProductId);
    const chosen = availableProducts.find((p) => p.productId === nextProductId);
    if (chosen) setNewUnitPrice(String(chosen.defaultPrice));
  };

  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!priceList || !selectedProductId) return;
    const price = Number(newUnitPrice);
    if (!Number.isFinite(price) || price < 0) {
      toast.error('Invalid price', 'Unit price must be zero or greater.');
      return;
    }

    setAddingItem(true);
    try {
      const added = await priceListService.addItem(priceList.priceListId, {
        productId: selectedProductId,
        unitPrice: price,
      });
      setPriceList((prev) =>
        prev ? { ...prev, items: [...prev.items, added].sort((a, b) => a.productName.localeCompare(b.productName)) } : prev
      );
      toast.success('Product added', `${added.productName} priced at ${formatMoney(added.unitPrice, priceList.currency)}.`);
    } catch (err) {
      toast.error('Cannot add product', extractApiError(err));
    } finally {
      setAddingItem(false);
    }
  };

  const handleSaveInlinePrice = async (item: PriceListItem) => {
    if (!priceList) return;
    const price = Number(editingPriceValue);
    if (!Number.isFinite(price) || price < 0) {
      toast.error('Invalid price', 'Unit price must be zero or greater.');
      return;
    }

    setSavingItemPrice(true);
    try {
      const updated = await priceListService.updateItemPrice(
        priceList.priceListId,
        item.priceListItemId,
        price
      );
      setPriceList((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((i) =>
                i.priceListItemId === item.priceListItemId ? updated : i
              ),
            }
          : prev
      );
      setEditingItemId(null);
      toast.success('Price updated', `${updated.productName} updated to ${formatMoney(updated.unitPrice, priceList.currency)}.`);
    } catch (err) {
      toast.error('Cannot update price', extractApiError(err));
    } finally {
      setSavingItemPrice(false);
    }
  };

  const handleRemoveItem = async (item: PriceListItem) => {
    if (!priceList) return;
    try {
      await priceListService.removeItem(priceList.priceListId, item.priceListItemId);
      setPriceList((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.filter((i) => i.priceListItemId !== item.priceListItemId),
            }
          : prev
      );
      toast.info('Product removed', `${item.productName} removed from ${priceList.name}.`);
    } catch (err) {
      toast.error('Cannot remove item', extractApiError(err));
    }
  };

  const handleToggleActive = async () => {
    if (!priceList) return;
    try {
      const updated = await priceListService.toggleActive(priceList.priceListId);
      setPriceList(updated);
      toast.success(
        updated.isActive ? 'Price list activated' : 'Price list deactivated',
        `${updated.name} is now ${updated.isActive ? 'Active' : 'Inactive'}.`
      );
    } catch (err) {
      toast.error('Action failed', extractApiError(err));
    }
  };

  const handleDeletePriceList = async () => {
    if (!priceList) return;
    setDeletingList(true);
    try {
      await priceListService.remove(priceList.priceListId);
      toast.success('Price list deleted', `${priceList.name} removed.`);
      navigate('/price-lists');
    } catch (err) {
      toast.error('Cannot delete price list', extractApiError(err));
      setDeleteListOpen(false);
    } finally {
      setDeletingList(false);
    }
  };

  if (loading) return <LoadingState message="Loading price list..." />;
  if (error || !priceList) {
    return (
      <div className="space-y-4">
        <Link to="/price-lists" className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Price Lists
        </Link>
        <ErrorState title="Unable to load price list" message={error ?? 'Price list not found.'} onRetry={() => void load()} />
      </div>
    );
  }

  const itemColumns: DataTableColumn<PriceListItem>[] = [
    {
      key: 'productCode',
      header: 'SKU',
      render: (item) => (
        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
          {item.productCode}
        </span>
      ),
    },
    {
      key: 'productName',
      header: 'Product',
      render: (item) => (
        <div>
          <Link
            to={`/products/${item.productId}`}
            className="font-semibold text-slate-900 hover:text-blue-600"
          >
            {item.productName}
          </Link>
          <div className="text-xs text-slate-500 mt-0.5">Unit: {item.unit}</div>
        </div>
      ),
    },
    {
      key: 'isProductActive',
      header: 'Product Status',
      render: (item) => (
        <div className="space-y-0.5">
          <StatusBadge status={item.isProductActive ? 'Active' : 'Inactive'} />
          {!item.isProductActive && (
            <div className="text-[11px] text-amber-700">Excluded from new quotes</div>
          )}
        </div>
      ),
    },
    {
      key: 'defaultPrice',
      header: 'Default Price',
      align: 'right',
      render: (item) => (
        <span className="text-xs text-slate-500 tabular-nums">
          {formatMoney(item.defaultPrice, 'USD')}
        </span>
      ),
    },
    {
      key: 'unitPrice',
      header: `List Price (${priceList.currency})`,
      align: 'right',
      render: (item) =>
        editingItemId === item.priceListItemId ? (
          <div className="inline-flex items-center gap-1.5 justify-end">
            <input
              type="number"
              min="0"
              step="0.01"
              value={editingPriceValue}
              onChange={(e) => setEditingPriceValue(e.target.value)}
              className="w-28 border border-blue-400 rounded px-2 py-1 text-xs text-right tabular-nums"
              aria-label="Edit unit price"
            />
            <button
              type="button"
              disabled={savingItemPrice}
              onClick={() => void handleSaveInlinePrice(item)}
              className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
              title="Save price"
            >
              <Check className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setEditingItemId(null)}
              className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
              title="Cancel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <span className="font-bold text-slate-900 tabular-nums">
            {formatMoney(item.unitPrice, priceList.currency)}
          </span>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (item) => (
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setEditingItemId(item.priceListItemId);
              setEditingPriceValue(String(item.unitPrice));
            }}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
            title="Edit unit price"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void handleRemoveItem(item)}
            className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
            title="Remove from price list"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <Link to="/price-lists" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-600 mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Price Lists
        </Link>

        <PageHeader
          breadcrumb="Catalog / Price List"
          title={priceList.name}
          description={`Currency: ${priceList.currency} · ${priceList.items.length} product price entry(s)`}
          actions={
            <>
              <StatusBadge status={priceList.isActive ? 'Active' : 'Inactive'} />
              <Button variant="secondary" onClick={() => setEditModalOpen(true)}>
                <Edit2 className="h-4 w-4" /> Edit
              </Button>
              <Button variant="secondary" onClick={() => void handleToggleActive()}>
                <Power className="h-4 w-4" />
                {priceList.isActive ? 'Deactivate' : 'Activate'}
              </Button>
              <Button variant="ghost" onClick={() => setDeleteListOpen(true)}>
                <Trash2 className="h-4 w-4 text-rose-600" />
              </Button>
            </>
          }
        />
      </div>

      {!priceList.isActive && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          This price list is <strong>Inactive</strong>. Only active price lists and active products can be selected for new quotes.
        </div>
      )}

      <Card>
        <CardHeader
          title="Add Product to Price List"
          subtitle="Select an active product not already in this price list and assign its custom unit price."
        />
        <CardContent className="p-5">
          {availableProducts.length === 0 ? (
            <p className="text-xs text-slate-500">
              All active products are already included in this price list (or no active products exist yet).
            </p>
          ) : (
            <form onSubmit={handleAddItem} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div className="md:col-span-2">
                <FormField label="Active Product" htmlFor="add-pl-product" required>
                  <SelectInput
                    id="add-pl-product"
                    value={selectedProductId}
                    onChange={(e) => handleProductSelectionChange(e.target.value)}
                  >
                    {availableProducts.map((p) => (
                      <option key={p.productId} value={p.productId}>
                        [{p.productCode}] {p.productName} ({p.unit} · Default {formatMoney(p.defaultPrice, 'USD')})
                      </option>
                    ))}
                  </SelectInput>
                </FormField>
              </div>

              <FormField label={`Unit Price (${priceList.currency})`} htmlFor="add-pl-price" required>
                <TextInput
                  id="add-pl-price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={newUnitPrice}
                  onChange={(e) => setNewUnitPrice(e.target.value)}
                />
              </FormField>

              <div>
                <Button type="submit" disabled={addingItem} className="w-full">
                  <Plus className="h-4 w-4" />
                  {addingItem ? 'Adding...' : 'Add to Price List'}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <DataTable
        columns={itemColumns}
        data={priceList.items}
        rowKey={(row) => row.priceListItemId}
        emptyTitle="No products in this price list"
        emptyDescription="Use the form above to add active products and set currency-specific pricing."
      />

      <PriceListFormModal
        open={editModalOpen}
        priceList={priceList}
        onClose={() => setEditModalOpen(false)}
        onSaved={(saved) => {
          setPriceList(saved);
          toast.success('Price list updated', `${saved.name} saved.`);
        }}
      />

      <ConfirmDialog
        open={deleteListOpen}
        title="Delete Price List"
        message={`Are you sure you want to delete "${priceList.name}"? Price lists referenced by existing quotes cannot be deleted.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deletingList}
        onConfirm={() => void handleDeletePriceList()}
        onCancel={() => setDeleteListOpen(false)}
      />
    </div>
  );
}
