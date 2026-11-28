import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit2,
  Globe,
  Mail,
  Phone,
  Target,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { leadService } from '../services/leadService';
import { useToast } from '../context/ToastContext';
import { LEAD_SOURCE_LABELS, type DuplicateLeadMatch, type Lead, type QualifyLeadResult } from '../types/lead';
import { LeadFormModal } from '../components/leads/LeadFormModal';
import { QualifyLeadModal } from '../components/leads/QualifyLeadModal';
import { DisqualifyLeadModal } from '../components/leads/DisqualifyLeadModal';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}

function formatDateTime(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const lifecycleSteps = [
  { key: 'New', label: '1. Captured', sub: 'New Lead' },
  { key: 'Contacted', label: '2. Contacted', sub: 'Outreach in progress' },
  { key: 'Qualified', label: '3. Qualified', sub: 'Account + Contact + Opportunity' },
  { key: 'Disqualified', label: 'Closed', sub: 'Disqualified' },
];

export function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [lead, setLead] = useState<Lead | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateLeadMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [qualifyOpen, setQualifyOpen] = useState(false);
  const [disqualifyOpen, setDisqualifyOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await leadService.getById(id);
      setLead(data);
      const dups = await leadService.checkDuplicates({
        email: data.email ?? undefined,
        phone: data.phone ?? undefined,
        firstName: data.firstName,
        lastName: data.lastName,
        companyName: data.companyName ?? undefined,
        excludeLeadId: data.leadId,
      });
      setDuplicates(dups);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleMarkContacted = async () => {
    if (!lead) return;
    try {
      const updated = await leadService.update(lead.leadId, {
        firstName: lead.firstName,
        lastName: lead.lastName,
        companyName: lead.companyName,
        email: lead.email,
        phone: lead.phone,
        website: lead.website,
        industry: lead.industry,
        leadSource: lead.leadSource,
        estimatedBudget: lead.estimatedBudget,
        rating: lead.rating,
        status: 'Contacted',
        allowDuplicate: true,
      });
      setLead(updated);
      toast.success('Status updated', 'Lead marked as Contacted.');
    } catch (err) {
      toast.error('Update failed', extractApiError(err));
    }
  };

  const handleQualified = (result: QualifyLeadResult) => {
    toast.success(
      'Lead qualified!',
      `Created Opportunity "${result.opportunityName}" (${result.reusedExistingAccount ? 'reused' : 'new'} Account "${result.accountName}").`
    );
    void load();
  };

  const handleDisqualified = (updated: Lead) => {
    setLead(updated);
    toast.info('Lead disqualified', 'Disqualification reason has been saved.');
  };

  const handleDelete = async () => {
    if (!lead) return;
    setDeleting(true);
    try {
      await leadService.remove(lead.leadId);
      toast.success('Lead deleted', `${lead.fullName} was removed.`);
      navigate('/leads', { replace: true });
    } catch (err) {
      toast.error('Delete failed', extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingState message="Loading lead record..." />;
  if (error || !lead) return <ErrorState message={error ?? 'Lead not found.'} onRetry={load} />;

  const isOpen = lead.status === 'New' || lead.status === 'Contacted';

  return (
    <div className="space-y-5">
      <div>
        <Link to="/leads" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Leads
        </Link>

        <PageHeader
          title={lead.fullName}
          description={lead.companyName ? `${lead.companyName}${lead.industry ? ` • ${lead.industry}` : ''}` : 'Individual Prospect'}
          actions={
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={lead.status} />
              <StatusBadge status={lead.rating} />
              {isOpen && (
                <>
                  {lead.status === 'New' && (
                    <Button variant="secondary" size="sm" onClick={handleMarkContacted}>
                      Mark Contacted
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                    <Edit2 className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button size="sm" onClick={() => setQualifyOpen(true)}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Qualify Lead
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => setDisqualifyOpen(true)}>
                    <XCircle className="h-3.5 w-3.5" /> Disqualify
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteOpen(true)}>
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </>
              )}
              {lead.status === 'Disqualified' && (
                <>
                  <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                    <Edit2 className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteOpen(true)}>
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </>
              )}
            </div>
          }
        />
      </div>

      {/* Business Process Flow */}
      <div className="bg-white border border-slate-200 rounded-lg p-3">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          {lifecycleSteps.map((step) => {
            const isActive = lead.status === step.key;
            return (
              <div
                key={step.key}
                className={`px-3 py-2 rounded-md border ${
                  isActive
                    ? step.key === 'Disqualified'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : step.key === 'Qualified'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                <div className="text-xs font-semibold">{step.label}</div>
                <div className={`text-[11px] ${isActive ? 'text-white/80' : 'text-slate-500'}`}>{step.sub}</div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500">Estimated Budget</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{formatCurrency(lead.estimatedBudget)}</div>
            </div>
            <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500">Lead Source</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{LEAD_SOURCE_LABELS[lead.leadSource]}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-100 text-slate-600">
              <Building2 className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-slate-500">Last Modified</div>
              <div className="text-sm font-semibold text-slate-900 mt-1">{formatDateTime(lead.modifiedAt)}</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-100 text-slate-600">
              <Clock className="h-4 w-4" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Qualified Linked Records */}
      {lead.status === 'Qualified' && (
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardHeader
            title="Qualification Complete — Linked CRM Records"
            subtitle={`Qualified on ${formatDateTime(lead.qualifiedAt)} (locked against duplicate qualification)`}
          />
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <Link
              to={`/accounts/${lead.qualifiedAccountId}`}
              className="bg-white border border-emerald-200 rounded-md p-3 flex items-start gap-2.5 hover:border-emerald-400 transition-colors"
            >
              <Building2 className="h-4 w-4 text-emerald-600 mt-0.5" />
              <div>
                <div className="text-xs text-slate-500">Account</div>
                <div className="font-semibold text-blue-600 hover:underline">
                  {lead.qualifiedAccountName ?? lead.qualifiedAccountId}
                </div>
              </div>
            </Link>

            <Link
              to={`/contacts/${lead.qualifiedContactId}`}
              className="bg-white border border-emerald-200 rounded-md p-3 flex items-start gap-2.5 hover:border-emerald-400 transition-colors"
            >
              <Users className="h-4 w-4 text-emerald-600 mt-0.5" />
              <div>
                <div className="text-xs text-slate-500">Contact</div>
                <div className="font-semibold text-blue-600 hover:underline">
                  {lead.qualifiedContactName ?? lead.qualifiedContactId}
                </div>
              </div>
            </Link>

            <div className="bg-white border border-emerald-200 rounded-md p-3 flex items-start gap-2.5">
              <Target className="h-4 w-4 text-emerald-600 mt-0.5" />
              <div>
                <div className="text-xs text-slate-500">Opportunity</div>
                <Link
                  to={`/opportunities/${lead.qualifiedOpportunityId}`}
                  className="font-semibold text-blue-600 hover:underline"
                >
                  {lead.qualifiedOpportunityName ?? lead.qualifiedOpportunityId}
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Disqualification Notice */}
      {lead.status === 'Disqualified' && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 text-sm text-rose-900">
          <div className="font-semibold">Lead Disqualified</div>
          <div className="text-xs mt-1">Reason: {lead.disqualificationReason || 'No reason provided.'}</div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader title="Lead Information" subtitle="Contact, company, and audit details" />
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <div className="text-xs text-slate-500">Full Name</div>
              <div className="font-medium text-slate-900">{lead.fullName}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Company</div>
              <div className="font-medium text-slate-900">{lead.companyName || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <Mail className="h-3 w-3" /> Email
              </div>
              <div className="font-medium text-slate-900">{lead.email || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <Phone className="h-3 w-3" /> Phone
              </div>
              <div className="font-medium text-slate-900">{lead.phone || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <Globe className="h-3 w-3" /> Website
              </div>
              <div className="font-medium text-slate-900">
                {lead.website ? (
                  <a href={lead.website} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                    {lead.website}
                  </a>
                ) : (
                  '—'
                )}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Industry</div>
              <div className="font-medium text-slate-900">{lead.industry || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Created At</div>
              <div className="font-medium text-slate-700">{formatDateTime(lead.createdAt)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Modified At</div>
              <div className="font-medium text-slate-700">{formatDateTime(lead.modifiedAt)}</div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader title="Potential Duplicate Leads" subtitle="Detected by email, phone, or name + company" />
          <CardContent>
            {duplicates.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center">No potential duplicate leads detected.</div>
            ) : (
              <div className="space-y-2.5">
                {duplicates.map((d) => (
                  <Link
                    key={d.leadId}
                    to={`/leads/${d.leadId}`}
                    className="block p-3 rounded-md border border-amber-200 bg-amber-50/50 hover:bg-amber-50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 inline-flex items-center gap-1.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                        {d.fullName}
                      </span>
                      <StatusBadge status={d.status} />
                    </div>
                    <div className="text-xs text-slate-600 mt-1">{d.matchReason}</div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <LeadFormModal
        open={editOpen}
        lead={lead}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setLead(updated);
          toast.success('Lead updated', `${updated.fullName} saved.`);
        }}
      />

      <QualifyLeadModal
        open={qualifyOpen}
        lead={lead}
        onClose={() => setQualifyOpen(false)}
        onQualified={handleQualified}
      />

      <DisqualifyLeadModal
        open={disqualifyOpen}
        lead={lead}
        onClose={() => setDisqualifyOpen(false)}
        onDisqualified={handleDisqualified}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Lead"
        message={`Are you sure you want to delete "${lead.fullName}"?`}
        confirmLabel="Delete Lead"
        variant="danger"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
