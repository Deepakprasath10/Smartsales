import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileText,
  Lock,
  Printer,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { formatMoney } from '../services/catalogService';
import { invoiceService } from '../services/orderInvoiceService';
import { useToast } from '../context/ToastContext';
import type { InvoiceDetail, InvoiceLine, InvoicePayment } from '../types/orderInvoice';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../components/ui/FormField';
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

export function InvoiceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [recordingPayment, setRecordingPayment] = useState(false);

  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setInvoice(await invoiceService.getById(id));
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

  const runAction = async (fn: () => Promise<InvoiceDetail>, title: string, desc: string) => {
    setBusy(true);
    try {
      const updated = await fn();
      setInvoice(updated);
      toast.success(title, desc);
    } catch (err) {
      toast.error('Action blocked', extractApiError(err));
    } finally {
      setBusy(false);
    }
  };

  const openPaymentModal = () => {
    if (!invoice) return;
    setPaymentAmount(String(invoice.balanceDue));
    setPaymentDate(new Date().toISOString().slice(0, 10));
    setPaymentMethod('Bank Transfer');
    setReferenceNumber('');
    setPaymentNotes('');
    setPaymentError(null);
    setPaymentModalOpen(true);
  };

  const handleRecordPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!invoice) return;
    const amt = Number(paymentAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setPaymentError('Payment amount must be greater than zero.');
      return;
    }
    if (amt > invoice.balanceDue) {
      setPaymentError(
        `Payment (${formatMoney(amt, invoice.currency)}) cannot exceed Balance Due (${formatMoney(invoice.balanceDue, invoice.currency)}).`
      );
      return;
    }

    setPaymentError(null);
    setRecordingPayment(true);
    try {
      const updated = await invoiceService.recordPayment(invoice.invoiceId, {
        amount: amt,
        paymentDate: paymentDate ? new Date(`${paymentDate}T00:00:00Z`).toISOString() : undefined,
        paymentMethod,
        referenceNumber: referenceNumber.trim() || null,
        notes: paymentNotes.trim() || null,
      });
      setInvoice(updated);
      setPaymentModalOpen(false);
      toast.success(
        'Payment recorded',
        `${formatMoney(amt, updated.currency)} applied. Remaining balance: ${formatMoney(updated.balanceDue, updated.currency)}.`
      );
    } catch (err) {
      setPaymentError(extractApiError(err));
    } finally {
      setRecordingPayment(false);
    }
  };

  const handleOpenPdf = async () => {
    if (!invoice) return;
    setLoadingPdf(true);
    try {
      const blob = await invoiceService.fetchPdfBlob(invoice.invoiceId);
      if (pdfPreviewUrl) URL.revokeObjectURL(pdfPreviewUrl);
      setPdfPreviewUrl(URL.createObjectURL(blob));
    } catch (err) {
      toast.error('PDF failed', extractApiError(err));
    } finally {
      setLoadingPdf(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!invoice) return;
    setLoadingPdf(true);
    try {
      const blob = await invoiceService.fetchPdfBlob(invoice.invoiceId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoice.invoiceNumber}.pdf`;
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
    if (!invoice) return;
    setDeleting(true);
    try {
      await invoiceService.remove(invoice.invoiceId);
      toast.success('Invoice deleted', `${invoice.invoiceNumber} removed.`);
      navigate('/invoices');
    } catch (err) {
      toast.error('Cannot delete invoice', extractApiError(err));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState message="Loading invoice..." />;
  if (error || !invoice) {
    return (
      <div className="space-y-4">
        <Link to="/invoices" className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Invoices
        </Link>
        <ErrorState title="Unable to load invoice" message={error ?? 'Invoice not found.'} onRetry={() => void load()} />
      </div>
    );
  }

  const canPay =
    (invoice.status === 'Issued' ||
      invoice.status === 'PartiallyPaid' ||
      invoice.status === 'Overdue') &&
    invoice.balanceDue > 0;

  const lineColumns: DataTableColumn<InvoiceLine>[] = [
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
      render: (l) => <span className="tabular-nums">{formatMoney(l.unitPrice, invoice.currency)}</span>,
    },
    {
      key: 'discount',
      header: 'Discount',
      align: 'right',
      render: (l) => <span className="tabular-nums text-rose-700">-{formatMoney(l.discount, invoice.currency)}</span>,
    },
    {
      key: 'tax',
      header: 'Tax',
      align: 'right',
      render: (l) => <span className="tabular-nums">+{formatMoney(l.tax, invoice.currency)}</span>,
    },
    {
      key: 'lineTotal',
      header: 'Line Total',
      align: 'right',
      render: (l) => <span className="font-bold text-slate-900 tabular-nums">{formatMoney(l.lineTotal, invoice.currency)}</span>,
    },
  ];

  const paymentColumns: DataTableColumn<InvoicePayment>[] = [
    {
      key: 'paymentDate',
      header: 'Payment Date',
      render: (p) => <span className="text-xs font-medium text-slate-800">{formatDate(p.paymentDate)}</span>,
    },
    {
      key: 'paymentMethod',
      header: 'Method',
      render: (p) => <span className="text-xs text-slate-700">{p.paymentMethod}</span>,
    },
    {
      key: 'referenceNumber',
      header: 'Reference #',
      render: (p) => <span className="font-mono text-xs text-slate-600">{p.referenceNumber || '—'}</span>,
    },
    {
      key: 'notes',
      header: 'Notes',
      render: (p) => <span className="text-xs text-slate-500">{p.notes || '—'}</span>,
    },
    {
      key: 'amount',
      header: 'Amount Paid',
      align: 'right',
      render: (p) => (
        <span className="font-bold text-emerald-700 tabular-nums">
          {formatMoney(p.amount, invoice.currency)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <Link to="/invoices" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-600 mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Invoices
        </Link>

        <PageHeader
          breadcrumb="Billing / Invoice"
          title={invoice.invoiceNumber}
          description={`Customer: ${invoice.accountName} · Order: ${invoice.orderNumber}`}
          actions={
            <>
              <StatusBadge status={invoice.status} />
              <Button variant="secondary" size="sm" disabled={loadingPdf} onClick={() => void handleOpenPdf()}>
                <Eye className="h-4 w-4" /> Preview PDF
              </Button>
              <Button variant="secondary" size="sm" disabled={loadingPdf} onClick={() => void handleDownloadPdf()}>
                <Download className="h-4 w-4" /> Invoice PDF
              </Button>

              {invoice.status === 'Draft' && (
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => invoiceService.issue(invoice.invoiceId),
                      'Invoice issued',
                      `${invoice.invoiceNumber} issued to customer and ready for payment.`
                    )
                  }
                >
                  <Send className="h-4 w-4" /> Issue Invoice
                </Button>
              )}

              {canPay && (
                <Button size="sm" onClick={openPaymentModal}>
                  <CreditCard className="h-4 w-4" /> Record Payment
                </Button>
              )}

              {(invoice.status === 'Issued' || invoice.status === 'PartiallyPaid') && invoice.isPastDue && (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => invoiceService.markOverdue(invoice.invoiceId),
                      'Marked overdue',
                      `${invoice.invoiceNumber} status updated to Overdue.`
                    )
                  }
                >
                  <AlertTriangle className="h-4 w-4 text-rose-600" /> Mark Overdue
                </Button>
              )}

              {(invoice.status === 'Draft' || invoice.status === 'Issued') && invoice.amountPaid === 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () => invoiceService.cancel(invoice.invoiceId),
                      'Invoice cancelled',
                      `${invoice.invoiceNumber} cancelled.`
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

      {invoice.status !== 'Draft' && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 flex items-center gap-2 text-xs text-slate-600">
          <Lock className="h-3.5 w-3.5 shrink-0" />
          Issued and closed invoice prices are immutable to preserve historical financial auditability.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Invoice Total</div>
            <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
              {formatMoney(invoice.totalAmount, invoice.currency)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Issued {formatDate(invoice.invoiceDate)} · Due {formatDate(invoice.dueDate)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Amount Paid</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
              {formatMoney(invoice.amountPaid, invoice.currency)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {invoice.payments.length} recorded payment(s)
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="text-xs font-medium text-slate-500">Balance Due</div>
            <div
              className={`text-2xl font-bold mt-1 tabular-nums ${
                invoice.balanceDue > 0 ? 'text-blue-700' : 'text-emerald-700'
              }`}
            >
              {formatMoney(invoice.balanceDue, invoice.currency)}
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <StatusBadge status={invoice.status} />
              {invoice.balanceDue === 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium">
                  <CheckCircle2 className="h-3 w-3" /> Settled in full
                </span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <Card className="lg:col-span-2">
          <CardHeader title="Billing & Order Reference" />
          <CardContent className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-500">Account</div>
              <Link to={`/accounts/${invoice.accountId}`} className="font-semibold text-blue-600 hover:underline">
                {invoice.accountName}
              </Link>
            </div>
            <div>
              <div className="text-xs text-slate-500">Contact</div>
              {invoice.contactId ? (
                <Link to={`/contacts/${invoice.contactId}`} className="font-semibold text-blue-600 hover:underline">
                  {invoice.contactName}
                </Link>
              ) : (
                <span className="text-slate-500">Not assigned</span>
              )}
            </div>
            <div>
              <div className="text-xs text-slate-500">Sales Order</div>
              <Link to={`/orders/${invoice.salesOrderId}`} className="font-mono font-semibold text-blue-600 hover:underline">
                {invoice.orderNumber}
              </Link>
            </div>
            <div>
              <div className="text-xs text-slate-500">Due Date</div>
              <div className={`font-medium ${invoice.isPastDue ? 'text-rose-700' : 'text-slate-900'}`}>
                {formatDate(invoice.dueDate)}
              </div>
            </div>
            {invoice.notes && (
              <div className="sm:col-span-2">
                <div className="text-xs text-slate-500">Notes</div>
                <p className="text-slate-700 mt-0.5 whitespace-pre-line">{invoice.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Totals Summary" subtitle={`Currency: ${invoice.currency}`} />
          <CardContent className="p-5 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatMoney(invoice.subtotal, invoice.currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span className="text-rose-700 tabular-nums">-{formatMoney(invoice.discount, invoice.currency)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Tax</span>
              <span className="tabular-nums">+{formatMoney(invoice.tax, invoice.currency)}</span>
            </div>
            <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-100">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(invoice.totalAmount, invoice.currency)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Amount Paid</span>
              <span className="tabular-nums">-{formatMoney(invoice.amountPaid, invoice.currency)}</span>
            </div>
            <div className="flex justify-between items-baseline pt-2 border-t border-slate-200">
              <span className="text-base font-bold text-slate-900">Balance Due</span>
              <span className="text-lg font-bold text-blue-700 tabular-nums">
                {formatMoney(invoice.balanceDue, invoice.currency)}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <DataTable
        columns={lineColumns}
        data={invoice.lines}
        rowKey={(l) => l.invoiceDetailId}
        emptyTitle="No line items"
      />

      <Card>
        <CardHeader
          title={`Payment Ledger (${invoice.payments.length})`}
          subtitle="Payments update Amount Paid, Balance Due, and Invoice Status transactionally."
          action={
            canPay ? (
              <Button size="sm" onClick={openPaymentModal}>
                <CreditCard className="h-3.5 w-3.5" /> Record Payment
              </Button>
            ) : undefined
          }
        />
        <CardContent className="p-0">
          <DataTable
            columns={paymentColumns}
            data={invoice.payments}
            rowKey={(p) => p.invoicePaymentId}
            emptyTitle="No payments recorded yet"
            emptyDescription={
              invoice.status === 'Draft'
                ? 'Issue this invoice before recording customer payments.'
                : 'Click Record Payment to log an incoming payment.'
            }
          />
        </CardContent>
      </Card>

      {paymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Record Invoice Payment</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Outstanding Balance: <strong>{formatMoney(invoice.balanceDue, invoice.currency)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-6 space-y-4">
              {paymentError && <ErrorState title="Payment rejected" message={paymentError} />}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label={`Amount (${invoice.currency})`} htmlFor="pay-amount" required>
                  <TextInput
                    id="pay-amount"
                    type="number"
                    min="0.01"
                    max={String(invoice.balanceDue)}
                    step="0.01"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                  />
                </FormField>

                <FormField label="Payment Date" htmlFor="pay-date" required>
                  <TextInput
                    id="pay-date"
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Payment Method" htmlFor="pay-method" required>
                  <SelectInput
                    id="pay-method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="ACH">ACH</option>
                    <option value="Wire Transfer">Wire Transfer</option>
                    <option value="Check">Check</option>
                    <option value="Credit Card (Offline)">Credit Card (Offline)</option>
                    <option value="Cash">Cash</option>
                  </SelectInput>
                </FormField>

                <FormField label="Reference #" htmlFor="pay-ref">
                  <TextInput
                    id="pay-ref"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    placeholder="e.g., WIRE-9041"
                  />
                </FormField>
              </div>

              <FormField label="Payment Notes" htmlFor="pay-notes">
                <TextAreaInput
                  id="pay-notes"
                  rows={2}
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder="Optional remittance notes..."
                />
              </FormField>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-200">
                <Button type="button" variant="secondary" onClick={() => setPaymentModalOpen(false)} disabled={recordingPayment}>
                  Cancel
                </Button>
                <Button type="submit" disabled={recordingPayment}>
                  {recordingPayment ? 'Recording...' : 'Record Payment'}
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
                <span className="text-sm font-bold text-slate-900">{invoice.invoiceNumber}.pdf Preview</span>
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
            <iframe title={`${invoice.invoiceNumber} PDF`} src={pdfPreviewUrl} className="flex-1 w-full bg-slate-100" />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Invoice"
        message={`Delete invoice "${invoice.invoiceNumber}"? Only Draft or Cancelled invoices with zero payments can be deleted.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
