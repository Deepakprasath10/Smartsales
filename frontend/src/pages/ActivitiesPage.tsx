import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Calendar,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Clock,
  Edit2,
  ExternalLink,
  History,
  List,
  Mail,
  Phone,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import {
  activityService,
  formatActivityStatusLabel,
  formatActivityTypeLabel,
  getRegardingEntityPath,
} from '../services/activityService';
import { useToast } from '../context/ToastContext';
import type {
  ActivityPriority,
  ActivityStatus,
  ActivityType,
  RegardingEntityType,
} from '../types/accountContact';
import {
  ACTIVITY_PRIORITIES,
  ACTIVITY_REGARDING_TYPES,
  ACTIVITY_STATUSES,
  ACTIVITY_TYPES,
  type ActivityOverview,
  type ActivityRecord,
  type ActivityScheduleBucket,
} from '../types/activity';
import { ActivityFormModal } from '../components/activities/ActivityFormModal';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { FilterPanel } from '../components/ui/FilterPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SearchBar } from '../components/ui/SearchBar';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

type ActivityTab = 'list' | 'focus' | 'timeline';

const TYPE_ICONS: Record<ActivityType, typeof CheckSquare> = {
  Task: CheckSquare,
  PhoneCall: Phone,
  Appointment: Calendar,
  Email: Mail,
};

