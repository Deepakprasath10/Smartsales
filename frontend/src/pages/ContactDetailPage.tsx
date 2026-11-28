import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Edit2, Mail, Phone, Power, Trash2, User } from 'lucide-react';
import { extractApiError } from '../services/api';
import { contactService } from '../services/accountContactService';
import { useToast } from '../context/ToastContext';
import type { ContactDetail, LogRelatedActivityRequest, RelatedOpportunityItem } from '../types/accountContact';
import { ContactFormModal } from '../components/contacts/ContactFormModal';
import { RelatedActivitySection } from '../components/activities/RelatedActivitySection';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

type ContactTab = 'overview' | 'opportunities';

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function ContactDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [contact, setContact] = useState<ContactDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ContactTab>('overview');

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setContact(await contactService.getById(id));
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
    if (!contact) return;
    try {
      const updated = await contactService.toggleActive(contact.contactId);
      setContact(updated);
      toast.success(
        updated.isActive ? 'Contact activated' : 'Contact deactivated',
        `${updated.fullName} is now ${updated.isActive ? 'Active' : 'Inactive'}.`
      );
    } catch (err) {
      toast.error('Action failed', extractApiError(err));
    }
  };

  const handleDelete = async () => {
    if (!contact) return;
    setDeleting(true);
    try {
      await contactService.remove(contact.contactId);
      toast.success('Contact deleted', `${contact.fullName} was removed.`);
      navigate('/contacts', { replace: true });
    } catch (err) {
      toast.error('Cannot delete contact', extractApiError(err));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleLogActivity = async (payload: LogRelatedActivityRequest) => {
    if (!contact) return;
    await contactService.logActivity(contact.contactId, payload);
    toast.success('Activity logged', payload.subject);
    await load();
  };

  if (loading) return <LoadingState message="Loading contact profile..." />;
  if (error || !contact) return <ErrorState message={error ?? 'Contact not found.'} onRetry={load} />;

  const oppColumns: DataTableColumn<RelatedOpportunityItem>[] = [
    { key: 'name', header: 'Opportunity', render: (o) => <span className="font-semibold text-slate-900">{o.name}</span> },
    { key: 'stage', header: 'Stage', render: (o) => <StatusBadge status={o.salesStage} /> },
    { key: 'status', header: 'Status', render: (o) => <StatusBadge status={o.status} /> },
    { key: 'prob', header: 'Prob.', align: 'right', render: (o) => `${o.probability}%` },
    { key: 'rev', header: 'Est. Revenue', align: 'right', render: (o) => formatCurrency(o.estimatedRevenue) },
    { key: 'close', header: 'Expected Close', render: (o) => formatDate(o.expectedCloseDate) },
  ];

  return (
    <div className="space-y-5">
      <div>
        <Link to="/contacts" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Contacts
        </Link>

        <PageHeader
          title={contact.fullName}
          description={contact.jobTitle ? `${contact.jobTitle} at ${contact.accountName}` : contact.accountName}
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={contact.isActive ? 'Active' : 'Inactive'} />
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                <Edit2 className="h-3.5 w-3.5" /> Edit
              </Button>
              <Button variant="secondary" size="sm" onClick={() => void handleToggleActive()}>
                <Power className="h-3.5 w-3.5" /> {contact.isActive ? 'Deactivate' : 'Activate'}
              </Button>
              <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          }
        />
      </div>

      <div className="border-b border-slate-200 flex gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 cursor-pointer ${
            activeTab === 'overview'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Overview &amp; Activities ({contact.activities.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('opportunities')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 cursor-pointer ${
            activeTab === 'opportunities'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          Opportunities ({contact.opportunities.length})
        </button>
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <Card>
            <CardHeader title="Contact Information" action={<User className="h-4 w-4 text-slate-400" />} />
            <CardContent className="space-y-3 text-sm">
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-1"><Building2 className="h-3 w-3" /> Account</div>
                <Link to={`/accounts/${contact.accountId}`} className="font-semibold text-blue-600 hover:underline">
                  {contact.accountName}
                </Link>
              </div>
              <div>
                <div className="text-xs text-slate-500">Job Title</div>
                <div className="font-medium text-slate-900">{contact.jobTitle || '—'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-1"><Mail className="h-3 w-3" /> Email</div>
                <div className="font-medium text-slate-900">{contact.email || '—'}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500 flex items-center gap-1"><Phone className="h-3 w-3" /> Phone</div>
                <div className="font-medium text-slate-900">{contact.phone || '—'}</div>
              </div>
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                Created {formatDate(contact.createdAt)} &bull; Modified {formatDate(contact.modifiedAt)}
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-2">
            <RelatedActivitySection
              activities={contact.activities}
              onLogActivity={handleLogActivity}
              subtitle={`Activities logged directly on ${contact.fullName}`}
            />
          </div>
        </div>
      )}

      {activeTab === 'opportunities' && (
        <DataTable
          columns={oppColumns}
          data={contact.opportunities}
          rowKey={(o) => o.opportunityId}
          emptyTitle="No opportunities linked"
          emptyDescription="Opportunities where this contact is assigned as Primary Contact will appear here."
        />
      )}

      <ContactFormModal
        open={editOpen}
        contact={contact}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setContact(updated);
          toast.success('Contact updated', updated.fullName);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Contact"
        message={`Are you sure you want to delete "${contact.fullName}"? Contacts referenced by active opportunities or qualified leads cannot be deleted.`}
        confirmLabel="Delete Contact"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
