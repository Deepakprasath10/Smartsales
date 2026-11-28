using SmartSales.Core.DTOs;

namespace SmartSales.Core.Interfaces;

public interface ISalesOrderService
{
    Task<PagedResultDto<SalesOrderSummaryDto>> GetPagedAsync(SalesOrderListQueryDto query, CancellationToken cancellationToken = default);
    Task<SalesOrderStatsDto> GetStatsAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<EligibleQuoteForOrderDto>> GetAcceptedQuotesForOrderAsync(CancellationToken cancellationToken = default);
    Task<SalesOrderDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<SalesOrderDetailDto> CreateFromQuoteAsync(CreateOrderFromQuoteRequestDto request, CancellationToken cancellationToken = default);
    Task<SalesOrderDetailDto> ConfirmAsync(Guid id, CancellationToken cancellationToken = default);
    Task<SalesOrderDetailDto> FulfillAsync(Guid id, CancellationToken cancellationToken = default);
    Task<SalesOrderDetailDto> CancelAsync(Guid id, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<(byte[] Content, string FileName)> GeneratePdfAsync(Guid id, CancellationToken cancellationToken = default);
}

public interface IInvoiceService
{
    Task<PagedResultDto<InvoiceSummaryDto>> GetPagedAsync(InvoiceListQueryDto query, CancellationToken cancellationToken = default);
    Task<InvoiceStatsDto> GetStatsAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<EligibleOrderForInvoiceDto>> GetEligibleOrdersAsync(CancellationToken cancellationToken = default);
    Task<InvoiceDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<InvoiceDetailDto> CreateFromOrderAsync(CreateInvoiceFromOrderRequestDto request, CancellationToken cancellationToken = default);
    Task<InvoiceDetailDto> UpdateDraftAsync(Guid id, UpdateInvoiceDraftRequestDto request, CancellationToken cancellationToken = default);
    Task<InvoiceDetailDto> IssueAsync(Guid id, CancellationToken cancellationToken = default);
    Task<InvoiceDetailDto> RecordPaymentAsync(Guid id, RecordInvoicePaymentRequestDto request, CancellationToken cancellationToken = default);
    Task<InvoiceDetailDto> MarkOverdueAsync(Guid id, CancellationToken cancellationToken = default);
    Task<InvoiceDetailDto> CancelAsync(Guid id, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<(byte[] Content, string FileName)> GeneratePdfAsync(Guid id, CancellationToken cancellationToken = default);
}
