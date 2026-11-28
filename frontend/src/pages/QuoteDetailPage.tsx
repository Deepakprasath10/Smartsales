import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  Download,
  Edit2,
  Eye,
  FileText,
  Printer,
  Send,
  ShoppingCart,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { formatMoney } from '../services/catalogService';
import { quoteService } from '../services/quoteService';
import { useToast } from '../context/ToastContext';
import type { QuoteDetail, QuoteDetailLine } from '../types/quote';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { FormField, TextAreaInput } from '../components/ui/FormField';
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

export function QuoteDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [quote, setQuote] = useState<QuoteDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const [reasonModalMode, setReasonModalMode] = useState<'reject' | 'cancel' | null>(null);
  const [reasonText, setReasonText] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setQuote(await quoteService.getById(id));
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

  const runStatusAction = async (
    fn: () => Promise<QuoteDetail>,
    successTitle: string,
    successDesc: string
  ) => {
    setActionBusy(true);
    try {
      const updated = await fn();
      setQuote(updated);
      toast.success(successTitle, successDesc);
    } catch (err) {
      toast.error('Transition blocked', extractApiError(err));
    } finally {
      setActionBusy(false);
    }
  };

  const handleReasonSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!quote || !reasonModalMode) return;
    const mode = reasonModalMode;
    setReasonModalMode(null);
    if (mode === 'reject') {
      await runStatusAction(
        () => quoteService.reject(quote.quoteId, reasonText.trim()),
        'Quote rejected',
        `${quote.quoteNumber} marked Rejected.`
      );
    } else {
      await runStatusAction(
        () => quoteService.cancel(quote.quoteId, reasonText.trim()),
        'Quote cancelled',
        `${quote.quoteNumber} marked Cancelled.`
      );
    }
    setReasonText('');
  };

  const handleOpenPdfPreview = async () => {
    if (!quote) return;
    setLoadingPdf(true);
    try {
      const blob = await quoteService.fetchPdfBlob(quote.quoteId);
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      const url = URL.createObjectURL(blob);
      setPdfPreviewUrl(url);
    } catch (err) {
      toast.error('PDF generation failed', extractApiError(err));
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!quote) return;
    setLoadingPdf(true);
    try {
      const blob = await quoteService.fetchPdfBlob(quote.quoteId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${quote.quoteNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      toast.error('PDF download failed', extractApiError(err));
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleDelete = async () => {
    if (!quote) return;
    setDeleting(true);
    try {
      await quoteService.remove(quote.quoteId);
      toast.success('Quote deleted', `${quote.quoteNumber} deleted.`);
      navigate('/quotes');
    } catch (err) {
      toast.error('Cannot delete quote', extractApiError(err));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState message="Loading quotation..." />;
  if (error || !quote) {
    return (
      <div className="space-y-4">
        <Link to="/quotes" className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Quotes
        </Link>
        <ErrorState title="Unable to load quote" message={error ?? 'Quote not found.'} onRetry={() => void load()} />
      </div>
    );
  }

  const lineColumns: DataTableColumn<QuoteDetailLine>[] = [
    {
      key: 'productCodeSnapshot',
      header: 'SKU Snapshot',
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
      render: (l) => <span className="tabular-nums">{formatMoney(l.unitPrice, quote.currency)}</span>,
    },
    {
      key: 'lineSubtotal',
      header: 'Line Subtotal',
      align: 'right',
      render: (l) => <span className="tabular-nums text-slate-600">{formatMoney(l.lineSubtotal, quote.currency)}</span>,
    },
    {
      key: 'discount',
      header: 'Discount',
      align: 'right',
      render: (l) => <span className="tabular-nums text-rose-700">-{formatMoney(l.discount, quote.currency)}</span>,
    },
    {
      key: 'tax',
      header: 'Tax',
      align: 'right',
      render: (l) => <span className="tabular-nums text-slate-700">+{formatMoney(l.tax, quote.currency)}</span>,
    },
    {
      key: 'lineTotal',
      header: 'Line Total',
      align: 'right',
      render: (l) => <span className="font-bold text-slate-900 tabular-nums">{formatMoney(l.lineTotal, quote.currency)}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <Link to="/quotes" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-600 mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Quotes
        </Link>

        <PageHeader
          breadcrumb="Sales / Quotation"
          title={quote.quoteNumber}
          description={`${quote.accountName} · Opportunity: ${quote.opportunityName}`}
          actions={
            <>
              <StatusBadge status={quote.status} />
              <Button variant="secondary" size="sm" disabled={loadingPdf} onClick={() => void handleOpenPdfPreview()}>
                <Eye className="h-4 w-4" /> Preview PDF
              </Button>
              <Button variant="secondary" size="sm" disabled={loadingPdf} onClick={() => void handleDownloadPdf()}>
                <Download className="h-4 w-4" /> Download PDF
              </Button>

              {quote.status === 'Draft' && (
                <>
                  <Button variant="secondary" size="sm" onClick={() => navigate(`/quotes/${quote.quoteId}/edit`)}>
                    <Edit2 className="h-4 w-4" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    disabled={actionBusy}
                    onClick={() =>
                      void runStatusAction(
                        () => quoteService.activate(quote.quoteId),
                        'Quote activated',
                        `${quote.quoteNumber} is now Active and ready for customer acceptance.`
                      )
                    }
                  >
                    <Send className="h-4 w-4" /> Activate
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={actionBusy}
                    onClick={() => {
                      setReasonText('');
                      setReasonModalMode('cancel');
                    }}
                  >
                    <Ban className="h-4 w-4" /> Cancel
                  </Button>
                </>
              )}

              {quote.status === 'Active' && (
                <>
                  <Button
                    size="sm"
                    disabled={actionBusy}
                    onClick={() =>
                      void runStatusAction(
                        () => quoteService.accept(quote.quoteId),
                        'Quote accepted',
                        `${quote.quoteNumber} marked Accepted.`
                      )
                    }
                  >
                    <CheckCircle2 className="h-4 w-4" /> Accept
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={actionBusy}
                    onClick={() => {
                      setReasonText('');
                      setReasonModalMode('reject');
                    }}
                  >
                    <XCircle className="h-4 w-4" /> Reject
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={actionBusy}
                    onClick={() =>
                      void runStatusAction(
                        () => quoteService.expire(quote.quoteId),
                        'Quote expired',
                        `${quote.quoteNumber} marked Expired.`
                      )
                    }
                  >
                    <Clock className="h-4 w-4" /> Expire
                  </Button>
                </>
              )}

              {quote.status === 'Accepted' && (
                <Button
                  size="sm"
                  onClick={() => navigate(`/orders?fromQuoteId=${quote.quoteId}`)}
                >
                  <ShoppingCart className="h-4 w-4" /> Create Order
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
          <CardHeader title="Customer, Opportunity & Pricing Details" />
          <CardContent className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-500">Account</div>
              <Link to={`/accounts/${quote.accountId}`} className="font-semibold text-blue-600 hover:underline">
                {quote.accountName}
              </Link>
            </div>
            <div>
              <div className="text-xs text-slate-500">Contact</div>
              {quote.contactId ? (
                <Link to={`/contacts/${quote.contactId}`} className="font-semibold text-blue-600 hover:underline">
                  {quote.contactName}
                </Link>
              ) : (
                <span className="text-slate-500">Not assigned</span>
              )}
            </div>
            <div>
              <div className="text-xs text-slate-500">Opportunity</div>
              <Link to={`/opportunities/${quote.opportunityId}`} className="font-semibold text-blue-600 hover:underline">
                {quote.opportunityName}
              </Link>
            </div>
            <div>
              <div className="text-xs text-slate-500">Price List & Currency</div>
              {quote.priceListId ? (
                <Link to={`/price-lists/${quote.priceListId}`} className="font-semibold text-blue-600 hover:underline">
                  {quote.priceListName} ({quote.currency})
                </Link>
              ) : (
                <span className="text-slate-700">Default Pricing ({quote.currency})</span>
              )}
            </div>
            <div>
              <div className="text-xs text-slate-500">Quote Date</div>
              <div className="font-medium text-slate-900">{formatDate(quote.quoteDate)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Expiry Date</div>
              <div className="font-medium text-slate-900">{formatDate(quote.expiryDate)}</div>
            </div>
            {quote.notes && (
              <div className="sm:col-span-2">
                <div className="text-xs text-slate-500">Notes & Terms</div>
                <p className="text-slate-700 mt-0.5 whitespace-pre-line">{quote.notes}</p>
              </div>
            )}
            {quote.rejectionReason && (
              <div className="sm:col-span-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900">
                <strong>Status Reason:</strong> {quote.rejectionReason}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Totals Breakdown" subtitle={`Currency: ${quote.currency}`} />
          <CardContent className="p-5 space-y-2.5 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Lines Subtotal</span>
              <span className="font-medium text-slate-900 tabular-nums">{formatMoney(quote.subtotal, quote.currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Line Discounts</span>
              <span className="text-rose-700 tabular-nums">-{formatMoney(quote.lineDiscountsTotal, quote.currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Line Taxes</span>
              <span className="text-slate-900 tabular-nums">+{formatMoney(quote.tax, quote.currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600 pt-2 border-t border-slate-100">
              <span>Sum of Line Totals</span>
              <span className="font-semibold text-slate-900 tabular-nums">{formatMoney(quote.lineTotalsSum, quote.currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Quote-Level Discount</span>
              <span className="text-rose-700 tabular-nums">-{formatMoney(quote.quoteLevelDiscount, quote.currency)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-3 border-t border-slate-200">
              <span className="text-base font-bold text-slate-900">Quote Total</span>
              <span className="text-xl font-bold text-blue-700 tabular-nums">
                {formatMoney(quote.totalAmount, quote.currency)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <DataTable
        columns={lineColumns}
        data={quote.lines}
        rowKey={(l) => l.quoteDetailId}
        emptyTitle="No line items on this quote"
        emptyDescription="Draft quotes can add product lines from Edit Quote."
      />

      {reasonModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {reasonModalMode === 'reject' ? 'Reject Quote' : 'Cancel Quote'}
              </h3>
              <button
                type="button"
                onClick={() => setReasonModalMode(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleReasonSubmit} className="p-6 space-y-4">
              <FormField label="Reason (Optional)" htmlFor="q-reason">
                <TextAreaInput
                  id="q-reason"
                  rows={3}
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                  placeholder="Optional customer feedback or cancellation note..."
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" onClick={() => setReasonModalMode(null)}>
                  Back
                </Button>
                <Button type="submit" variant="danger">
                  {reasonModalMode === 'reject' ? 'Confirm Reject' : 'Confirm Cancel'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {pdfPreviewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-4xl h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-600" />
                <span className="text-sm font-bold text-slate-900">{quote.quoteNumber}.pdf Preview</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => window.open(pdfPreviewUrl, '_blank', 'noopener,noreferrer')}
                >
                  <Printer className="h-3.5 w-3.5" /> Open / Print Tab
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
                  aria-label="Close preview"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <iframe
              title={`${quote.quoteNumber} PDF`}
              src={pdfPreviewUrl}
              className="flex-1 w-full bg-slate-100"
            />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Quote"
        message={`Are you sure you want to delete "${quote.quoteNumber}"? Accepted quotes or quotes converted to orders cannot be deleted.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
