import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  DollarSign,
  Edit2,
  Package,
  Power,
  Tag,
  Trash2,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { formatMoney, productService } from '../services/catalogService';
import { useToast } from '../context/ToastContext';
import type { ProductDetail, ProductPriceListEntry } from '../types/catalog';
import { ProductFormModal } from '../components/catalog/ProductFormModal';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setProduct(await productService.getById(id));
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleActive = async () => {
    if (!product) return;
    try {
      const updated = await productService.toggleActive(product.productId);
      setProduct(updated);
      toast.success(
        updated.isActive ? 'Product activated' : 'Product deactivated',
        `${updated.productName} is now ${updated.isActive ? 'Active' : 'Inactive'}.`
      );
    } catch (err) {
      toast.error('Action failed', extractApiError(err));
    }
  };

  const handleDelete = async () => {
    if (!product) return;
    setDeleting(true);
    try {
      await productService.remove(product.productId);
      toast.success('Product deleted', `${product.productName} removed.`);
      navigate('/products');
    } catch (err) {
      toast.error('Cannot delete product', extractApiError(err));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState message="Loading product details..." />;
  if (error || !product) {
    return (
      <div className="space-y-4">
        <Link to="/products" className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Products
        </Link>
        <ErrorState title="Unable to load product" message={error ?? 'Product not found.'} onRetry={() => void load()} />
      </div>
    );
  }

  const priceColumns: DataTableColumn<ProductPriceListEntry>[] = [
    {
      key: 'priceListName',
      header: 'Price List',
      render: (entry) => (
        <Link
          to={`/price-lists/${entry.priceListId}`}
          className="font-semibold text-blue-600 hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {entry.priceListName}
        </Link>
      ),
    },
    {
      key: 'currency',
      header: 'Currency',
      render: (entry) => (
        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
          {entry.currency}
        </span>
      ),
    },
    {
      key: 'isPriceListActive',
      header: 'Price List Status',
      render: (entry) => <StatusBadge status={entry.isPriceListActive ? 'Active' : 'Inactive'} />,
    },
    {
      key: 'unitPrice',
      header: 'List Price',
      align: 'right',
      render: (entry) => (
        <span className="font-bold text-slate-900 tabular-nums">
          {formatMoney(entry.unitPrice, entry.currency)}
        </span>
      ),
    },
    {
      key: 'modifiedAt',
      header: 'Updated',
      render: (entry) => <span className="text-xs text-slate-500">{formatDateTime(entry.modifiedAt)}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <Link to="/products" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-600 mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Products
        </Link>

        <PageHeader
          breadcrumb="Catalog / Product"
          title={product.productName}
          description={`SKU: ${product.productCode} · Unit: ${product.unit}`}
          actions={
            <>
              <Button variant="secondary" onClick={() => setEditOpen(true)}>
                <Edit2 className="h-4 w-4" /> Edit
              </Button>
              <Button variant="secondary" onClick={() => void handleToggleActive()}>
                <Power className="h-4 w-4" />
                {product.isActive ? 'Deactivate' : 'Activate'}
              </Button>
              <Button variant="ghost" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4 text-rose-600" />
              </Button>
            </>
          }
        />
      </div>

      {!product.isActive && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          This product is currently <strong>Inactive</strong> and cannot be added to new quotes or new price list entries.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">Default List Price</div>
              <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                {formatMoney(product.defaultPrice, 'USD')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Per {product.unit}</div>
            </div>
            <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700">
              <DollarSign className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">Catalog Status</div>
              <div className="mt-1.5">
                <StatusBadge status={product.isActive ? 'Active' : 'Inactive'} />
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                {product.isActive ? 'Selectable in active price lists & quotes' : 'Hidden from quote selection'}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
              <Package className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">Linked Price Lists</div>
              <div className="text-xl font-bold text-blue-700 mt-1 tabular-nums">
                {product.priceLists.length}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Configured pricing tiers</div>
            </div>
            <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
              <Tag className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <Card className="lg:col-span-1">
          <CardHeader title="Product Specifications" />
          <CardContent className="p-5 space-y-3 text-sm">
            <div>
              <div className="text-xs text-slate-500">Product Code</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">{product.productCode}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Unit of Measurement</div>
              <div className="font-medium text-slate-900 mt-0.5">{product.unit}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Description</div>
              <p className="text-slate-700 mt-0.5 whitespace-pre-line">
                {product.description || 'No description provided.'}
              </p>
            </div>
            <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 space-y-1">
              <div>Created: {formatDateTime(product.createdAt)}</div>
              <div>Modified: {formatDateTime(product.modifiedAt)}</div>
            </div>
          </CardContent>
        </Card>

        <div className="lg:col-span-2">
          <Card>
            <CardHeader
              title={`Price List Assignments (${product.priceLists.length})`}
              subtitle="Pricing configured for this product across active and inactive price lists."
            />
            <CardContent className="p-0">
              <DataTable
                columns={priceColumns}
                data={product.priceLists}
                rowKey={(entry) => entry.priceListItemId}
                onRowClick={(entry) => navigate(`/price-lists/${entry.priceListId}`)}
                emptyTitle="Not in any price list yet"
                emptyDescription="Open any Price List to add this product with a currency-specific unit price."
              />
            </CardContent>
          </Card>
        </div>
      </div>

      <ProductFormModal
        open={editOpen}
        product={product}
        onClose={() => setEditOpen(false)}
        onSaved={(saved) => {
          setProduct(saved);
          toast.success('Product updated', `${saved.productName} saved.`);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Product"
        message={`Are you sure you want to delete "${product.productName}"? Products referenced by price lists or sales documents cannot be deleted.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
