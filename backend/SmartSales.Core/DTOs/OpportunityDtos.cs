using System.ComponentModel.DataAnnotations;
using SmartSales.Core.Enums;

namespace SmartSales.Core.DTOs;

public class OpportunityListQueryDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? Search { get; set; }
    public OpportunityStage? SalesStage { get; set; }
    public OpportunityStatus? Status { get; set; }
    public Guid? AccountId { get; set; }
    public string SortBy { get; set; } = "createdAt";
    public string SortDirection { get; set; } = "desc";

    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize is < 1 or > 200 ? 10 : PageSize;
}

public record OpportunitySummaryDto(
    Guid OpportunityId,
    string Name,
    Guid AccountId,
    string AccountName,
    Guid? PrimaryContactId,
    string? PrimaryContactName,
    decimal EstimatedRevenue,
    decimal? ActualRevenue,
    int Probability,
    decimal WeightedRevenue,
    DateTime? ExpectedCloseDate,
    DateTime? ActualCloseDate,
    OpportunityStage SalesStage,
    OpportunityStatus Status,
    string? CloseReason,
    string? Description,
    DateTime CreatedAt,
    DateTime ModifiedAt
);

public record StagePipelineMetricDto(
    OpportunityStage Stage,
    int Count,
    decimal TotalEstimatedRevenue,
    decimal TotalWeightedRevenue
);

public record OpportunityStatsDto(
    int TotalOpportunities,
    int OpenOpportunities,
    int WonOpportunities,
    int LostOpportunities,
    decimal TotalOpenRevenue,
    decimal TotalWeightedOpenRevenue,
    decimal TotalWonRevenue,
    IReadOnlyList<StagePipelineMetricDto> Stages
);

public record OpportunityStageHistoryDto(
    Guid OpportunityStageHistoryId,
    OpportunityStage? FromStage,
    OpportunityStage ToStage,
    OpportunityStatus? FromStatus,
    OpportunityStatus ToStatus,
    int Probability,
    decimal EstimatedRevenue,
    string? Reason,
    DateTime ChangedAt
);

public record OpportunityDetailDto(
    Guid OpportunityId,
    string Name,
    Guid AccountId,
    string AccountName,
    Guid? PrimaryContactId,
    string? PrimaryContactName,
    string? PrimaryContactEmail,
    string? PrimaryContactPhone,
    decimal EstimatedRevenue,
    decimal? ActualRevenue,
    int Probability,
    decimal WeightedRevenue,
    DateTime? ExpectedCloseDate,
    DateTime? ActualCloseDate,
    OpportunityStage SalesStage,
    OpportunityStatus Status,
    string? CloseReason,
    string? Description,
    DateTime CreatedAt,
    DateTime ModifiedAt,
    IReadOnlyList<OpportunityStageHistoryDto> StageHistory,
    IReadOnlyList<RelatedQuoteItemDto> Quotes,
    IReadOnlyList<RelatedActivityItemDto> Activities
);

public class SaveOpportunityRequestDto
{
    [Required]
    [MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [Required]
    public Guid AccountId { get; set; }

    public Guid? PrimaryContactId { get; set; }

    [Range(0, 999999999999)]
    public decimal EstimatedRevenue { get; set; }

    [Range(0, 100)]
    public int Probability { get; set; } = 25;

    public DateTime? ExpectedCloseDate { get; set; }

    [Required]
    public OpportunityStage SalesStage { get; set; } = OpportunityStage.Qualify;

    [MaxLength(2000)]
    public string? Description { get; set; }
}

public class ChangeOpportunityStageRequestDto
{
    [Required]
    public OpportunityStage TargetStage { get; set; }

    [Range(0, 100)]
    public int? Probability { get; set; }

    [MaxLength(500)]
    public string? Reason { get; set; }
}

public class WinOpportunityRequestDto
{
    [Range(0, 999999999999)]
    public decimal? ActualRevenue { get; set; }

    public DateTime? ActualCloseDate { get; set; }

    [MaxLength(1000)]
    public string? Notes { get; set; }
}

public class LoseOpportunityRequestDto
{
    [Required]
    [MaxLength(1000)]
    public string Reason { get; set; } = string.Empty;

    public DateTime? ActualCloseDate { get; set; }
}

public class ReopenOpportunityRequestDto
{
    public OpportunityStage? SalesStage { get; set; }

    [Range(0, 100)]
    public int? Probability { get; set; }

    [MaxLength(500)]
    public string? Reason { get; set; }
}
