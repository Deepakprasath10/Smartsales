using System.ComponentModel.DataAnnotations;
using SmartSales.Core.Enums;

namespace SmartSales.Core.DTOs;

public class AccountListQueryDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? Search { get; set; }
    public string? Industry { get; set; }
    public bool? IsActive { get; set; }
    public string SortBy { get; set; } = "createdAt";
    public string SortDirection { get; set; } = "desc";

    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize is < 1 or > 100 ? 10 : PageSize;
}

public record AccountSummaryDto(
    Guid AccountId,
    string AccountName,
    string? Industry,
    string? Website,
    string? Phone,
    string? Email,
    string? Address,
    bool IsActive,
    int ContactCount,
    int OpenOpportunityCount,
    decimal TotalInvoicedRevenue,
    DateTime CreatedAt,
    DateTime ModifiedAt
);

public record AccountStatsDto(
    int TotalAccounts,
    int ActiveAccounts,
    int InactiveAccounts,
    int TotalLinkedContacts,
    decimal OpenPipelineRevenue
);

public record RelatedOpportunityItemDto(
    Guid OpportunityId,
    string Name,
    string? PrimaryContactName,
    decimal EstimatedRevenue,
    int Probability,
    OpportunityStage SalesStage,
    OpportunityStatus Status,
    DateTime? ExpectedCloseDate
);

public record RelatedActivityItemDto(
    Guid ActivityId,
    string Subject,
    ActivityType ActivityType,
    string? Description,
    DateTime? DueDate,
    ActivityStatus Status,
    RegardingEntityType RegardingEntityType,
    Guid RegardingEntityId,
    DateTime CreatedAt,
    ActivityPriority Priority = ActivityPriority.Normal,
    DateTime? CompletedAt = null
);

public record RelatedQuoteItemDto(
    Guid QuoteId,
    string QuoteNumber,
    DateTime QuoteDate,
    DateTime? ExpiryDate,
    QuoteStatus Status,
    decimal TotalAmount
);

public record RelatedOrderItemDto(
    Guid SalesOrderId,
    string OrderNumber,
    DateTime OrderDate,
    SalesOrderStatus Status,
    decimal TotalAmount
);

public record RelatedInvoiceItemDto(
    Guid InvoiceId,
    string InvoiceNumber,
    DateTime InvoiceDate,
    DateTime? DueDate,
    InvoiceStatus Status,
    decimal TotalAmount,
    decimal AmountPaid,
    decimal BalanceDue
);

public record AccountSalesHistoryDto(
    decimal TotalQuotedAmount,
    decimal TotalOrderedAmount,
    decimal TotalInvoicedAmount,
    decimal TotalCollectedAmount,
    decimal OutstandingBalance,
    IReadOnlyList<RelatedQuoteItemDto> Quotes,
    IReadOnlyList<RelatedOrderItemDto> Orders,
    IReadOnlyList<RelatedInvoiceItemDto> Invoices
);

public record AccountDetailDto(
    Guid AccountId,
    string AccountName,
    string? Industry,
    string? Website,
    string? Phone,
    string? Email,
    string? Address,
    bool IsActive,
    DateTime CreatedAt,
    DateTime ModifiedAt,
    IReadOnlyList<ContactDto> Contacts,
    IReadOnlyList<RelatedOpportunityItemDto> Opportunities,
    IReadOnlyList<RelatedActivityItemDto> Activities,
    AccountSalesHistoryDto SalesHistory
);

public record SaveAccountRequestDto(
    [Required, MaxLength(200)] string AccountName,
    [MaxLength(120)] string? Industry,
    [Url, MaxLength(300)] string? Website,
    [RegularExpression(@"^$|^[0-9+\-\s().]{7,25}$", ErrorMessage = "Phone must be 7-25 valid phone characters."), MaxLength(50)]
    string? Phone,
    [EmailAddress, MaxLength(200)] string? Email,
    [MaxLength(500)] string? Address,
    bool IsActive = true
);

public class ContactListQueryDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? Search { get; set; }
    public Guid? AccountId { get; set; }
    public bool? IsActive { get; set; }
    public string SortBy { get; set; } = "createdAt";
    public string SortDirection { get; set; } = "desc";

    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize is < 1 or > 100 ? 10 : PageSize;
}

public record ContactDto(
    Guid ContactId,
    string FirstName,
    string LastName,
    string FullName,
    string? Email,
    string? Phone,
    string? JobTitle,
    Guid AccountId,
    string AccountName,
    bool IsActive,
    DateTime CreatedAt,
    DateTime ModifiedAt
);

public record ContactStatsDto(
    int TotalContacts,
    int ActiveContacts,
    int InactiveContacts
);

public record ContactDetailDto(
    Guid ContactId,
    string FirstName,
    string LastName,
    string FullName,
    string? Email,
    string? Phone,
    string? JobTitle,
    Guid AccountId,
    string AccountName,
    bool IsActive,
    DateTime CreatedAt,
    DateTime ModifiedAt,
    IReadOnlyList<RelatedOpportunityItemDto> Opportunities,
    IReadOnlyList<RelatedActivityItemDto> Activities
);

public record SaveContactRequestDto(
    [Required, MaxLength(100)] string FirstName,
    [Required, MaxLength(100)] string LastName,
    [EmailAddress, MaxLength(200)] string? Email,
    [RegularExpression(@"^$|^[0-9+\-\s().]{7,25}$", ErrorMessage = "Phone must be 7-25 valid phone characters."), MaxLength(50)]
    string? Phone,
    [MaxLength(150)] string? JobTitle,
    [Required] Guid AccountId,
    bool IsActive = true
);

public record LogRelatedActivityRequestDto(
    ActivityType ActivityType,
    [Required, MaxLength(250)] string Subject,
    [MaxLength(4000)] string? Description,
    DateTime? DueDate = null,
    ActivityPriority Priority = ActivityPriority.Normal,
    ActivityStatus Status = ActivityStatus.Open
);
