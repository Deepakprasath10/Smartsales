using SmartSales.Core.Enums;

namespace SmartSales.Core.DTOs;

public class ReportFilterQueryDto
{
    public DateTime? FromDate { get; set; }
    public DateTime? ToDate { get; set; }
    public string? Status { get; set; }
    public OpportunityStage? SalesStage { get; set; }
    public LeadSource? LeadSource { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 15;

    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize is < 1 or > 200 ? 15 : PageSize;

    public DateTime? UtcFrom => FromDate?.Date.ToUniversalTime();
    public DateTime? UtcToExclusive => ToDate?.Date.AddDays(1).ToUniversalTime();
}

public record ChartCategoryPointDto(
    string Label,
    int Count,
    decimal Value
);

public record MonthlyRevenuePointDto(
    string MonthKey,
    string MonthLabel,
    decimal WonRevenue,
    decimal InvoicedRevenue,
    decimal CashCollected
);

public record MonthlyOpportunityPointDto(
    string MonthKey,
    string MonthLabel,
    int CreatedCount,
    decimal EstimatedValue
);

public record DashboardMetricsDto(
    int TotalLeads,
    int QualifiedLeads,
    decimal LeadConversionRate,
    int OpenOpportunities,
    int WonOpportunities,
    int LostOpportunities,
    decimal TotalOpportunityValue,
    decimal WeightedPipelineValue,
    decimal TotalWonRevenue,
    decimal TotalInvoicedRevenue,
    decimal TotalCashCollected,
    decimal OutstandingInvoiceBalance,
    int OverdueActivities,
    decimal CurrentPeriodWonRevenue,
    decimal PreviousPeriodWonRevenue,
    decimal? SalesGrowthPercent,
    IReadOnlyList<MonthlyRevenuePointDto> MonthlyRevenue,
    IReadOnlyList<ChartCategoryPointDto> LeadStatusDistribution,
    IReadOnlyList<ChartCategoryPointDto> LeadSourceDistribution,
    IReadOnlyList<ChartCategoryPointDto> OpportunityStageDistribution,
    IReadOnlyList<ChartCategoryPointDto> WonVsLostOpportunities,
    IReadOnlyList<MonthlyOpportunityPointDto> MonthlyOpportunityCreation
);

public record LeadReportRowDto(
    Guid LeadId,
    string FullName,
    string? CompanyName,
    string? Email,
    LeadSource LeadSource,
    LeadRating Rating,
    LeadStatus Status,
    decimal EstimatedBudget,
    DateTime CreatedAt,
    DateTime? QualifiedAt
);

public record LeadReportDto(
    int TotalLeads,
    int QualifiedLeads,
    int DisqualifiedLeads,
    decimal LeadConversionRate,
    decimal TotalEstimatedBudget,
    IReadOnlyList<ChartCategoryPointDto> ByStatus,
    IReadOnlyList<ChartCategoryPointDto> BySource,
    PagedResultDto<LeadReportRowDto> Rows
);

public record AccountReportRowDto(
    Guid AccountId,
    string AccountName,
    string? Industry,
    bool IsActive,
    int ContactCount,
    int OpportunityCount,
    decimal OpenPipelineValue,
    decimal InvoicedRevenue,
    decimal CashCollected,
    decimal OutstandingBalance,
    DateTime CreatedAt
);

public record AccountReportDto(
    int TotalAccounts,
    int ActiveAccounts,
    int InactiveAccounts,
    decimal TotalInvoicedRevenue,
    decimal TotalOutstandingBalance,
    IReadOnlyList<ChartCategoryPointDto> ByIndustry,
    PagedResultDto<AccountReportRowDto> Rows
);

public record ContactReportRowDto(
    Guid ContactId,
    string FullName,
    string? Email,
    string? Phone,
    string? JobTitle,
    Guid AccountId,
    string AccountName,
    bool IsActive,
    int LinkedOpportunitiesCount,
    DateTime CreatedAt
);

public record ContactReportDto(
    int TotalContacts,
    int ActiveContacts,
    int InactiveContacts,
    int DistinctAccountsCount,
    PagedResultDto<ContactReportRowDto> Rows
);

public record OpportunityReportRowDto(
    Guid OpportunityId,
    string Name,
    string AccountName,
    string? PrimaryContactName,
    OpportunityStage SalesStage,
    OpportunityStatus Status,
    decimal EstimatedRevenue,
    decimal? ActualRevenue,
    int Probability,
    decimal WeightedRevenue,
    DateTime? ExpectedCloseDate,
    DateTime CreatedAt
);

public record OpportunityReportDto(
    int TotalOpportunities,
    int OpenCount,
    int WonCount,
    int LostCount,
    decimal TotalOpportunityValue,
    decimal WeightedPipelineValue,
    decimal TotalWonRevenue,
    decimal WinRatePercent,
    IReadOnlyList<ChartCategoryPointDto> ByStage,
    IReadOnlyList<ChartCategoryPointDto> WonVsLost,
    PagedResultDto<OpportunityReportRowDto> Rows
);

public record AccountSalesRevenueRowDto(
    Guid AccountId,
    string AccountName,
    decimal WonRevenue,
    decimal OrderedRevenue,
    decimal InvoicedRevenue,
    decimal CashCollected,
    decimal OutstandingBalance
);

public record SalesRevenueReportDto(
    decimal WonRevenue,
    decimal OrderedRevenue,
    decimal InvoicedRevenue,
    decimal CashCollected,
    decimal OutstandingInvoiceBalance,
    decimal CurrentPeriodWonRevenue,
    decimal PreviousPeriodWonRevenue,
    decimal? SalesGrowthPercent,
    IReadOnlyList<MonthlyRevenuePointDto> MonthlyBreakdown,
    PagedResultDto<AccountSalesRevenueRowDto> AccountBreakdown
);

public record QuoteReportRowDto(
    Guid QuoteId,
    string QuoteNumber,
    string AccountName,
    string OpportunityName,
    QuoteStatus Status,
    string Currency,
    decimal Subtotal,
    decimal Discount,
    decimal Tax,
    decimal TotalAmount,
    DateTime QuoteDate,
    DateTime? ExpiryDate
);

public record QuoteReportDto(
    int TotalQuotes,
    int DraftCount,
    int ActiveCount,
    int AcceptedCount,
    int RejectedOrExpiredCount,
    decimal AcceptedValue,
    decimal AcceptanceRatePercent,
    IReadOnlyList<ChartCategoryPointDto> ByStatus,
    PagedResultDto<QuoteReportRowDto> Rows
);

public record InvoiceReportRowDto(
    Guid InvoiceId,
    string InvoiceNumber,
    string OrderNumber,
    string AccountName,
    InvoiceStatus Status,
    string Currency,
    DateTime InvoiceDate,
    DateTime? DueDate,
    decimal TotalAmount,
    decimal AmountPaid,
    decimal BalanceDue,
    bool IsPastDue
);

public record InvoiceReportDto(
    int TotalInvoices,
    int PaidCount,
    int OverdueCount,
    decimal TotalInvoicedRevenue,
    decimal TotalCashCollected,
    decimal OutstandingInvoiceBalance,
    IReadOnlyList<ChartCategoryPointDto> ByStatus,
    PagedResultDto<InvoiceReportRowDto> Rows
);

public record ActivityReportRowDto(
    Guid ActivityId,
    string Subject,
    ActivityType ActivityType,
    ActivityPriority Priority,
    ActivityStatus Status,
    RegardingEntityType RegardingEntityType,
    Guid RegardingEntityId,
    DateTime? DueDate,
    DateTime? CompletedAt,
    bool IsOverdue,
    DateTime CreatedAt
);

public record ActivityReportDto(
    int TotalActivities,
    int OpenCount,
    int InProgressCount,
    int CompletedCount,
    int OverdueCount,
    decimal CompletionRatePercent,
    IReadOnlyList<ChartCategoryPointDto> ByType,
    IReadOnlyList<ChartCategoryPointDto> ByStatus,
    PagedResultDto<ActivityReportRowDto> Rows
);
