import { apiClient } from './api';
import type {
  AccountReport,
  ActivityReport,
  ContactReport,
  DashboardMetrics,
  InvoiceReport,
  LeadReport,
  OpportunityReport,
  QuoteReport,
  ReportFilterParams,
  ReportKey,
  SalesRevenueReport,
} from '../types/report';

function cleanReportParams(params: ReportFilterParams) {
  return {
    fromDate: params.fromDate || undefined,
    toDate: params.toDate || undefined,
    status: params.status || undefined,
    salesStage: params.salesStage || undefined,
    leadSource: params.leadSource || undefined,
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 15,
  };
}

export const reportService = {
  dashboard: async (fromDate?: string, toDate?: string): Promise<DashboardMetrics> => {
    const res = await apiClient.get<DashboardMetrics>('/reports/dashboard', {
      params: {
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      },
    });
    return res.data;
  },

  leads: async (params: ReportFilterParams): Promise<LeadReport> => {
    const res = await apiClient.get<LeadReport>('/reports/leads', { params: cleanReportParams(params) });
    return res.data;
  },

  accounts: async (params: ReportFilterParams): Promise<AccountReport> => {
    const res = await apiClient.get<AccountReport>('/reports/accounts', { params: cleanReportParams(params) });
    return res.data;
  },

  contacts: async (params: ReportFilterParams): Promise<ContactReport> => {
    const res = await apiClient.get<ContactReport>('/reports/contacts', { params: cleanReportParams(params) });
    return res.data;
  },

  opportunities: async (params: ReportFilterParams): Promise<OpportunityReport> => {
    const res = await apiClient.get<OpportunityReport>('/reports/opportunities', { params: cleanReportParams(params) });
    return res.data;
  },

  salesRevenue: async (params: ReportFilterParams): Promise<SalesRevenueReport> => {
    const res = await apiClient.get<SalesRevenueReport>('/reports/sales-revenue', { params: cleanReportParams(params) });
    return res.data;
  },

  quotes: async (params: ReportFilterParams): Promise<QuoteReport> => {
    const res = await apiClient.get<QuoteReport>('/reports/quotes', { params: cleanReportParams(params) });
    return res.data;
  },

  invoices: async (params: ReportFilterParams): Promise<InvoiceReport> => {
    const res = await apiClient.get<InvoiceReport>('/reports/invoices', { params: cleanReportParams(params) });
    return res.data;
  },

  activities: async (params: ReportFilterParams): Promise<ActivityReport> => {
    const res = await apiClient.get<ActivityReport>('/reports/activities', { params: cleanReportParams(params) });
    return res.data;
  },

  exportCsv: async (reportType: ReportKey, params: ReportFilterParams): Promise<void> => {
    const res = await apiClient.get<Blob>(`/reports/${reportType}/export`, {
      params: cleanReportParams(params),
      responseType: 'blob',
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smartsales-${reportType}-report.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};
