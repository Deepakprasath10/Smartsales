import { useCallback, useEffect, useState } from 'react';
import {
  Activity as ActivityIcon,
  Building2,
  Download,
  FileText,
  Receipt,
  RefreshCw,
  Target,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { extractApiError } from '../services/api';
import { formatMoney } from '../services/catalogService';
import { reportService } from '../services/reportService';
import { useToast } from '../context/ToastContext';
import type {
  AccountReport,
  AccountReportRow,
  AccountSalesRevenueRow,
  ActivityReport,
  ActivityReportRow,
  ContactReport,
  ContactReportRow,
  InvoiceReport,
  InvoiceReportRow,
  LeadReport,
  LeadReportRow,
  OpportunityReport,
  OpportunityReportRow,
  QuoteReport,
  QuoteReportRow,
  ReportKey,
  SalesRevenueReport,
} from '../types/report';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { FilterPanel } from '../components/ui/FilterPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

const REPORT_TABS: { key: ReportKey; label: string; icon: typeof TrendingUp }[] = [
  { key: 'sales-revenue', label: 'Sales Revenue', icon: TrendingUp },
  { key: 'leads', label: 'Leads', icon: Users },
  { key: 'accounts', label: 'Accounts', icon: Building2 },
  { key: 'contacts', label: 'Contacts', icon: UserCheck },
  { key: 'opportunities', label: 'Opportunities', icon: Target },
  { key: 'quotes', label: 'Quotes', icon: FileText },
  { key: 'invoices', label: 'Invoices', icon: Receipt },
  { key: 'activities', label: 'Activities', icon: ActivityIcon },
];

const LEAD_STATUSES = ['New', 'Contacted', 'Qualified', 'Disqualified'];
const LEAD_SOURCES = ['Website', 'Referral', 'Advertisement', 'SocialMedia', 'ColdCall', 'Other'];
const OPP_STAGES = ['Qualify', 'Develop', 'Propose', 'Close'];
const OPP_STATUSES = ['Open', 'Won', 'Lost'];
const QUOTE_STATUSES = ['Draft', 'Active', 'Accepted', 'Rejected', 'Expired', 'Cancelled'];
const INVOICE_STATUSES = ['Draft', 'Issued', 'PartiallyPaid', 'Paid', 'Overdue', 'Cancelled'];
const ACTIVITY_STATUSES = ['Open', 'InProgress', 'Completed', 'Cancelled'];

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function MetricCard({ label, value, subtext }: { label: string; value: string | number; subtext?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs font-medium text-slate-500">{label}</div>
        <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">{value}</div>
        {subtext && <div className="text-[11px] text-slate-500 mt-0.5">{subtext}</div>}
      </CardContent>
    </Card>
  );
}

export function ReportsPage() {
  const toast = useToast();

  const [activeReport, setActiveReport] = useState<ReportKey>('sales-revenue');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [status, setStatus] = useState('');
  const [salesStage, setSalesStage] = useState('');
  const [leadSource, setLeadSource] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [salesRevReport, setSalesRevReport] = useState<SalesRevenueReport | null>(null);
  const [leadReport, setLeadReport] = useState<LeadReport | null>(null);
  const [accountReport, setAccountReport] = useState<AccountReport | null>(null);
  const [contactReport, setContactReport] = useState<ContactReport | null>(null);
  const [oppReport, setOppReport] = useState<OpportunityReport | null>(null);
  const [quoteReport, setQuoteReport] = useState<QuoteReport | null>(null);
  const [invoiceReport, setInvoiceReport] = useState<InvoiceReport | null>(null);
  const [activityReport, setActivityReport] = useState<ActivityReport | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = { fromDate, toDate, status, salesStage, leadSource, page, pageSize };

    try {
      switch (activeReport) {
        case 'sales-revenue':
          setSalesRevReport(await reportService.salesRevenue(params));
          break;
        case 'leads':
          setLeadReport(await reportService.leads(params));
          break;
        case 'accounts':
          setAccountReport(await reportService.accounts(params));
          break;
        case 'contacts':
          setContactReport(await reportService.contacts(params));
          break;
        case 'opportunities':
          setOppReport(await reportService.opportunities(params));
          break;
        case 'quotes':
          setQuoteReport(await reportService.quotes(params));
          break;
        case 'invoices':
          setInvoiceReport(await reportService.invoices(params));
          break;
        case 'activities':
          setActivityReport(await reportService.activities(params));
          break;
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [activeReport, fromDate, toDate, status, salesStage, leadSource, page, pageSize]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const switchReport = (key: ReportKey) => {
    setActiveReport(key);
    setStatus('');
    setSalesStage('');
    setLeadSource('');
    setPage(1);
  };

  const resetFilters = () => {
    setFromDate('');
    setToDate('');
    setStatus('');
    setSalesStage('');
    setLeadSource('');
    setPage(1);
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await reportService.exportCsv(activeReport, {
        fromDate,
        toDate,
        status,
        salesStage,
        leadSource,
      });
      toast.success('CSV exported', `Downloaded filtered ${activeReport} report.`);
    } catch (err) {
      toast.error('Export failed', extractApiError(err));
    } finally {
      setExporting(false);
    }
  };

  const statusOptions = (() => {
    switch (activeReport) {
      case 'leads':
        return LEAD_STATUSES;
      case 'accounts':
      case 'contacts':
        return ['Active', 'Inactive'];
      case 'opportunities':
        return OPP_STATUSES;
      case 'quotes':
        return QUOTE_STATUSES;
      case 'invoices':
        return INVOICE_STATUSES;
      case 'activities':
        return ACTIVITY_STATUSES;
      default:
        return [];
    }
  })();

  const hasFilters = Boolean(fromDate || toDate || status || salesStage || leadSource);

  const salesRevCols: DataTableColumn<AccountSalesRevenueRow>[] = [
    { key: 'accountName', header: 'Account', render: (r) => <span className="font-semibold text-slate-900">{r.accountName}</span> },
    { key: 'wonRevenue', header: 'Won Revenue', align: 'right', render: (r) => <span className="tabular-nums font-medium">{formatMoney(r.wonRevenue)}</span> },
    { key: 'orderedRevenue', header: 'Ordered', align: 'right', render: (r) => <span className="tabular-nums">{formatMoney(r.orderedRevenue)}</span> },
    { key: 'invoicedRevenue', header: 'Invoiced', align: 'right', render: (r) => <span className="tabular-nums text-indigo-700 font-medium">{formatMoney(r.invoicedRevenue)}</span> },
    { key: 'cashCollected', header: 'Cash Collected', align: 'right', render: (r) => <span className="tabular-nums text-emerald-700 font-semibold">{formatMoney(r.cashCollected)}</span> },
    { key: 'outstandingBalance', header: 'Outstanding', align: 'right', render: (r) => <span className="tabular-nums text-amber-700 font-semibold">{formatMoney(r.outstandingBalance)}</span> },
  ];

  const leadCols: DataTableColumn<LeadReportRow>[] = [
    { key: 'fullName', header: 'Lead', render: (r) => <span className="font-semibold text-slate-900">{r.fullName}</span> },
    { key: 'companyName', header: 'Company', render: (r) => r.companyName || '—' },
    { key: 'leadSource', header: 'Source', render: (r) => r.leadSource },
    { key: 'rating', header: 'Rating', render: (r) => <StatusBadge status={r.rating} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'estimatedBudget', header: 'Budget', align: 'right', render: (r) => <span className="tabular-nums">{formatMoney(r.estimatedBudget)}</span> },
    { key: 'createdAt', header: 'Created', render: (r) => <span className="text-xs text-slate-600">{formatDate(r.createdAt)}</span> },
  ];

  const accountCols: DataTableColumn<AccountReportRow>[] = [
    { key: 'accountName', header: 'Account', render: (r) => <span className="font-semibold text-slate-900">{r.accountName}</span> },
    { key: 'industry', header: 'Industry', render: (r) => r.industry || '—' },
    { key: 'isActive', header: 'Status', render: (r) => <StatusBadge status={r.isActive ? 'Active' : 'Inactive'} /> },
    { key: 'contactCount', header: 'Contacts', align: 'center', render: (r) => r.contactCount },
    { key: 'opportunityCount', header: 'Opps', align: 'center', render: (r) => r.opportunityCount },
    { key: 'invoicedRevenue', header: 'Invoiced', align: 'right', render: (r) => <span className="tabular-nums">{formatMoney(r.invoicedRevenue)}</span> },
    { key: 'outstandingBalance', header: 'Outstanding', align: 'right', render: (r) => <span className="tabular-nums font-semibold">{formatMoney(r.outstandingBalance)}</span> },
  ];

  const contactCols: DataTableColumn<ContactReportRow>[] = [
    { key: 'fullName', header: 'Contact', render: (r) => <span className="font-semibold text-slate-900">{r.fullName}</span> },
    { key: 'accountName', header: 'Account', render: (r) => r.accountName },
    { key: 'jobTitle', header: 'Job Title', render: (r) => r.jobTitle || '—' },
    { key: 'email', header: 'Email', render: (r) => r.email || '—' },
    { key: 'isActive', header: 'Status', render: (r) => <StatusBadge status={r.isActive ? 'Active' : 'Inactive'} /> },
    { key: 'linkedOpportunitiesCount', header: 'Primary Opps', align: 'center', render: (r) => r.linkedOpportunitiesCount },
  ];

  const oppCols: DataTableColumn<OpportunityReportRow>[] = [
    { key: 'name', header: 'Opportunity', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: 'accountName', header: 'Account', render: (r) => r.accountName },
    { key: 'salesStage', header: 'Stage', render: (r) => <StatusBadge status={r.salesStage} /> },
    { key: 'status', header: 'Outcome', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'estimatedRevenue', header: 'Est. Rev.', align: 'right', render: (r) => <span className="tabular-nums">{formatMoney(r.estimatedRevenue)}</span> },
    { key: 'probability', header: 'Prob.', align: 'right', render: (r) => `${r.probability}%` },
    { key: 'weightedRevenue', header: 'Weighted', align: 'right', render: (r) => <span className="tabular-nums font-semibold text-blue-700">{formatMoney(r.weightedRevenue)}</span> },
  ];

  const quoteCols: DataTableColumn<QuoteReportRow>[] = [
    { key: 'quoteNumber', header: 'Quote #', render: (r) => <span className="font-mono font-semibold text-slate-900">{r.quoteNumber}</span> },
    { key: 'accountName', header: 'Account', render: (r) => r.accountName },
    { key: 'opportunityName', header: 'Opportunity', render: (r) => r.opportunityName },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'discount', header: 'Discount', align: 'right', render: (r) => <span className="tabular-nums text-rose-700">-{formatMoney(r.discount, r.currency)}</span> },
    { key: 'tax', header: 'Tax', align: 'right', render: (r) => <span className="tabular-nums">+{formatMoney(r.tax, r.currency)}</span> },
    { key: 'totalAmount', header: 'Total', align: 'right', render: (r) => <span className="tabular-nums font-bold">{formatMoney(r.totalAmount, r.currency)}</span> },
  ];

  const invoiceCols: DataTableColumn<InvoiceReportRow>[] = [
    { key: 'invoiceNumber', header: 'Invoice #', render: (r) => <span className="font-mono font-semibold text-slate-900">{r.invoiceNumber}</span> },
    { key: 'orderNumber', header: 'Order #', render: (r) => <span className="font-mono text-xs">{r.orderNumber}</span> },
    { key: 'accountName', header: 'Account', render: (r) => r.accountName },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'totalAmount', header: 'Total', align: 'right', render: (r) => <span className="tabular-nums">{formatMoney(r.totalAmount, r.currency)}</span> },
    { key: 'amountPaid', header: 'Paid', align: 'right', render: (r) => <span className="tabular-nums text-emerald-700">{formatMoney(r.amountPaid, r.currency)}</span> },
    { key: 'balanceDue', header: 'Balance Due', align: 'right', render: (r) => <span className="tabular-nums font-bold">{formatMoney(r.balanceDue, r.currency)}</span> },
  ];

  const activityCols: DataTableColumn<ActivityReportRow>[] = [
    { key: 'subject', header: 'Subject', render: (r) => <span className="font-semibold text-slate-900">{r.subject}</span> },
    { key: 'activityType', header: 'Type', render: (r) => (r.activityType === 'PhoneCall' ? 'Phone Call' : r.activityType) },
    { key: 'priority', header: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    { key: 'regardingEntityType', header: 'Related Type', render: (r) => r.regardingEntityType },
    { key: 'dueDate', header: 'Due Date', render: (r) => <span className={r.isOverdue ? 'text-rose-700 font-semibold text-xs' : 'text-xs text-slate-600'}>{formatDate(r.dueDate)}</span> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb="Insights"
        title="CRM & Revenue Reports"
        description="Server-aggregated PostgreSQL analytics across Leads, Accounts, Contacts, Opportunities, Quotes, Invoices, Revenue, and Activities."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => void loadReport()} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button size="sm" onClick={() => void handleExportCsv()} disabled={exporting || loading}>
              <Download className="h-3.5 w-3.5" />
              {exporting ? 'Exporting...' : 'Export CSV'}
            </Button>
          </>
        }
      />

      {/* 8 Report Tabs */}
      <div className="border-b border-slate-200 flex items-center gap-4 overflow-x-auto pb-0.5">
        {REPORT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeReport === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => switchReport(tab.key)}
              className={`inline-flex items-center gap-1.5 pb-2.5 px-1 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <FilterPanel hasActiveFilters={hasFilters} onReset={resetFilters}>
        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-slate-500">From:</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            aria-label="Report from date"
            className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
          />
          <span className="text-slate-500">To:</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            aria-label="Report to date"
            className="border border-slate-300 rounded px-2 py-1 text-xs bg-white"
          />
        </div>

        {statusOptions.length > 0 && (
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
          >
            <option value="">All Statuses</option>
            {statusOptions.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        )}

        {activeReport === 'opportunities' && (
          <select
            value={salesStage}
            onChange={(e) => {
              setSalesStage(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by sales stage"
            className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
          >
            <option value="">All Sales Stages</option>
            {OPP_STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        )}

        {activeReport === 'leads' && (
          <select
            value={leadSource}
            onChange={(e) => {
              setLeadSource(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by lead source"
            className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
          >
            <option value="">All Lead Sources</option>
            {LEAD_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>
        )}
      </FilterPanel>

      {loading ? (
        <LoadingState message={`Loading ${activeReport} report from PostgreSQL...`} />
      ) : error ? (
        <ErrorState title="Report query failed" message={error} onRetry={() => void loadReport()} />
      ) : (
        <>
          {activeReport === 'sales-revenue' && salesRevReport && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <MetricCard label="Won Revenue" value={formatMoney(salesRevReport.wonRevenue)} subtext="Closed Won deals" />
                <MetricCard label="Ordered Revenue" value={formatMoney(salesRevReport.orderedRevenue)} subtext="Non-cancelled orders" />
                <MetricCard label="Invoiced Revenue" value={formatMoney(salesRevReport.invoicedRevenue)} subtext="Issued & billed invoices" />
                <MetricCard label="Cash Collected" value={formatMoney(salesRevReport.cashCollected)} subtext="Recorded invoice payments" />
                <MetricCard label="Outstanding Balance" value={formatMoney(salesRevReport.outstandingInvoiceBalance)} subtext="Receivables remaining" />
              </div>

              <Card>
                <CardHeader
                  title="Monthly Revenue Recognition & Collections"
                  subtitle={`Sales Growth: ${
                    salesRevReport.salesGrowthPercent !== null && salesRevReport.salesGrowthPercent !== undefined
                      ? `${salesRevReport.salesGrowthPercent > 0 ? '+' : ''}${salesRevReport.salesGrowthPercent}%`
                      : 'No prior-period baseline'
                  } (Current Period Won: ${formatMoney(salesRevReport.currentPeriodWonRevenue)} vs Prior: ${formatMoney(salesRevReport.previousPeriodWonRevenue)})`}
                />
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={salesRevReport.monthlyBreakdown}>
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

              <DataTable columns={salesRevCols} data={salesRevReport.accountBreakdown.items} rowKey={(r) => r.accountId} />
              {salesRevReport.accountBreakdown.totalCount > 0 && (
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  totalCount={salesRevReport.accountBreakdown.totalCount}
                  onPageChange={setPage}
                  onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
                />
              )}
            </div>
          )}

          {activeReport === 'leads' && leadReport && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard label="Total Leads" value={leadReport.totalLeads} />
                <MetricCard label="Qualified Leads" value={leadReport.qualifiedLeads} subtext={`${leadReport.disqualifiedLeads} disqualified`} />
                <MetricCard label="Lead Conversion Rate" value={`${leadReport.leadConversionRate}%`} />
                <MetricCard label="Total Estimated Budget" value={formatMoney(leadReport.totalEstimatedBudget)} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <Card>
                  <CardHeader title="Leads by Status" />
                  <CardContent>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={leadReport.byStatus}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="count" name="Leads" fill="#2563eb" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader title="Leads by Source" />
                  <CardContent>
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={leadReport.bySource}>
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
              </div>

              <DataTable columns={leadCols} data={leadReport.rows.items} rowKey={(r) => r.leadId} />
              {leadReport.rows.totalCount > 0 && (
                <Pagination page={page} pageSize={pageSize} totalCount={leadReport.rows.totalCount} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
              )}
            </div>
          )}

          {activeReport === 'accounts' && accountReport && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard label="Total Accounts" value={accountReport.totalAccounts} />
                <MetricCard label="Active / Inactive" value={`${accountReport.activeAccounts} / ${accountReport.inactiveAccounts}`} />
                <MetricCard label="Total Invoiced Revenue" value={formatMoney(accountReport.totalInvoicedRevenue)} />
                <MetricCard label="Outstanding Balance" value={formatMoney(accountReport.totalOutstandingBalance)} />
              </div>
              <DataTable columns={accountCols} data={accountReport.rows.items} rowKey={(r) => r.accountId} />
              {accountReport.rows.totalCount > 0 && (
                <Pagination page={page} pageSize={pageSize} totalCount={accountReport.rows.totalCount} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
              )}
            </div>
          )}

          {activeReport === 'contacts' && contactReport && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard label="Total Contacts" value={contactReport.totalContacts} />
                <MetricCard label="Active Contacts" value={contactReport.activeContacts} />
                <MetricCard label="Inactive Contacts" value={contactReport.inactiveContacts} />
                <MetricCard label="Accounts Represented" value={contactReport.distinctAccountsCount} />
              </div>
              <DataTable columns={contactCols} data={contactReport.rows.items} rowKey={(r) => r.contactId} />
              {contactReport.rows.totalCount > 0 && (
                <Pagination page={page} pageSize={pageSize} totalCount={contactReport.rows.totalCount} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
              )}
            </div>
          )}

          {activeReport === 'opportunities' && oppReport && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard label="Total Opportunities" value={oppReport.totalOpportunities} subtext={`${oppReport.openCount} Open · Win Rate ${oppReport.winRatePercent}%`} />
                <MetricCard label="Total Opportunity Value" value={formatMoney(oppReport.totalOpportunityValue)} />
                <MetricCard label="Weighted Pipeline Value" value={formatMoney(oppReport.weightedPipelineValue)} />
                <MetricCard label="Total Won Revenue" value={formatMoney(oppReport.totalWonRevenue)} subtext={`${oppReport.wonCount} Won / ${oppReport.lostCount} Lost`} />
              </div>

              <Card>
                <CardHeader title="Pipeline Breakdown by Sales Stage" />
                <CardContent>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={oppReport.byStage}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 11 }} />
                        <Bar dataKey="count" name="Deals" fill="#6366f1" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <DataTable columns={oppCols} data={oppReport.rows.items} rowKey={(r) => r.opportunityId} />
              {oppReport.rows.totalCount > 0 && (
                <Pagination page={page} pageSize={pageSize} totalCount={oppReport.rows.totalCount} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
              )}
            </div>
          )}

          {activeReport === 'quotes' && quoteReport && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard label="Total Quotes" value={quoteReport.totalQuotes} subtext={`${quoteReport.draftCount} Draft · ${quoteReport.activeCount} Active`} />
                <MetricCard label="Accepted Quotes" value={quoteReport.acceptedCount} />
                <MetricCard label="Acceptance Rate" value={`${quoteReport.acceptanceRatePercent}%`} />
                <MetricCard label="Accepted Quote Value" value={formatMoney(quoteReport.acceptedValue)} />
              </div>
              <DataTable columns={quoteCols} data={quoteReport.rows.items} rowKey={(r) => r.quoteId} />
              {quoteReport.rows.totalCount > 0 && (
                <Pagination page={page} pageSize={pageSize} totalCount={quoteReport.rows.totalCount} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
              )}
            </div>
          )}

          {activeReport === 'invoices' && invoiceReport && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard label="Total Invoices" value={invoiceReport.totalInvoices} subtext={`${invoiceReport.paidCount} Paid · ${invoiceReport.overdueCount} Overdue`} />
                <MetricCard label="Total Invoiced Revenue" value={formatMoney(invoiceReport.totalInvoicedRevenue)} />
                <MetricCard label="Cash Collected" value={formatMoney(invoiceReport.totalCashCollected)} />
                <MetricCard label="Outstanding Balance" value={formatMoney(invoiceReport.outstandingInvoiceBalance)} />
              </div>
              <DataTable columns={invoiceCols} data={invoiceReport.rows.items} rowKey={(r) => r.invoiceId} />
              {invoiceReport.rows.totalCount > 0 && (
                <Pagination page={page} pageSize={pageSize} totalCount={invoiceReport.rows.totalCount} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
              )}
            </div>
          )}

          {activeReport === 'activities' && activityReport && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard label="Total Activities" value={activityReport.totalActivities} />
                <MetricCard label="Open / In Progress" value={activityReport.openCount + activityReport.inProgressCount} />
                <MetricCard label="Overdue Activities" value={activityReport.overdueCount} />
                <MetricCard label="Completion Rate" value={`${activityReport.completionRatePercent}%`} subtext={`${activityReport.completedCount} completed`} />
              </div>
              <DataTable columns={activityCols} data={activityReport.rows.items} rowKey={(r) => r.activityId} />
              {activityReport.rows.totalCount > 0 && (
                <Pagination page={page} pageSize={pageSize} totalCount={activityReport.rows.totalCount} onPageChange={setPage} onPageSizeChange={(s) => { setPageSize(s); setPage(1); }} />
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
