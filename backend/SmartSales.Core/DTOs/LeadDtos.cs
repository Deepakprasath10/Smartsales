using System.ComponentModel.DataAnnotations;
using SmartSales.Core.Enums;

namespace SmartSales.Core.DTOs;

public class LeadListQueryDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? Search { get; set; }
    public LeadStatus? Status { get; set; }
    public LeadSource? LeadSource { get; set; }
    public LeadRating? Rating { get; set; }
    public string SortBy { get; set; } = "createdAt";
    public string SortDirection { get; set; } = "desc";

    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize is < 1 or > 100 ? 10 : PageSize;
}

public record LeadDto(
    Guid LeadId,
    string FirstName,
    string LastName,
    string FullName,
    string? CompanyName,
    string? Email,
    string? Phone,
    string? Website,
    string? Industry,
    LeadSource LeadSource,
    decimal EstimatedBudget,
    LeadRating Rating,
    LeadStatus Status,
    string? DisqualificationReason,
    DateTime? QualifiedAt,
    Guid? QualifiedAccountId,
    string? QualifiedAccountName,
    Guid? QualifiedContactId,
    string? QualifiedContactName,
    Guid? QualifiedOpportunityId,
    string? QualifiedOpportunityName,
    DateTime CreatedAt,
    DateTime ModifiedAt
);

public record LeadSummaryDto(
    int TotalLeads,
    int NewCount,
    int ContactedCount,
    int QualifiedCount,
    int DisqualifiedCount,
    decimal TotalEstimatedBudget
);

public record DuplicateLeadMatchDto(
    Guid LeadId,
    string FullName,
    string? CompanyName,
    string? Email,
    string? Phone,
    LeadStatus Status,
    string MatchReason
);

public record AccountOptionDto(
    Guid AccountId,
    string AccountName
);

public record SaveLeadRequestDto(
    [Required, MaxLength(100)] string FirstName,
    [Required, MaxLength(100)] string LastName,
    [MaxLength(200)] string? CompanyName,
    [EmailAddress, MaxLength(200)] string? Email,
    [RegularExpression(@"^$|^[0-9+\-\s().]{7,25}$", ErrorMessage = "Phone must be 7-25 valid phone characters."), MaxLength(50)]
    string? Phone,
    [Url, MaxLength(300)] string? Website,
    [MaxLength(120)] string? Industry,
    LeadSource LeadSource,
    [Range(0, 999999999999)] decimal EstimatedBudget,
    LeadRating Rating,
    LeadStatus? Status = null,
    bool AllowDuplicate = false
);

public record QualifyLeadRequestDto(
    Guid? ExistingAccountId = null,
    [MaxLength(200)] string? AccountName = null,
    [MaxLength(200)] string? OpportunityName = null,
    [Range(0, 999999999999)] decimal? EstimatedRevenue = null,
    DateTime? ExpectedCloseDate = null,
    [MaxLength(4000)] string? Description = null
);

public record QualifyLeadResultDto(
    Guid LeadId,
    Guid AccountId,
    string AccountName,
    bool ReusedExistingAccount,
    Guid ContactId,
    string ContactName,
    bool ReusedExistingContact,
    Guid OpportunityId,
    string OpportunityName
);

public record DisqualifyLeadRequestDto(
    [Required, MinLength(3), MaxLength(500)] string Reason
);
