using System.ComponentModel.DataAnnotations;
using SmartSales.Core.Enums;

namespace SmartSales.Core.DTOs;

public class SalesOrderListQueryDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? Search { get; set; }
    public SalesOrderStatus? Status { get; set; }
    public Guid? AccountId { get; set; }
    public Guid? QuoteId { get; set; }
    public string SortBy { get; set; } = "createdAt";
    public string SortDirection { get; set; } = "desc";

    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize is < 1 or > 200 ? 10 : PageSize;
}

public record SalesOrderSummaryDto(
    Guid SalesOrderId,
    string OrderNumber,
    Guid? QuoteId,
    string? QuoteNumber,
    Guid AccountId,
    string AccountName,
    Guid? ContactId,
    string? ContactName,
    string Currency,
    DateTime OrderDate,
    SalesOrderStatus Status,
    decimal Subtotal,
    decimal Discount,
    decimal Tax,
    decimal TotalAmount,
    int LineCount,
    int InvoiceCount,
    DateTime CreatedAt,
    DateTime ModifiedAt
);

public record SalesOrderLineDto(
    Guid SalesOrderDetailId,
    Guid ProductId,
    string ProductCodeSnapshot,
    string ProductNameSnapshot,
    string UnitSnapshot,
    decimal Quantity,
    decimal UnitPrice,
    decimal LineSubtotal,
    decimal Discount,
    decimal Tax,
    decimal LineTotal
);

public record SalesOrderDetailDto(
    Guid SalesOrderId,
    string OrderNumber,
    Guid? QuoteId,
    string? QuoteNumber,
    Guid AccountId,
    string AccountName,
    Guid? ContactId,
    string? ContactName,
    string? ContactEmail,
    string Currency,
    DateTime OrderDate,
    SalesOrderStatus Status,
    decimal Subtotal,
    decimal Discount,
    decimal Tax,
    decimal TotalAmount,
    string? Notes,
    DateTime CreatedAt,
    DateTime ModifiedAt,
    IReadOnlyList<SalesOrderLineDto> Lines,
    IReadOnlyList<RelatedInvoiceItemDto> Invoices
);

public record SalesOrderStatsDto(
    int TotalOrders,
    int DraftCount,
    int ConfirmedCount,
    int FulfilledCount,
    int CancelledCount,
    decimal TotalActiveOrderValue,
    decimal TotalFulfilledValue
);

public record EligibleQuoteForOrderDto(
    Guid QuoteId,
    string QuoteNumber,
    string AccountName,
    string? ContactName,
    string Currency,
    decimal TotalAmount,
    bool HasExistingOrder,
    string? ExistingOrderNumber
);

public class CreateOrderFromQuoteRequestDto
{
    [Required]
    public Guid QuoteId { get; set; }

    public DateTime? OrderDate { get; set; }

    [MaxLength(2000)]
    public string? Notes { get; set; }

    public bool AllowDuplicate { get; set; } = false;
}

public class InvoiceListQueryDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? Search { get; set; }
    public InvoiceStatus? Status { get; set; }
    public Guid? AccountId { get; set; }
    public Guid? SalesOrderId { get; set; }
    public bool? OverdueOnly { get; set; }
    public string SortBy { get; set; } = "createdAt";
    public string SortDirection { get; set; } = "desc";

    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize is < 1 or > 200 ? 10 : PageSize;
}

public record InvoiceSummaryDto(
    Guid InvoiceId,
    string InvoiceNumber,
    Guid SalesOrderId,
    string OrderNumber,
    Guid AccountId,
    string AccountName,
    Guid? ContactId,
    string? ContactName,
    string Currency,
    DateTime InvoiceDate,
    DateTime? DueDate,
    InvoiceStatus Status,
    bool IsPastDue,
    decimal Subtotal,
    decimal Discount,
    decimal Tax,
    decimal TotalAmount,
    decimal AmountPaid,
    decimal BalanceDue,
    int PaymentCount,
    DateTime CreatedAt,
    DateTime ModifiedAt
);

public record InvoiceLineDto(
    Guid InvoiceDetailId,
    Guid ProductId,
    string ProductCodeSnapshot,
    string ProductNameSnapshot,
    string UnitSnapshot,
    decimal Quantity,
    decimal UnitPrice,
    decimal LineSubtotal,
    decimal Discount,
    decimal Tax,
    decimal LineTotal
);

public record InvoicePaymentDto(
    Guid InvoicePaymentId,
    decimal Amount,
    DateTime PaymentDate,
    string PaymentMethod,
    string? ReferenceNumber,
    string? Notes,
    DateTime CreatedAt
);

public record InvoiceDetailDto(
    Guid InvoiceId,
    string InvoiceNumber,
    Guid SalesOrderId,
    string OrderNumber,
    Guid AccountId,
    string AccountName,
    Guid? ContactId,
    string? ContactName,
    string? ContactEmail,
    string Currency,
    DateTime InvoiceDate,
    DateTime? DueDate,
    InvoiceStatus Status,
    bool IsPastDue,
    decimal Subtotal,
    decimal Discount,
    decimal Tax,
    decimal TotalAmount,
    decimal AmountPaid,
    decimal BalanceDue,
    string? Notes,
    DateTime CreatedAt,
    DateTime ModifiedAt,
    IReadOnlyList<InvoiceLineDto> Lines,
    IReadOnlyList<InvoicePaymentDto> Payments
);

public record InvoiceStatsDto(
    int TotalInvoices,
    int DraftCount,
    int IssuedCount,
    int PartiallyPaidCount,
    int PaidCount,
    int OverdueCount,
    decimal TotalBilledAmount,
    decimal TotalCollectedAmount,
    decimal TotalOutstandingBalance
);

public record EligibleOrderForInvoiceDto(
    Guid SalesOrderId,
    string OrderNumber,
    string AccountName,
    SalesOrderStatus Status,
    string Currency,
    decimal TotalAmount,
    bool HasExistingInvoice,
    string? ExistingInvoiceNumber
);

public class CreateInvoiceFromOrderRequestDto
{
    [Required]
    public Guid SalesOrderId { get; set; }

    public DateTime? InvoiceDate { get; set; }

    public DateTime? DueDate { get; set; }

    [MaxLength(2000)]
    public string? Notes { get; set; }
}

public class UpdateInvoiceDraftRequestDto
{
    public DateTime? DueDate { get; set; }

    [MaxLength(2000)]
    public string? Notes { get; set; }
}

public class RecordInvoicePaymentRequestDto
{
    [Range(0.01, 999999999999)]
    public decimal Amount { get; set; }

    public DateTime? PaymentDate { get; set; }

    [Required]
    [MaxLength(60)]
    public string PaymentMethod { get; set; } = "Bank Transfer";

    [MaxLength(120)]
    public string? ReferenceNumber { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }
}
