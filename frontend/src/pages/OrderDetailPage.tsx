import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  PackageCheck,
  Printer,
  Receipt,
  Trash2,
  X,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { formatMoney } from '../services/catalogService';
import { orderService } from '../services/orderInvoiceService';
import { useToast } from '../context/ToastContext';
import type { RelatedInvoiceItem } from '../types/accountContact';
import type { SalesOrderDetail, SalesOrderLine } from '../types/orderInvoice';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [order, setOrder] = useState<SalesOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setOrder(await orderService.getById(id));
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    return () => {
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
    };
  }, [pdfPreviewUrl]);

  const runAction = async (fn: () => Promise<SalesOrderDetail>, title: string, desc: string) => {
    setBusy(true);
    try {
      const updated = await fn();
      setOrder(updated);
      toast.success(title, desc);
    } catch (err) {
      toast.error('Action blocked', extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleOpenPdf = async () => {
    if (!order) return;
    setLoadingPdf(true);
    try {
      const blob = await orderService.fetchPdfBlob(order.salesOrderId);
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(URL.createObjectURL(blob));
    } catch (err) {
      toast.error('PDF failed', extractApiError(err));
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!order) return;
    setLoadingPdf(true);
    try {
      const blob = await orderService.fetchPdfBlob(order.salesOrderId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${order.orderNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error('Download failed', extractApiError(err));
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleDelete = async () => {
    if (!order) return;
    setDeleting(true);
    try {
      await orderService.remove(order.salesOrderId);
      toast.success('Order deleted', `${order.orderNumber} removed.`);
      navigate('/orders');
    } catch (err) {
      toast.error('Cannot delete order', extractApiError(err));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState message="Loading sales order..." />;
  if (error || !order) {
    return (
      <div className="space-y-4">
        <Link to="/orders" className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sales Orders
        </Link>
        <ErrorState title="Unable to load order" message={error ?? 'Order not found.'} onRetry={() => void load()} />
      </div>
    );
  }

  const canGenerateInvoice =
    (order.status === 'Confirmed' || order.status === 'Fulfilled') &&
    !order.invoices.some((i) => i.status !== 'Cancelled');

  const lineColumns: DataTableColumn<SalesOrderLine>[] = [
    {
      key: 'productCodeSnapshot',
      header: 'SKU',
      render: (l) => (
        <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700">
          {l.productCodeSnapshot || 'SKU'}
        </span>
      ),
    },
    {
      key: 'productNameSnapshot',
      header: 'Product Snapshot',
      render: (l) => (
        <div>
          <Link to={`/products/${l.productId}`} className="font-semibold text-slate-900 hover:text-blue-600">
            {l.productNameSnapshot}
          </Link>
          <div className="text-xs text-slate-500">Unit: {l.unitSnapshot}</div>
        </div>
      ),
    },
    {
      key: 'quantity',
      header: 'Qty',
      align: 'right',
      render: (l) => <span className="tabular-nums">{l.quantity}</span>,
    },
    {
      key: 'unitPrice',
      header: 'Unit Price',
      align: 'right',
      render: (l) => <span className="tabular-nums">{formatMoney(l.unitPrice, order.currency)}</span>,
    },
    {
      key: 'discount',
      header: 'Discount',
      align: 'right',
      render: (l) => <span className="tabular-nums text-rose-700">-{formatMoney(l.discount, order.currency)}</span>,
    },
    {
      key: 'tax',
      header: 'Tax',
      align: 'right',
      render: (l) => <span className="tabular-nums">+{formatMoney(l.tax, order.currency)}</span>,
    },
    {
      key: 'lineTotal',
      header: 'Line Total',
      align: 'right',
      render: (l) => <span className="font-bold text-slate-900 tabular-nums">{formatMoney(l.lineTotal, order.currency)}</span>,
    },
  ];

  const invoiceColumns: DataTableColumn<RelatedInvoiceItem>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (i) => (
        <Link to={`/invoices/${i.invoiceId}`} className="font-mono font-semibold text-blue-600 hover:underline">
          {i.invoiceNumber}
        </Link>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (i) => <StatusBadge status={i.status} />,
    },
    {
      key: 'invoiceDate',
      header: 'Date',
      render: (i) => formatDate(i.invoiceDate),
    },
    {
      key: 'totalAmount',
      header: 'Total',
      align: 'right',
      render: (i) => <span className="tabular-nums">{formatMoney(i.totalAmount, order.currency)}</span>,
    },
    {
      key: 'balanceDue',
      header: 'Balance Due',
      align: 'right',
      render: (i) => <span className="font-semibold tabular-nums">{formatMoney(i.balanceDue, order.currency)}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <Link to="/orders" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-600 mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Sales Orders
        </Link>

        <PageHeader
          breadcrumb="Sales / Order"
          title={order.orderNumber}
          description={`Customer: ${order.accountName}${order.quoteNumber ? ` · Quote: ${order.quoteNumber}` : ''}`}
          actions={
            <>
              <StatusBadge status={order.status} />
              <Button variant="secondary" size="sm" disabled={loadingPdf} onClick={() => void handleOpenPdf()}>
                <Eye className="h-4 w-4" /> Preview PDF
              </Button>
              <Button variant="secondary" size="sm" disabled={loadingPdf} onClick={() => void handleDownloadPdf()}>
                <Download className="h-4 w-4" /> Order PDF
              </Button>

              {order.status === 'Draft' && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => orderService.confirm(order.salesOrderId),
                      'Order confirmed',
                      `${order.orderNumber} is now Confirmed.`
                    )
                  }
                >
                  <CheckCircle2 className="h-4 w-4" /> Confirm Order
                </Button>
              )}

              {order.status === 'Confirmed' && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => orderService.fulfill(order.salesOrderId),
                      'Order fulfilled',
                      `${order.orderNumber} marked Fulfilled.`
                    )
                  }
                >
                  <PackageCheck className="h-4 w-4" /> Mark Fulfilled
                </Button>
              )}

              {canGenerateInvoice && (
                <Button
                  size="sm"
                  onClick={() => navigate(`/invoices?fromOrderId=${order.salesOrderId}`)}
                >
                  <Receipt className="h-4 w-4" /> Create Invoice
                </Button>
              )}

              {(order.status === 'Draft' || order.status === 'Confirmed') && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => orderService.cancel(order.salesOrderId),
                      'Order cancelled',
                      `${order.orderNumber} cancelled.`
                    )
                  }
                >
                  <Ban className="h-4 w-4" /> Cancel
                </Button>
              )}

              <Button variant="ghost" size="sm" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4 text-rose-600" />
              </Button>
            </>
          }
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <Card className="lg:col-span-2">
          <CardHeader title="Order & Customer Snapshot" subtitle="Historical transaction prices are frozen on order creation." />
          <CardContent className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-500">Account</div>
              <Link to={`/accounts/${order.accountId}`} className="font-semibold text-blue-600 hover:underline">
                {order.accountName}
              </Link>
            </div>
            <div>
              <div className="text-xs text-slate-500">Contact</div>
              {order.contactId ? (
                <Link to={`/contacts/${order.contactId}`} className="font-semibold text-blue-600 hover:underline">
                  {order.contactName}
                </Link>
              ) : (
                <span className="text-slate-500">Not assigned</span>
              )}
            </div>
            <div>
              <div className="text-xs text-slate-500">Source Quote</div>
              {order.quoteId && order.quoteNumber ? (
                <Link to={`/quotes/${order.quoteId}`} className="font-mono font-semibold text-blue-600 hover:underline">
                  {order.quoteNumber}
                </Link>
              ) : (
                <span className="text-slate-500">Direct / Legacy Order</span>
              )}
            </div>
            <div>
              <div className="text-xs text-slate-500">Order Date</div>
              <div className="font-medium text-slate-900">{formatDate(order.orderDate)}</div>
            </div>
            {order.notes && (
              <div className="sm:col-span-2">
                <div className="text-xs text-slate-500">Notes</div>
                <p className="text-slate-700 mt-0.5 whitespace-pre-line">{order.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Order Totals" subtitle={`Currency: ${order.currency}`} />
          <CardContent className="p-5 space-y-2.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatMoney(order.subtotal, order.currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span className="text-rose-700 tabular-nums">-{formatMoney(order.discount, order.currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Tax</span>
              <span className="tabular-nums">+{formatMoney(order.tax, order.currency)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-3 border-t border-slate-200">
              <span className="text-base font-bold text-slate-900">Order Total</span>
              <span className="text-xl font-bold text-blue-700 tabular-nums">
                {formatMoney(order.totalAmount, order.currency)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <DataTable
        columns={lineColumns}
        data={order.lines}
        rowKey={(l) => l.salesOrderDetailId}
        emptyTitle="No line items"
      />

      <Card>
        <CardHeader title={`Linked Invoices (${order.invoices.length})`} />
        <CardContent className="p-0">
          <DataTable
            columns={invoiceColumns}
            data={order.invoices}
            rowKey={(i) => i.invoiceId}
            onRowClick={(i) => navigate(`/invoices/${i.invoiceId}`)}
            emptyTitle="No invoices generated yet"
            emptyDescription="Confirm or fulfill this order, then click Create Invoice."
          />
        </CardContent>
      </Card>

      {pdfPreviewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-4xl h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-600" />
                <span className="text-sm font-bold text-slate-900">{order.orderNumber}.pdf Preview</span>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => window.open(pdfPreviewUrl, '_blank', 'noopener,noreferrer')}>
                  <Printer className="h-3.5 w-3.5" /> Open / Print
                </Button>
                <Button size="sm" onClick={() => void handleDownloadPdf()}>
                  <Download className="h-3.5 w-3.5" /> Download
                </Button>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(pdfPreviewUrl);
                    setPdfPreviewUrl(null);
                  }}
                  className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <iframe title={`${order.orderNumber} PDF`} src={pdfPreviewUrl} className="flex-1 w-full bg-slate-100" />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Sales Order"
        message={`Delete order "${order.orderNumber}"? Confirmed, fulfilled, or invoiced orders cannot be deleted.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
