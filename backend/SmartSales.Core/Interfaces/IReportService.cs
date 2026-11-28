using SmartSales.Core.DTOs;

namespace SmartSales.Core.Interfaces;

public interface IReportService
{
    Task<DashboardMetricsDto> GetDashboardAsync(DateTime? fromDate, DateTime? toDate, CancellationToken cancellationToken = default);
    Task<LeadReportDto> GetLeadReportAsync(ReportFilterQueryDto query, CancellationToken cancellationToken = default);
    Task<AccountReportDto> GetAccountReportAsync(ReportFilterQueryDto query, CancellationToken cancellationToken = default);
    Task<ContactReportDto> GetContactReportAsync(ReportFilterQueryDto query, CancellationToken cancellationToken = default);
    Task<OpportunityReportDto> GetOpportunityReportAsync(ReportFilterQueryDto query, CancellationToken cancellationToken = default);
    Task<SalesRevenueReportDto> GetSalesRevenueReportAsync(ReportFilterQueryDto query, CancellationToken cancellationToken = default);
    Task<QuoteReportDto> GetQuoteReportAsync(ReportFilterQueryDto query, CancellationToken cancellationToken = default);
    Task<InvoiceReportDto> GetInvoiceReportAsync(ReportFilterQueryDto query, CancellationToken cancellationToken = default);
    Task<ActivityReportDto> GetActivityReportAsync(ReportFilterQueryDto query, CancellationToken cancellationToken = default);
    Task<(byte[] Content, string FileName)> ExportCsvAsync(string reportType, ReportFilterQueryDto query, CancellationToken cancellationToken = default);
}
