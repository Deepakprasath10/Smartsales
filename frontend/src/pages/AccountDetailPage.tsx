import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Edit2,
  Globe,
  Mail,
  MapPin,
  Phone,
  Plus,
  Power,
  Trash2,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { accountService } from '../services/accountContactService';
import { useToast } from '../context/ToastContext';
import type {
  AccountDetail,
  Contact,
  LogRelatedActivityRequest,
  RelatedInvoiceItem,
  RelatedOpportunityItem,
  RelatedOrderItem,
  RelatedQuoteItem,
} from '../types/accountContact';
import { AccountFormModal } from '../components/accounts/AccountFormModal';
import { ContactFormModal } from '../components/contacts/ContactFormModal';
import { RelatedActivitySection } from '../components/activities/RelatedActivitySection';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

type AccountTab = 'overview' | 'contacts' | 'opportunities' | 'sales';

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function AccountDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [account, setAccount] = useState<AccountDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AccountTab>('overview');

  const [editOpen, setEditOpen] = useState(false);
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setAccount(await accountService.getById(id));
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
    if (!account) return;
    try {
      const updated = await accountService.toggleActive(account.accountId);
      setAccount(updated);
      toast.success(
        updated.isActive ? 'Account activated' : 'Account deactivated',
        `${updated.accountName} is now ${updated.isActive ? 'Active' : 'Inactive'}.`
      );
    } catch (err) {
      toast.error('Action failed', extractApiError(err));
    }
  };

  const handleDelete = async () => {
    if (!account) return;
    setDeleting(true);
    try {
      await accountService.remove(account.accountId);
      toast.success('Account deleted', `${account.accountName} was removed.`);
      navigate('/accounts', { replace: true });
    } catch (err) {
      toast.error('Cannot delete account', extractApiError(err));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleLogActivity = async (payload: LogRelatedActivityRequest) => {
    if (!account) return;
    await accountService.logActivity(account.accountId, payload);
    toast.success('Activity logged', payload.subject);
    await load();
  };

  if (loading) return <LoadingState message="Loading account 360° profile..." />;
  if (error || !account) return <ErrorState message={error ?? 'Account not found.'} onRetry={load} />;

  const contactColumns: DataTableColumn<Contact>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (c) => (
        <Link to={`/contacts/${c.contactId}`} className="font-semibold text-blue-600 hover:underline">
          {c.fullName}
        </Link>
      ),
    },
    { key: 'title', header: 'Job Title', render: (c) => c.jobTitle || '—' },
    { key: 'email', header: 'Email', render: (c) => c.email || '—' },
    { key: 'phone', header: 'Phone', render: (c) => c.phone || '—' },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.isActive ? 'Active' : 'Inactive'} /> },
  ];

  const oppColumns: DataTableColumn<RelatedOpportunityItem>[] = [
    { key: 'name', header: 'Opportunity', render: (o) => <span className="font-semibold text-slate-900">{o.name}</span> },
    { key: 'contact', header: 'Primary Contact', render: (o) => o.primaryContactName || '—' },
    { key: 'stage', header: 'Stage', render: (o) => <StatusBadge status={o.salesStage} /> },
    { key: 'status', header: 'Status', render: (o) => <StatusBadge status={o.status} /> },
    { key: 'prob', header: 'Prob.', align: 'right', render: (o) => `${o.probability}%` },
    { key: 'rev', header: 'Est. Revenue', align: 'right', render: (o) => formatCurrency(o.estimatedRevenue) },
    { key: 'close', header: 'Expected Close', render: (o) => formatDate(o.expectedCloseDate) },
  ];

  const quoteColumns: DataTableColumn<RelatedQuoteItem>[] = [
    { key: 'num', header: 'Quote #', render: (q) => <span className="font-mono text-xs font-semibold">{q.quoteNumber}</span> },
    { key: 'date', header: 'Quote Date', render: (q) => formatDate(q.quoteDate) },
    { key: 'exp', header: 'Expiry', render: (q) => formatDate(q.expiryDate) },
    { key: 'status', header: 'Status', render: (q) => <StatusBadge status={q.status} /> },
    { key: 'total', header: 'Total', align: 'right', render: (q) => formatCurrency(q.totalAmount) },
  ];

  const orderColumns: DataTableColumn<RelatedOrderItem>[] = [
    { key: 'num', header: 'Order #', render: (o) => <span className="font-mono text-xs font-semibold">{o.orderNumber}</span> },
    { key: 'date', header: 'Order Date', render: (o) => formatDate(o.orderDate) },
    { key: 'status', header: 'Status', render: (o) => <StatusBadge status={o.status} /> },
    { key: 'total', header: 'Total', align: 'right', render: (o) => formatCurrency(o.totalAmount) },
  ];

  const invoiceColumns: DataTableColumn<RelatedInvoiceItem>[] = [
    { key: 'num', header: 'Invoice #', render: (i) => <span className="font-mono text-xs font-semibold">{i.invoiceNumber}</span> },
    { key: 'date', header: 'Invoice Date', render: (i) => formatDate(i.invoiceDate) },
    { key: 'due', header: 'Due Date', render: (i) => formatDate(i.dueDate) },
    { key: 'status', header: 'Status', render: (i) => <StatusBadge status={i.status} /> },
    { key: 'total', header: 'Total', align: 'right', render: (i) => formatCurrency(i.totalAmount) },
    { key: 'paid', header: 'Paid', align: 'right', render: (i) => formatCurrency(i.amountPaid) },
    { key: 'bal', header: 'Balance', align: 'right', render: (i) => <span className="font-semibold">{formatCurrency(i.balanceDue)}</span> },
  ];

  const tabs: { key: AccountTab; label: string }[] = [
    { key: 'overview', label: `Overview & Activities (${account.activities.length})` },
    { key: 'contacts', label: `Contacts (${account.contacts.length})` },
    { key: 'opportunities', label: `Opportunities (${account.opportunities.length})` },
    {
      key: 'sales',
      label: `Sales History (${account.salesHistory.quotes.length + account.salesHistory.orders.length + account.salesHistory.invoices.length})`,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <Link to="/accounts" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Accounts
        </Link>

        <PageHeader
          title={account.accountName}
          description={account.industry || 'Customer Account'}
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={account.isActive ? 'Active' : 'Inactive'} />
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                <Edit2 className="h-3.5 w-3.5" /> Edit
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void handleToggleActive()}>
                <Power className="h-3.5 w-3.5" /> {account.isActive ? 'Deactivate' : 'Activate'}
              </Button>
              <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          }
        />
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Contacts</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{account.contacts.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Opportunities</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{account.opportunities.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Total Invoiced</div>
            <div className="text-xl font-bold text-blue-700 mt-0.5">
              {formatCurrency(account.salesHistory.totalInvoicedAmount)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-slate-500">Collected / Balance</div>
            <div className="text-sm font-bold text-emerald-700 mt-1">
              {formatCurrency(account.salesHistory.totalCollectedAmount)}
              <span className="text-xs font-normal text-slate-500 ml-1">
                (Due: {formatCurrency(account.salesHistory.outstandingBalance)})
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 flex gap-1 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
              activeTab === tab.key
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card>
            <CardHeader title="Account Profile" action={<Building2 className="h-4 w-4 text-slate-400" />} />
            <CardContent className="space-y-3 text-sm">
              <div>
                <div className="text-xs text-slate-500">Industry</div>
                <div className="font-medium text-slate-900">{account.industry || '—'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-1"><Phone className="h-3 w-3" /> Phone</div>
                <div className="font-medium text-slate-900">{account.phone || '—'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-1"><Mail className="h-3 w-3" /> Email</div>
                <div className="font-medium text-slate-900">{account.email || '—'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-1"><Globe className="h-3 w-3" /> Website</div>
                <div className="font-medium text-slate-900">
                  {account.website ? (
                    <a href={account.website} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                      {account.website}
                    </a>
                  ) : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-1"><MapPin className="h-3 w-3" /> Address</div>
                <div className="font-medium text-slate-900">{account.address || '—'}</div>
              </div>
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                Created {formatDate(account.createdAt)} &bull; Modified {formatDate(account.modifiedAt)}
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-2">
            <RelatedActivitySection
              activities={account.activities}
              onLogActivity={handleLogActivity}
              subtitle="Activities logged on this Account and its related Contacts & Opportunities"
            />
          </div>
        </div>
      )}

      {activeTab === 'contacts' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Associated Contacts</h2>
            <Button size="sm" onClick={() => setAddContactOpen(true)} disabled={!account.isActive}>
              <Plus className="h-4 w-4" /> Add Contact
            </Button>
          </div>
          <DataTable
            columns={contactColumns}
            data={account.contacts}
            rowKey={(c) => c.contactId}
            onRowClick={(c) => navigate(`/contacts/${c.contactId}`)}
            emptyTitle="No contacts for this account"
            emptyDescription="Add a contact associated with this organization."
          />
        </div>
      )}

      {activeTab === 'opportunities' && (
        <DataTable
          columns={oppColumns}
          data={account.opportunities}
          rowKey={(o) => o.opportunityId}
          emptyTitle="No opportunities yet"
          emptyDescription="Opportunities qualified from Leads or created for this Account will appear here."
        />
      )}

      {activeTab === 'sales' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Card><CardContent className="p-3.5"><div className="text-xs text-slate-500">Total Quoted</div><div className="text-base font-bold">{formatCurrency(account.salesHistory.totalQuotedAmount)}</div></CardContent></Card>
            <Card><CardContent className="p-3.5"><div className="text-xs text-slate-500">Total Ordered</div><div className="text-base font-bold">{formatCurrency(account.salesHistory.totalOrderedAmount)}</div></CardContent></Card>
            <Card><CardContent className="p-3.5"><div className="text-xs text-slate-500">Total Invoiced</div><div className="text-base font-bold">{formatCurrency(account.salesHistory.totalInvoicedAmount)}</div></CardContent></Card>
            <Card><CardContent className="p-3.5"><div className="text-xs text-slate-500">Total Collected</div><div className="text-base font-bold text-emerald-700">{formatCurrency(account.salesHistory.totalCollectedAmount)}</div></CardContent></Card>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Quotes ({account.salesHistory.quotes.length})</h3>
            <DataTable columns={quoteColumns} data={account.salesHistory.quotes} rowKey={(q) => q.quoteId} emptyTitle="No quotes" emptyDescription="No quotes issued for this account." />
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Sales Orders ({account.salesHistory.orders.length})</h3>
            <DataTable columns={orderColumns} data={account.salesHistory.orders} rowKey={(o) => o.salesOrderId} emptyTitle="No sales orders" emptyDescription="No sales orders placed by this account." />
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Invoices ({account.salesHistory.invoices.length})</h3>
            <DataTable columns={invoiceColumns} data={account.salesHistory.invoices} rowKey={(i) => i.invoiceId} emptyTitle="No invoices" emptyDescription="No invoices billed to this account." />
          </div>
        </div>
      )}

      <AccountFormModal
        open={editOpen}
        account={account}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setAccount(updated);
          toast.success('Account updated', updated.accountName);
        }}
      />

      <ContactFormModal
        open={addContactOpen}
        defaultAccountId={account.accountId}
        onClose={() => setAddContactOpen(false)}
        onSaved={(created) => {
          toast.success('Contact added', `${created.fullName} linked to ${account.accountName}.`);
          void load();
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Account"
        message={`Are you sure you want to delete "${account.accountName}"? Accounts with active linked records cannot be deleted.`}
        confirmLabel="Delete Account"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
