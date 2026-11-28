import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  CheckCircle2,
  Database,
  DollarSign,
  ExternalLink,
  Plus,
  RefreshCw,
  Server,
  Target,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { extractApiError, healthService, type HealthCheckResponse } from '../services/api';
import {
  activityService,
  formatActivityTypeLabel,
  getRegardingEntityPath,
} from '../services/activityService';
import { formatMoney } from '../services/catalogService';
import { reportService } from '../services/reportService';
import { useToast } from '../context/ToastContext';
import type { ActivityOverview, ActivityRecord } from '../types/activity';
import type { DashboardMetrics } from '../types/report';
import { ActivityFormModal } from '../components/activities/ActivityFormModal';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

const PIE_COLORS = ['#2563eb', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#64748b'];

function formatLocalDateTime(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function DashboardPage() {
  const toast = useToast();

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loadingMetrics, setLoadingMetrics] = useState(true);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  const [health, setHealth] = useState<HealthCheckResponse | null>(null);
  const [activityOverview, setActivityOverview] = useState<ActivityOverview | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [createActivityOpen, setCreateActivityOpen] = useState(false);

  const loadAll = useCallback(async () => {
    setLoadingMetrics(true);
    setMetricsError(null);
    try {
      const [metricsRes, healthRes, actRes] = await Promise.all([
        reportService.dashboard(fromDate, toDate),
        healthService.getStatus().catch(() => null),
        activityService.overview(5).catch(() => null),
      ]);
      setMetrics(metricsRes);
      setHealth(healthRes);
      setActivityOverview(actRes);
    } catch (err) {
      setMetricsError(extractApiError(err));
    } finally {
      setLoadingMetrics(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleCompleteActivity = async (act: ActivityRecord) => {
    setCompletingId(act.activityId);
    try {
      await activityService.complete(act.activityId);
      toast.success('Activity completed', `"${act.subject}" marked Completed.`);
      await loadAll();
    } catch (err) {
      toast.error('Could not complete activity', extractApiError(err));
    } finally {
      setCompletingId(null);
    }
  };

  const renderActivityRow = (act: ActivityRecord, isOverdueCard: boolean) => {
    const linkPath = getRegardingEntityPath(act.regardingEntityType, act.regardingEntityId);
    const busy = completingId === act.activityId;

    return (
      <div
        key={act.activityId}
        className={`p-3 rounded-lg border flex items-start justify-between gap-3 ${
          isOverdueCard ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200 bg-slate-50/40'
        }`}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-900">{act.subject}</span>
            <StatusBadge status={act.priority} />
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
              {formatActivityTypeLabel(act.activityType)}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs flex-wrap">
            {linkPath ? (
              <Link to={linkPath} className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium">
                {act.regardingEntityType}: {act.regardingEntityName}
                <ExternalLink className="h-3 w-3" />
              </Link>
            ) : (
              <span className="text-slate-600">
                {act.regardingEntityType}: {act.regardingEntityName}
              </span>
            )}
            <span className={isOverdueCard ? 'text-rose-700 font-semibold' : 'text-slate-500'}>
              Due: {formatLocalDateTime(act.dueDate)}
            </span>
          </div>
        </div>
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void handleCompleteActivity(act)}>
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          {busy ? 'Saving...' : 'Complete'}
        </Button>
      </div>
    );
  };

  const nonZeroLeadStatus = (metrics?.leadStatusDistribution ?? []).filter((d) => d.count > 0);
  const nonZeroWonLost = (metrics?.wonVsLostOpportunities ?? []).filter((d) => d.count > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb="Workspace"
        title="Sales Hub Dashboard"
        description="Real-time PostgreSQL pipeline, conversion, revenue distinction, and activity telemetry."
        actions={
          <>
            <Link to="/reports">
              <Button variant="secondary" size="sm">
                <BarChart3 className="h-3.5 w-3.5" /> Open Full Reports
              </Button>
            </Link>
            <Button size="sm" onClick={() => setCreateActivityOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> New Activity
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void loadAll()} disabled={loadingMetrics}>
              <RefreshCw className={`h-3.5 w-3.5 ${loadingMetrics ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </>
        }
      />

      {/* Date Range & System Status Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-slate-700">Date Filter:</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="Dashboard from date"
            className="border border-slate-300 rounded px-2.5 py-1 text-xs bg-white"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="Dashboard to date"
            className="border border-slate-300 rounded px-2.5 py-1 text-xs bg-white"
          />
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate('');
                setToDate('');
              }}
              className="text-blue-600 hover:underline font-medium px-2 cursor-pointer"
            >
              All Time
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Server className="h-3.5 w-3.5 text-blue-600" />
            API: {health ? <StatusBadge status={health.status} /> : 'Checking'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Database className="h-3.5 w-3.5 text-emerald-600" />
            PostgreSQL: {health ? <StatusBadge status={health.databaseStatus} /> : 'Checking'}
          </span>
        </div>
      </div>

      {loadingMetrics && !metrics ? (
        <LoadingState message="Computing live PostgreSQL analytics..." />
      ) : metricsError ? (
        <ErrorState title="Dashboard failed to load" message={metricsError} onRetry={() => void loadAll()} />
      ) : metrics ? (
        <>
          {/* 7 Required KPI Cards + Financial Distinction */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4 flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Total Leads</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{metrics.totalLeads}</div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Conversion Rate: <strong className="text-slate-800">{metrics.leadConversionRate}%</strong>
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-sky-50 text-sky-600">
                  <Users className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Qualified Leads</div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{metrics.qualifiedLeads}</div>
                  <Link to="/leads" className="text-[11px] text-blue-600 hover:underline mt-1 inline-block">
                    View Lead Pipeline
                  </Link>
                </div>
                <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                  <UserCheck className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Open Opportunities</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{metrics.openOpportunities}</div>
                  <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    Weighted: <strong className="text-blue-700">{formatMoney(metrics.weightedPipelineValue)}</strong>
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                  <Target className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Won Opportunities</div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{metrics.wonOpportunities}</div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {metrics.lostOpportunities} Lost · Total Opp Value {formatMoney(metrics.totalOpportunityValue)}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                  <Award className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Total Won Revenue</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                    {formatMoney(metrics.totalWonRevenue)}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    Sales Growth:{' '}
                    <strong className={metrics.salesGrowthPercent !== null && metrics.salesGrowthPercent !== undefined && metrics.salesGrowthPercent < 0 ? 'text-rose-700' : 'text-emerald-700'}>
                      {metrics.salesGrowthPercent !== null && metrics.salesGrowthPercent !== undefined
                        ? `${metrics.salesGrowthPercent > 0 ? '+' : ''}${metrics.salesGrowthPercent}%`
                        : metrics.currentPeriodWonRevenue > 0
                        ? 'New baseline'
                        : '0%'}
                    </strong>
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Invoiced vs Cash Collected</div>
                  <div className="text-lg font-bold text-slate-900 mt-1 tabular-nums">
                    {formatMoney(metrics.totalInvoicedRevenue)}
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-1 font-medium tabular-nums">
                    Cash Collected: {formatMoney(metrics.totalCashCollected)}
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-slate-100 text-slate-700">
                  <DollarSign className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Outstanding Invoice Balance</div>
                  <div className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                    {formatMoney(metrics.outstandingInvoiceBalance)}
                  </div>
                  <Link to="/invoices" className="text-[11px] text-blue-600 hover:underline mt-1 inline-block">
                    Manage Receivables
                  </Link>
                </div>
                <div className="p-2 rounded-lg bg-amber-50 text-amber-600">
                  <DollarSign className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-slate-500">Overdue Activities</div>
                  <div className="text-2xl font-bold text-rose-700 mt-1 tabular-nums">
                    {metrics.overdueActivities}
                  </div>
                  <Link to="/activities" className="text-[11px] text-blue-600 hover:underline mt-1 inline-block">
                    Review Activity Queue
                  </Link>
                </div>
                <div className="p-2 rounded-lg bg-rose-50 text-rose-600">
                  <AlertTriangle className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 6 Required Recharts Visualizations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* 1. Monthly Revenue (Won vs Invoiced vs Cash Collected) */}
            <Card>
              <CardHeader
                title="Monthly Revenue Comparison"
                subtitle="Distinguishes Won Opportunity Revenue, Invoiced Revenue, and Cash Collected"
              />
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.monthlyRevenue}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="monthLabel" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="wonRevenue" name="Won Revenue" fill="#2563eb" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="invoicedRevenue" name="Invoiced" fill="#6366f1" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="cashCollected" name="Cash Collected" fill="#10b981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* 2. Lead Status Distribution */}
            <Card>
              <CardHeader title="Lead Status Distribution" subtitle="Breakdown of leads across qualification lifecycle" />
              <CardContent>
                {nonZeroLeadStatus.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                    No leads in selected date range.
                  </div>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={nonZeroLeadStatus}
                          dataKey="count"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={86}
                          paddingAngle={3}
                        >
                          {nonZeroLeadStatus.map((entry, idx) => (
                            <Cell key={entry.label} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 3. Lead Source Distribution */}
            <Card>
              <CardHeader title="Lead Source Distribution" subtitle="Inbound & outbound acquisition channels" />
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.leadSourceDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Leads" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* 4. Opportunity Stage Distribution */}
            <Card>
              <CardHeader title="Opportunity Stage Distribution" subtitle="Open pipeline deals by sales stage" />
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={metrics.opportunityStageDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Open Deals" fill="#6366f1" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* 5. Won vs Lost Opportunities */}
            <Card>
              <CardHeader title="Won vs Lost Opportunities" subtitle="Closed opportunity outcome comparison" />
              <CardContent>
                {nonZeroWonLost.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                    No closed Won or Lost opportunities in selected date range.
                  </div>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={nonZeroWonLost}
                          dataKey="count"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          innerRadius={52}
                          outerRadius={86}
                          paddingAngle={4}
                        >
                          {nonZeroWonLost.map((entry) => (
                            <Cell
                              key={entry.label}
                              fill={entry.label === 'Won' ? '#10b981' : '#ef4444'}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 6. Monthly Opportunity Creation */}
            <Card>
              <CardHeader title="Monthly Opportunity Creation" subtitle="New deal count created per month" />
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={metrics.monthlyOpportunityCreation}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="monthLabel" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="createdCount"
                        name="Opportunities Created"
                        stroke="#2563eb"
                        fill="#bfdbfe"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}

      {/* Overdue & Upcoming Activities Integration */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <Card>
          <CardHeader
            title={`Overdue Activities (${activityOverview?.overdueCount ?? 0})`}
            subtitle="Tasks, calls, appointments, and emails past their due date"
            action={
              <Link to="/activities" className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <CardContent className="space-y-2.5">
            {!activityOverview || activityOverview.overdueActivities.length === 0 ? (
              <div className="text-xs text-slate-500 py-5 text-center">No overdue activities right now.</div>
            ) : (
              activityOverview.overdueActivities.map((act) => renderActivityRow(act, true))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader
            title={`Upcoming Activities (${activityOverview?.upcomingCount ?? 0})`}
            subtitle="Next scheduled CRM touchpoints in your local time"
            action={
              <Link to="/activities" className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline">
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <CardContent className="space-y-2.5">
            {!activityOverview || activityOverview.upcomingActivities.length === 0 ? (
              <div className="text-xs text-slate-500 py-5 text-center">No upcoming activities scheduled yet.</div>
            ) : (
              activityOverview.upcomingActivities.map((act) => renderActivityRow(act, false))
            )}
          </CardContent>
        </Card>
      </div>

      <ActivityFormModal
        open={createActivityOpen}
        onClose={() => setCreateActivityOpen(false)}
        onSaved={async (saved) => {
          toast.success('Activity scheduled', `"${saved.subject}" added.`);
          await loadAll();
        }}
      />
    </div>
  );
}
