import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  DollarSign,
  Edit2,
  FileText,
  Lock,
  Percent,
  RotateCcw,
  Trash2,
  TrendingUp,
  User,
  XCircle,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { opportunityService } from '../services/opportunityService';
import { useToast } from '../context/ToastContext';
import type { LogRelatedActivityRequest, RelatedQuoteItem } from '../types/accountContact';
import {
  OPPORTUNITY_STAGES,
  type OpportunityDetail,
  type OpportunityStage,
} from '../types/opportunity';
import { RelatedActivitySection } from '../components/activities/RelatedActivitySection';
import { OpportunityFormModal } from '../components/opportunities/OpportunityFormModal';
import {
  LoseOpportunityModal,
  ReopenOpportunityModal,
  WinOpportunityModal,
} from '../components/opportunities/OpportunityOutcomeModals';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

type OpportunityTab = 'overview' | 'history' | 'quotes';

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function OpportunityDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();

  const [opportunity, setOpportunity] = useState<OpportunityDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<OpportunityTab>('overview');
  const [stageUpdating, setStageUpdating] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [winOpen, setWinOpen] = useState(false);
  const [loseOpen, setLoseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      setOpportunity(await opportunityService.getById(id));
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleStageSelect = async (targetStage: OpportunityStage) => {
    if (!opportunity || opportunity.status !== 'Open' || targetStage === opportunity.salesStage) return;
    setStageUpdating(true);
    try {
      const updated = await opportunityService.changeStage(opportunity.opportunityId, {
        targetStage,
      });
      setOpportunity(updated);
      toast.success('Stage updated', `Opportunity moved to ${updated.salesStage}.`);
    } catch (err) {
      toast.error('Cannot change stage', extractApiError(err));
    } finally {
      setStageUpdating(false);
    }
  };

  const handleDelete = async () => {
    if (!opportunity) return;
    setDeleting(true);
    try {
      await opportunityService.remove(opportunity.opportunityId);
      toast.success('Opportunity deleted', `${opportunity.name} has been deleted.`);
      navigate('/opportunities');
    } catch (err) {
      toast.error('Cannot delete opportunity', extractApiError(err));
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  const handleLogActivity = async (payload: LogRelatedActivityRequest) => {
    if (!opportunity) return;
    const created = await opportunityService.logActivity(opportunity.opportunityId, payload);
    setOpportunity((prev) =>
      prev ? { ...prev, activities: [created, ...prev.activities] } : prev
    );
    toast.success('Activity logged', 'Activity recorded on this opportunity.');
  };

  if (loading) return <LoadingState message="Loading opportunity details..." />;
  if (error || !opportunity) {
    return (
      <div className="space-y-4">
        <Link to="/opportunities" className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Opportunities
        </Link>
        <ErrorState title="Unable to load opportunity" message={error ?? 'Opportunity not found.'} onRetry={() => void load()} />
      </div>
    );
  }

  const isOpen = opportunity.status === 'Open';
  const currentStageIndex = OPPORTUNITY_STAGES.indexOf(opportunity.salesStage);
  const nextStage =
    currentStageIndex >= 0 && currentStageIndex < OPPORTUNITY_STAGES.length - 1
      ? OPPORTUNITY_STAGES[currentStageIndex + 1]
      : null;

  const quoteColumns: DataTableColumn<RelatedQuoteItem>[] = [
    {
      key: 'quoteNumber',
      header: 'Quote #',
      render: (q) => <span className="font-semibold text-slate-900">{q.quoteNumber}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (q) => <StatusBadge status={q.status} />,
    },
    {
      key: 'quoteDate',
      header: 'Quote Date',
      render: (q) => formatDate(q.quoteDate),
    },
    {
      key: 'expiryDate',
      header: 'Expiry Date',
      render: (q) => formatDate(q.expiryDate),
    },
    {
      key: 'totalAmount',
      header: 'Total',
      align: 'right',
      render: (q) => <span className="font-semibold text-slate-900 tabular-nums">{formatCurrency(q.totalAmount)}</span>,
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <Link to="/opportunities" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-600 mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Opportunities
        </Link>

        <PageHeader
          breadcrumb="Sales / Opportunity"
          title={opportunity.name}
          description={`Account: ${opportunity.accountName}${
            opportunity.primaryContactName ? ` · Primary Contact: ${opportunity.primaryContactName}` : ''
          }`}
          actions={
            <>
              {isOpen ? (
                <>
                  <Button
                    variant="secondary"
                    onClick={() => navigate(`/quotes/new?opportunityId=${opportunity.opportunityId}`)}
                  >
                    <FileText className="h-4 w-4" /> Create Quote
                  </Button>
                  <Button variant="secondary" onClick={() => setEditOpen(true)}>
                    <Edit2 className="h-4 w-4" /> Edit
                  </Button>
                  <Button onClick={() => setWinOpen(true)}>
                    <CheckCircle2 className="h-4 w-4" /> Mark Won
                  </Button>
                  <Button variant="danger" onClick={() => setLoseOpen(true)}>
                    <XCircle className="h-4 w-4" /> Mark Lost
                  </Button>
                </>
              ) : (
                <Button onClick={() => setReopenOpen(true)}>
                  <RotateCcw className="h-4 w-4" /> Reopen Opportunity
                </Button>
              )}
              <Button variant="ghost" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4 text-rose-600" />
              </Button>
            </>
          }
        />
      </div>

      {!isOpen && (
        <div
          className={`rounded-lg border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
            opportunity.status === 'Won'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              This opportunity is closed as <strong>{opportunity.status}</strong>
              {opportunity.closeReason ? ` — "${opportunity.closeReason}"` : ''}. Editing and stage changes are locked unless explicitly reopened.
            </span>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setReopenOpen(true)}>
            <RotateCcw className="h-3.5 w-3.5" /> Reopen
          </Button>
        </div>
      )}

      {/* Stage Progression Bar */}
      <Card>
        <CardHeader
          title="Sales Stage Progression"
          subtitle={
            isOpen
              ? 'Advance one stage forward at a time or return to an earlier stage.'
              : 'Stage progression is locked while the deal is closed.'
          }
          action={
            isOpen && nextStage ? (
              <Button size="sm" disabled={stageUpdating} onClick={() => void handleStageSelect(nextStage)}>
                {stageUpdating ? 'Updating...' : `Advance to ${nextStage}`}
              </Button>
            ) : (
              <StatusBadge status={opportunity.status} />
            )
          }
        />
        <CardContent className="p-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            {OPPORTUNITY_STAGES.map((stage, idx) => {
              const isCurrent = stage === opportunity.salesStage;
              const isCompleted = idx < currentStageIndex || opportunity.status === 'Won';
              const isSelectable =
                isOpen && !stageUpdating && stage !== opportunity.salesStage && idx <= currentStageIndex + 1;

              return (
                <button
                  key={stage}
                  type="button"
                  disabled={!isSelectable}
                  onClick={() => void handleStageSelect(stage)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-left transition-all ${
                    isCurrent
                      ? 'border-blue-600 bg-blue-50 text-blue-900 ring-1 ring-blue-600'
                      : isCompleted
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100/70'
                      : isSelectable
                      ? 'border-slate-300 bg-white text-slate-800 hover:border-blue-400 hover:bg-slate-50'
                      : 'border-slate-200 bg-slate-50 text-slate-400'
                  } ${isSelectable ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
                      Stage {idx + 1}
                    </div>
                    <div className="text-sm font-bold">{stage}</div>
                  </div>
                  <span
                    className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      isCurrent
                        ? 'bg-blue-600 text-white'
                        : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                    }`}
                  >
                    {isCompleted && !isCurrent ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                  </span>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Revenue and Probability Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">
                {opportunity.status === 'Won' ? 'Actual Revenue' : 'Estimated Revenue'}
              </div>
              <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                {formatCurrency(
                  opportunity.status === 'Won'
                    ? opportunity.actualRevenue ?? opportunity.estimatedRevenue
                    : opportunity.estimatedRevenue
                )}
              </div>
              {opportunity.status === 'Won' && opportunity.actualRevenue !== opportunity.estimatedRevenue && (
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Est: {formatCurrency(opportunity.estimatedRevenue)}
                </div>
              )}
            </div>
            <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700">
              <DollarSign className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Win Probability</div>
                <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {opportunity.probability}%
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
                <Percent className="h-5 w-5" />
              </div>
            </div>
            <div className="mt-2.5 h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  opportunity.status === 'Won'
                    ? 'bg-emerald-500'
                    : opportunity.status === 'Lost'
                    ? 'bg-rose-400'
                    : 'bg-indigo-600'
                }`}
                style={{ width: `${opportunity.probability}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">Weighted Revenue</div>
              <div className="text-xl font-bold text-blue-700 mt-1 tabular-nums">
                {formatCurrency(opportunity.weightedRevenue)}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Est. Revenue × {opportunity.probability}%
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
              <TrendingUp className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-500">
                {opportunity.actualCloseDate ? 'Actual Close Date' : 'Expected Close Date'}
              </div>
              <div className="text-lg font-bold text-slate-900 mt-1">
                {formatDate(opportunity.actualCloseDate ?? opportunity.expectedCloseDate)}
              </div>
              <div className="mt-1">
                <StatusBadge status={opportunity.status} />
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600">
              <Calendar className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 flex items-center gap-6">
        {(
          [
            { id: 'overview', label: 'Overview & Activities' },
            { id: 'history', label: `Stage History (${opportunity.stageHistory.length})` },
            { id: 'quotes', label: `Quotes (${opportunity.quotes.length})` },
          ] as { id: OpportunityTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <Card className="lg:col-span-1">
            <CardHeader title="Deal Details" />
            <CardContent className="p-5 space-y-4 text-sm">
              <div className="flex items-start gap-2.5">
                <Building2 className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500">Account</div>
                  <Link
                    to={`/accounts/${opportunity.accountId}`}
                    className="font-semibold text-blue-600 hover:underline"
                  >
                    {opportunity.accountName}
                  </Link>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <User className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500">Primary Contact</div>
                  {opportunity.primaryContactId ? (
                    <>
                      <Link
                        to={`/contacts/${opportunity.primaryContactId}`}
                        className="font-semibold text-blue-600 hover:underline"
                      >
                        {opportunity.primaryContactName}
                      </Link>
                      {opportunity.primaryContactEmail && (
                        <div className="text-xs text-slate-500">{opportunity.primaryContactEmail}</div>
                      )}
                      {opportunity.primaryContactPhone && (
                        <div className="text-xs text-slate-500">{opportunity.primaryContactPhone}</div>
                      )}
                    </>
                  ) : (
                    <span className="text-slate-500">Not assigned</span>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <FileText className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-slate-500">Description</div>
                  <p className="text-slate-700 mt-0.5 whitespace-pre-line">
                    {opportunity.description || 'No description provided.'}
                  </p>
                </div>
              </div>

              {opportunity.closeReason && (
                <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
                  <div className="text-xs font-semibold text-slate-600">
                    {opportunity.status === 'Lost' ? 'Loss Reason' : 'Close Notes'}
                  </div>
                  <p className="text-xs text-slate-700 mt-1">{opportunity.closeReason}</p>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 space-y-1">
                <div>Created: {formatDateTime(opportunity.createdAt)}</div>
                <div>Last Modified: {formatDateTime(opportunity.modifiedAt)}</div>
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-2">
            <RelatedActivitySection
              activities={opportunity.activities}
              subtitle="Calls, emails, meetings, tasks, and notes associated with this opportunity."
              onLogActivity={handleLogActivity}
            />
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <Card>
          <CardHeader
            title="Stage & Outcome History"
            subtitle="Complete audit trail of stage transitions, win/loss closures, and reopens."
          />
          <CardContent className="p-5">
            {opportunity.stageHistory.length === 0 ? (
              <p className="text-sm text-slate-500">No stage history recorded yet.</p>
            ) : (
              <div className="space-y-3">
                {opportunity.stageHistory.map((item) => (
                  <div
                    key={item.opportunityStageHistoryId}
                    className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        {item.fromStage ? (
                          <>
                            <StatusBadge status={item.fromStage} />
                            <span className="text-xs text-slate-400">→</span>
                          </>
                        ) : (
                          <span className="text-xs font-medium text-slate-500">Created in</span>
                        )}
                        <StatusBadge status={item.toStage} />
                        <span className="text-xs text-slate-400">·</span>
                        <StatusBadge status={item.toStatus} />
                      </div>
                      {item.reason && <p className="text-xs text-slate-700">{item.reason}</p>}
                    </div>

                    <div className="text-xs text-slate-500 sm:text-right shrink-0 space-y-0.5">
                      <div className="font-medium text-slate-800 tabular-nums">
                        {item.probability}% · {formatCurrency(item.estimatedRevenue)}
                      </div>
                      <div className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {formatDateTime(item.changedAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === 'quotes' && (
        <DataTable
          columns={quoteColumns}
          data={opportunity.quotes}
          rowKey={(q) => q.quoteId}
          emptyTitle="No quotes linked"
          emptyDescription="Quotes generated for this opportunity will appear here."
        />
      )}

      <OpportunityFormModal
        open={editOpen}
        opportunity={opportunity}
        onClose={() => setEditOpen(false)}
        onSaved={(saved) => {
          setOpportunity(saved);
          toast.success('Opportunity updated', `${saved.name} saved.`);
        }}
      />

      <WinOpportunityModal
        open={winOpen}
        opportunity={opportunity}
        onClose={() => setWinOpen(false)}
        onCompleted={(updated) => {
          setOpportunity(updated);
          toast.success('Deal won', `${updated.name} was marked Closed Won.`);
        }}
      />

      <LoseOpportunityModal
        open={loseOpen}
        opportunity={opportunity}
        onClose={() => setLoseOpen(false)}
        onCompleted={(updated) => {
          setOpportunity(updated);
          toast.info('Deal lost', `${updated.name} was marked Closed Lost.`);
        }}
      />

      <ReopenOpportunityModal
        open={reopenOpen}
        opportunity={opportunity}
        onClose={() => setReopenOpen(false)}
        onCompleted={(updated) => {
          setOpportunity(updated);
          toast.success('Opportunity reopened', `${updated.name} is back in ${updated.salesStage}.`);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete Opportunity"
        message={`Are you sure you want to delete "${opportunity.name}"? Opportunities referenced by quotes, qualified leads, or marked Won cannot be deleted.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
