using System.ComponentModel.DataAnnotations;
using SmartSales.Core.Enums;

namespace SmartSales.Core.DTOs;

public class QuoteListQueryDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? Search { get; set; }
    public QuoteStatus? Status { get; set; }
    public Guid? OpportunityId { get; set; }
    public Guid? AccountId { get; set; }
    public Guid? PriceListId { get; set; }
    public string SortBy { get; set; } = "createdAt";
    public string SortDirection { get; set; } = "desc";

    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize is < 1 or > 200 ? 10 : PageSize;
}

public record QuoteSummaryDto(
    Guid QuoteId,
    string QuoteNumber,
    Guid OpportunityId,
    string OpportunityName,
    Guid AccountId,
    string AccountName,
    Guid? ContactId,
    string? ContactName,
    Guid? PriceListId,
    string? PriceListName,
    string Currency,
    DateTime QuoteDate,
    DateTime? ExpiryDate,
    QuoteStatus Status,
    decimal Subtotal,
    decimal QuoteLevelDiscount,
    decimal LineDiscountsTotal,
    decimal Discount,
    decimal Tax,
    decimal TotalAmount,
    int LineCount,
    DateTime CreatedAt,
    DateTime ModifiedAt
);

public record QuoteDetailLineDto(
    Guid QuoteDetailId,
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

public record QuoteDetailDto(
    Guid QuoteId,
    string QuoteNumber,
    Guid OpportunityId,
    string OpportunityName,
    Guid AccountId,
    string AccountName,
    Guid? ContactId,
    string? ContactName,
    string? ContactEmail,
    Guid? PriceListId,
    string? PriceListName,
    string Currency,
    DateTime QuoteDate,
    DateTime? ExpiryDate,
    QuoteStatus Status,
    decimal Subtotal,
    decimal LineDiscountsTotal,
    decimal QuoteLevelDiscount,
    decimal Discount,
    decimal Tax,
    decimal LineTotalsSum,
    decimal TotalAmount,
    string? Notes,
    string? RejectionReason,
    DateTime CreatedAt,
    DateTime ModifiedAt,
    IReadOnlyList<QuoteDetailLineDto> Lines
);

public record QuoteStatsDto(
    int TotalQuotes,
    int DraftCount,
    int ActiveCount,
    int AcceptedCount,
    int RejectedOrExpiredCount,
    decimal TotalActiveValue,
    decimal TotalAcceptedValue
);

public class SaveQuoteLineRequestDto
{
    [Required]
    public Guid ProductId { get; set; }

    [Range(0.0001, 999999999)]
    public decimal Quantity { get; set; } = 1m;

    [Range(0, 999999999999)]
    public decimal? UnitPrice { get; set; }

    [Range(0, 999999999999)]
    public decimal Discount { get; set; }

    [Range(0, 999999999999)]
    public decimal Tax { get; set; }
}

public class SaveQuoteRequestDto
{
    [Required]
    public Guid OpportunityId { get; set; }

    [Required]
    public Guid AccountId { get; set; }

    public Guid? ContactId { get; set; }

    public Guid? PriceListId { get; set; }

    public DateTime? QuoteDate { get; set; }

    public DateTime? ExpiryDate { get; set; }

    [Range(0, 999999999999)]
    public decimal QuoteLevelDiscount { get; set; }

    [MaxLength(2000)]
    public string? Notes { get; set; }

    public List<SaveQuoteLineRequestDto>? Lines { get; set; }
}

public class QuoteStatusReasonRequestDto
{
    [MaxLength(500)]
    public string? Reason { get; set; }
}