function formatLocalDateTime(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function RelatedRecordLink({
  entityType,
  entityId,
  entityName,
}: {
  entityType: RegardingEntityType;
  entityId: string;
  entityName: string;
}) {
  const path = getRegardingEntityPath(entityType, entityId);
  if (!path) {
    return (
      <span className="text-xs text-slate-600">
        {entityType}: {entityName}
      </span>
    );
  }
  return (
    <Link
      to={path}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline"
    >
      <span className="text-slate-500 font-normal">{entityType}:</span>
      <span>{entityName}</span>
      <ExternalLink className="h-3 w-3 opacity-70" />
    </Link>
  );
}

export function ActivitiesPage() {
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<ActivityTab>('list');
  const [items, setItems] = useState<ActivityRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [overview, setOverview] = useState<ActivityOverview | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [activityType, setActivityType] = useState<ActivityType | ''>('');
  const [status, setStatus] = useState<ActivityStatus | ''>('');
  const [priority, setPriority] = useState<ActivityPriority | ''>('');
  const [regardingEntityType, setRegardingEntityType] = useState<RegardingEntityType | ''>('');
  const [scheduleBucket, setScheduleBucket] = useState<ActivityScheduleBucket>('all');
  const [sortBy, setSortBy] = useState('dueDate');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ActivityRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const effectivePageSize = activeTab === 'timeline' ? 50 : pageSize;
      const effectivePage = activeTab === 'timeline' ? 1 : page;
      const effectiveSortBy = activeTab === 'timeline' ? 'createdAt' : sortBy;
      const effectiveSortDir = activeTab === 'timeline' ? 'desc' : sortDirection;

      const [pagedRes, overviewRes] = await Promise.all([
        activityService.list({
          page: effectivePage,
          pageSize: effectivePageSize,
          search: debouncedSearch,
          activityType,
          status,
          priority,
          regardingEntityType,
          scheduleBucket,
          sortBy: effectiveSortBy,
          sortDirection: effectiveSortDir,
        }),
        activityService.overview(8),
      ]);

      setItems(pagedRes.items);
      setTotalCount(pagedRes.totalCount);
      setOverview(overviewRes);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [
    activeTab,
    page,
    pageSize,
    debouncedSearch,
    activityType,
    status,
    priority,
    regardingEntityType,
    scheduleBucket,
    sortBy,
    sortDirection,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const hasActiveFilters = Boolean(
    search ||
      activityType ||
      status ||
      priority ||
      regardingEntityType ||
      scheduleBucket !== 'all'
  );

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setActivityType('');
    setStatus('');
    setPriority('');
    setRegardingEntityType('');
    setScheduleBucket('all');
    setPage(1);
  };

  const handleComplete = async (act: ActivityRecord) => {
    setBusyId(act.activityId);
    try {
      await activityService.complete(act.activityId);
      toast.success('Activity completed', `"${act.subject}" marked Completed.`);
      await loadData();
    } catch (err) {
      toast.error('Unable to complete', extractApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusChange = async (act: ActivityRecord, nextStatus: ActivityStatus) => {
    setBusyId(act.activityId);
    try {
      await activityService.updateStatus(act.activityId, nextStatus);
      toast.success(
        'Status updated',
        `"${act.subject}" is now ${formatActivityStatusLabel(nextStatus)}.`
      );
      await loadData();
    } catch (err) {
      toast.error('Unable to update status', extractApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await activityService.remove(deleteTarget.activityId);
      toast.success('Activity deleted', `"${deleteTarget.subject}" was removed.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error('Cannot delete activity', extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<ActivityRecord>[] = [
    {
      key: 'subject',
      header: 'Activity',
      render: (act) => {
        const Icon = TYPE_ICONS[act.activityType] ?? CheckSquare;
        return (
          <div className="flex items-start gap-2.5">
            <div
              className={`p-1.5 rounded mt-0.5 shrink-0 ${
                act.isOverdue
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-slate-900">{act.subject}</span>
                {act.isOverdue && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 text-rose-700 border border-rose-200">
                    <AlertTriangle className="h-3 w-3" /> Overdue
                  </span>
                )}
              </div>
              {act.description && (
                <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">{act.description}</div>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: 'activityType',
      header: 'Type',
      render: (act) => (
        <span className="text-xs font-medium text-slate-700">
          {formatActivityTypeLabel(act.activityType)}
        </span>
      ),
    },
    {
      key: 'regarding',
      header: 'Related To',
      render: (act) => (
        <RelatedRecordLink
          entityType={act.regardingEntityType}
          entityId={act.regardingEntityId}
          entityName={act.regardingEntityName}
        />
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (act) => <StatusBadge status={act.priority} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (act) => <StatusBadge status={act.status} />,
    },
    {
      key: 'dueDate',
      header: 'Due (Local)',
      render: (act) => (
        <div className="text-xs">
          <div className={act.isOverdue ? 'font-semibold text-rose-700' : 'text-slate-700'}>
            {formatLocalDateTime(act.dueDate)}
          </div>
          {act.completedAt && (
            <div className="text-[11px] text-emerald-700 mt-0.5">
              Done: {formatLocalDateTime(act.completedAt)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (act) => {
        const isActive = act.status === 'Open' || act.status === 'InProgress';
        const isBusy = busyId === act.activityId;
        return (
          <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            {act.status === 'Open' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleStatusChange(act, 'InProgress')}
                className="p-1.5 text-slate-500 hover:text-indigo-600 rounded hover:bg-indigo-50 cursor-pointer disabled:opacity-40"
                title="Mark In Progress"
              >
                <Play className="h-4 w-4" />
              </button>
            )}
            {isActive && (
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleComplete(act)}
                className="p-1.5 text-slate-500 hover:text-emerald-600 rounded hover:bg-emerald-50 cursor-pointer disabled:opacity-40"
                title="Mark Completed"
              >
                <CheckCircle2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingActivity(act);
                setFormOpen(true);
              }}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
              title="Edit activity"
            >
              <Edit2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(act)}
              className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
              title="Delete activity"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        );
      },
    },
  ];

  const renderFocusCard = (act: ActivityRecord, variant: 'overdue' | 'upcoming' | 'history') => {
    const Icon = TYPE_ICONS[act.activityType] ?? CheckSquare;
    const isActive = act.status === 'Open' || act.status === 'InProgress';
    const isBusy = busyId === act.activityId;

    return (
      <div
        key={act.activityId}
        className={`p-3 rounded-lg border flex items-start justify-between gap-3 ${
          variant === 'overdue'
            ? 'border-rose-200 bg-rose-50/40'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <div
            className={`p-1.5 rounded mt-0.5 shrink-0 ${
              variant === 'overdue'
                ? 'bg-rose-100 text-rose-700'
                : variant === 'upcoming'
                ? 'bg-blue-50 text-blue-600'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            <Icon className="h-4 w-4" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-slate-900">{act.subject}</span>
              <StatusBadge status={act.priority} />
              <StatusBadge status={act.status} />
            </div>
            <RelatedRecordLink
              entityType={act.regardingEntityType}
              entityId={act.regardingEntityId}
              entityName={act.regardingEntityName}
            />
            <div className="text-[11px] text-slate-500 flex items-center gap-3 flex-wrap">
              <span>{formatActivityTypeLabel(act.activityType)}</span>
              {act.dueDate && (
                <span className={variant === 'overdue' ? 'text-rose-700 font-medium' : ''}>
                  Due: {formatLocalDateTime(act.dueDate)}
                </span>
              )}
              {act.completedAt && (
                <span className="text-emerald-700">
                  Completed: {formatLocalDateTime(act.completedAt)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isActive && (
            <Button
              size="sm"
              variant="secondary"
              disabled={isBusy}
              onClick={() => void handleComplete(act)}
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              Complete
            </Button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingActivity(act);
              setFormOpen(true);
            }}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
            title="Edit"
          >
            <Edit2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb="Workspace"
        title="Activities"
        description="Track tasks, phone calls, appointments, and emails with UTC scheduling and local time display."
        actions={
          <Button
            onClick={() => {
              setEditingActivity(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Activity
          </Button>
        }
      />

      {overview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => {
              setActiveTab('list');
              setScheduleBucket('overdue');
              setPage(1);
            }}
            className="text-left w-full cursor-pointer"
          >
            <Card className="hover:border-rose-300 transition-colors">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Overdue Tasks</div>
                  <div className="text-xl font-bold text-rose-700 mt-1 tabular-nums">
                    {overview.overdueCount}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Past due and still active</div>
                </div>
                <div className="p-2.5 rounded-lg bg-rose-50 text-rose-600">
                  <AlertTriangle className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('list');
              setScheduleBucket('upcoming');
              setPage(1);
            }}
            className="text-left w-full cursor-pointer"
          >
            <Card className="hover:border-blue-300 transition-colors">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Upcoming</div>
                  <div className="text-xl font-bold text-blue-700 mt-1 tabular-nums">
                    {overview.upcomingCount}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Scheduled future activities</div>
                </div>
                <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
                  <CalendarClock className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('list');
              setScheduleBucket('active');
              setPage(1);
            }}
            className="text-left w-full cursor-pointer"
          >
            <Card className="hover:border-indigo-300 transition-colors">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Active Queue</div>
                  <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                    {overview.openCount + overview.inProgressCount}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {overview.openCount} Open · {overview.inProgressCount} In Progress
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
                  <Clock className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('list');
              setScheduleBucket('history');
              setPage(1);
            }}
            className="text-left w-full cursor-pointer"
          >
            <Card className="hover:border-emerald-300 transition-colors">
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Completed</div>
                  <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
                    {overview.completedCount}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {overview.cancelledCount} cancelled · {overview.totalActivities} total
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          </button>
        </div>
      )}

      {/* View Switcher Tabs */}
      <div className="border-b border-slate-200 flex items-center gap-6">
        {(
          [
            { id: 'list', label: 'All Activities', icon: List },
            { id: 'focus', label: 'Overdue & Upcoming', icon: CalendarClock },
            { id: 'timeline', label: 'Activity Timeline', icon: History },
          ] as { id: ActivityTab; label: string; icon: typeof List }[]
        ).map((tab) => {
          const TabIcon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 pb-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <TabIcon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab !== 'focus' && (
        <FilterPanel
          hasActiveFilters={hasActiveFilters}
          onReset={resetFilters}
          searchSlot={
            <SearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search subject or notes..."
            />
          }
        >
          <select
            value={activityType}
            onChange={(e) => {
              setActivityType(e.target.value as ActivityType | '');
              setPage(1);
            }}
            aria-label="Filter by type"
            className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
          >
            <option value="">All Types</option>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as ActivityStatus | '');
              setPage(1);
            }}
            aria-label="Filter by status"
            className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
          >
            <option value="">All Statuses</option>
            {ACTIVITY_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            value={priority}
            onChange={(e) => {
              setPriority(e.target.value as ActivityPriority | '');
              setPage(1);
            }}
            aria-label="Filter by priority"
            className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
          >
            <option value="">All Priorities</option>
            {ACTIVITY_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={regardingEntityType}
            onChange={(e) => {
              setRegardingEntityType(e.target.value as RegardingEntityType | '');
              setPage(1);
            }}
            aria-label="Filter by related record type"
            className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
          >
            <option value="">All Related Records</option>
            {ACTIVITY_REGARDING_TYPES.map((rt) => (
              <option key={rt} value={rt}>
                {rt}
              </option>
            ))}
          </select>

          <select
            value={scheduleBucket}
            onChange={(e) => {
              setScheduleBucket(e.target.value as ActivityScheduleBucket);
              setPage(1);
            }}
            aria-label="Filter by schedule"
            className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
          >
            <option value="all">All Schedules</option>
            <option value="overdue">Overdue Only</option>
            <option value="upcoming">Upcoming Only</option>
            <option value="active">Open & In Progress</option>
            <option value="noduedate">No Due Date</option>
            <option value="history">Completed & Cancelled</option>
          </select>

          {activeTab === 'list' && (
            <select
              value={`${sortBy}:${sortDirection}`}
              onChange={(e) => {
                const [col, dir] = e.target.value.split(':');
                setSortBy(col);
                setSortDirection(dir as 'asc' | 'desc');
                setPage(1);
              }}
              aria-label="Sort activities"
              className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
            >
              <option value="dueDate:asc">Due Date (Earliest)</option>
              <option value="dueDate:desc">Due Date (Latest)</option>
              <option value="priority:desc">Priority (High–Low)</option>
              <option value="createdAt:desc">Newest Created</option>
              <option value="completedAt:desc">Recently Completed</option>
            </select>
          )}
        </FilterPanel>
      )}

      {activeTab === 'list' && (
        <>
          <DataTable
            columns={columns}
            data={items}
            rowKey={(act) => act.activityId}
            loading={loading}
            error={error}
            onRetry={() => void loadData()}
            onRowClick={(act) => {
              setEditingActivity(act);
              setFormOpen(true);
            }}
            emptyTitle="No activities found"
            emptyDescription="Create a task, phone call, appointment, or email to stay on top of follow-ups."
            emptyAction={
              <Button
                onClick={() => {
                  setEditingActivity(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> New Activity
              </Button>
            }
          />
          {!loading && !error && totalCount > 0 && (
            <Pagination
              page={page}
              pageSize={pageSize}
              totalCount={totalCount}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          )}
        </>
      )}

      {activeTab === 'focus' && (
        loading && !overview ? (
          <LoadingState message="Loading overdue and upcoming activities..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadData()} />
        ) : overview ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
              <Card>
                <CardHeader
                  title={`Overdue Tasks (${overview.overdueCount})`}
                  subtitle="Active tasks, calls, appointments, and emails past their due date."
                />
                <CardContent className="p-4 space-y-2.5">
                  {overview.overdueActivities.length === 0 ? (
                    <div className="text-xs text-slate-400 text-center py-6">
                      No overdue activities. You are all caught up!
                    </div>
                  ) : (
                    overview.overdueActivities.map((act) => renderFocusCard(act, 'overdue'))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader
                  title={`Upcoming Activities (${overview.upcomingCount})`}
                  subtitle="Scheduled future follow-ups ordered by earliest due date."
                />
                <CardContent className="p-4 space-y-2.5">
                  {overview.upcomingActivities.length === 0 ? (
                    <div className="text-xs text-slate-400 text-center py-6">
                      No upcoming scheduled activities. Schedule one to stay proactive.
                    </div>
                  ) : (
                    overview.upcomingActivities.map((act) => renderFocusCard(act, 'upcoming'))
                  )}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader
                title="Recent Activity History"
                subtitle="Latest completed and updated CRM activities across Leads, Accounts, Contacts, and Opportunities."
              />
              <CardContent className="p-4 space-y-2.5">
                {overview.recentHistory.length === 0 ? (
                  <div className="text-xs text-slate-400 text-center py-6">
                    No recent activity history recorded yet.
                  </div>
                ) : (
                  overview.recentHistory.map((act) => renderFocusCard(act, 'history'))
                )}
              </CardContent>
            </Card>
          </div>
        ) : null
      )}

      {activeTab === 'timeline' && (
        loading ? (
          <LoadingState message="Loading activity timeline..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadData()} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No timeline entries"
            description="Activities matching your filters will appear chronologically here."
          />
        ) : (
          <Card>
            <CardHeader
              title="Activity Timeline"
              subtitle="Chronological stream of CRM touchpoints displayed in your local timezone."
            />
            <CardContent className="p-5">
              <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
                {items.map((act) => {
                  const Icon = TYPE_ICONS[act.activityType] ?? CheckSquare;
                  const isActive = act.status === 'Open' || act.status === 'InProgress';
                  const isBusy = busyId === act.activityId;

                  return (
                    <div key={act.activityId} className="relative">
                      <span
                        className={`absolute -left-6 top-1 h-5 w-5 rounded-full border-2 border-white flex items-center justify-center ${
                          act.status === 'Completed'
                            ? 'bg-emerald-600 text-white'
                            : act.isOverdue
                            ? 'bg-rose-600 text-white'
                            : 'bg-blue-600 text-white'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                      </span>

                      <div
                        className={`border rounded-lg p-3.5 ${
                          act.isOverdue ? 'border-rose-200 bg-rose-50/30' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-slate-900">{act.subject}</span>
                            <StatusBadge status={act.status} />
                            <StatusBadge status={act.priority} />
                            {act.isOverdue && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-100 text-rose-700 border border-rose-200">
                                <AlertTriangle className="h-3 w-3" /> Overdue
                              </span>
                            )}
                            <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                              {formatActivityTypeLabel(act.activityType)}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {isActive && (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={isBusy}
                                onClick={() => void handleComplete(act)}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                Complete
                              </Button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingActivity(act);
                                setFormOpen(true);
                              }}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
                              title="Edit"
                            >
                              <Edit2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {act.description && (
                          <p className="text-xs text-slate-600 mt-1.5 whitespace-pre-line">{act.description}</p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <RelatedRecordLink
                            entityType={act.regardingEntityType}
                            entityId={act.regardingEntityId}
                            entityName={act.regardingEntityName}
                          />

                          <div className="flex items-center gap-3 text-[11px] text-slate-500 flex-wrap">
                            <span>Created: {formatLocalDateTime(act.createdAt)}</span>
                            {act.dueDate && (
                              <span className={act.isOverdue ? 'text-rose-700 font-semibold' : ''}>
                                Due: {formatLocalDateTime(act.dueDate)}
                              </span>
                            )}
                            {act.completedAt && (
                              <span className="text-emerald-700 font-medium">
                                Completed: {formatLocalDateTime(act.completedAt)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )
      )}

      <ActivityFormModal
        open={formOpen}
        activity={editingActivity}
        onClose={() => setFormOpen(false)}
        onSaved={async (saved, isEdit) => {
          toast.success(
            isEdit ? 'Activity updated' : 'Activity created',
            `"${saved.subject}" saved.`
          );
          await loadData();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Activity"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.subject}"? This removes it from active CRM timelines.`
            : ''
        }
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleDeleteConfirm()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
