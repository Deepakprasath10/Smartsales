using SmartSales.Core.Common;
using SmartSales.Core.Enums;

namespace SmartSales.Core.Entities;

public class Lead : SoftDeletableEntity
{
    public Guid LeadId { get; set; } = Guid.NewGuid();
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string? CompanyName { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? Website { get; set; }
    public string? Industry { get; set; }
    public LeadSource LeadSource { get; set; } = LeadSource.Website;
    public decimal EstimatedBudget { get; set; }
    public LeadRating Rating { get; set; } = LeadRating.Warm;
    public LeadStatus Status { get; set; } = LeadStatus.New;

    public string? DisqualificationReason { get; set; }
    public DateTime? QualifiedAt { get; set; }

    public Guid? QualifiedAccountId { get; set; }
    public Account? QualifiedAccount { get; set; }

    public Guid? QualifiedContactId { get; set; }
    public Contact? QualifiedContact { get; set; }

    public Guid? QualifiedOpportunityId { get; set; }
    public Opportunity? QualifiedOpportunity { get; set; }
}

public class Account : SoftDeletableEntity
{
    public Guid AccountId { get; set; } = Guid.NewGuid();
    public string AccountName { get; set; } = string.Empty;
    public string? Industry { get; set; }
    public string? Website { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<Contact> Contacts { get; set; } = new List<Contact>();
    public ICollection<Opportunity> Opportunities { get; set; } = new List<Opportunity>();
    public ICollection<Quote> Quotes { get; set; } = new List<Quote>();
    public ICollection<SalesOrder> SalesOrders { get; set; } = new List<SalesOrder>();
    public ICollection<Invoice> Invoices { get; set; } = new List<Invoice>();
}

public class Contact : SoftDeletableEntity
{
    public Guid ContactId { get; set; } = Guid.NewGuid();
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public string? JobTitle { get; set; }
    public bool IsActive { get; set; } = true;

    public Guid AccountId { get; set; }
    public Account? Account { get; set; }

    public ICollection<Opportunity> PrimaryForOpportunities { get; set; } = new List<Opportunity>();
}

public class Opportunity : SoftDeletableEntity
{
    public Guid OpportunityId { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;

    public Guid AccountId { get; set; }
    public Account? Account { get; set; }

    public Guid? PrimaryContactId { get; set; }
    public Contact? PrimaryContact { get; set; }

    public decimal EstimatedRevenue { get; set; }
    public decimal? ActualRevenue { get; set; }
    public int Probability { get; set; } = 25;
    public DateTime? ExpectedCloseDate { get; set; }
    public DateTime? ActualCloseDate { get; set; }
    public OpportunityStage SalesStage { get; set; } = OpportunityStage.Qualify;
    public OpportunityStatus Status { get; set; } = OpportunityStatus.Open;
    public string? CloseReason { get; set; }
    public string? Description { get; set; }

    public ICollection<Quote> Quotes { get; set; } = new List<Quote>();
    public ICollection<OpportunityStageHistory> StageHistory { get; set; } = new List<OpportunityStageHistory>();
}

public class OpportunityStageHistory
{
    public Guid OpportunityStageHistoryId { get; set; } = Guid.NewGuid();
    public Guid OpportunityId { get; set; }
    public Opportunity? Opportunity { get; set; }

    public OpportunityStage? FromStage { get; set; }
    public OpportunityStage ToStage { get; set; }
    public OpportunityStatus? FromStatus { get; set; }
    public OpportunityStatus ToStatus { get; set; }
    public int Probability { get; set; }
    public decimal EstimatedRevenue { get; set; }
    public string? Reason { get; set; }
    public DateTime ChangedAt { get; set; } = DateTime.UtcNow;
}

public class Activity : SoftDeletableEntity
{
    public Guid ActivityId { get; set; } = Guid.NewGuid();
    public string Subject { get; set; } = string.Empty;
    public ActivityType ActivityType { get; set; } = ActivityType.Task;
    public string? Description { get; set; }
    public DateTime? DueDate { get; set; }
    public DateTime? CompletedAt { get; set; }
    public ActivityPriority Priority { get; set; } = ActivityPriority.Normal;
    public ActivityStatus Status { get; set; } = ActivityStatus.Open;
    public RegardingEntityType RegardingEntityType { get; set; }
    public Guid RegardingEntityId { get; set; }
}
