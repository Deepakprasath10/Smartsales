namespace SmartSales.Core.Enums;

public enum LeadSource
{
    Website = 0,
    Referral = 1,
    Advertisement = 2,
    SocialMedia = 3,
    ColdCall = 4,
    Other = 5
}

public enum LeadRating
{
    Hot = 0,
    Warm = 1,
    Cold = 2
}

public enum LeadStatus
{
    New = 0,
    Contacted = 1,
    Qualified = 2,
    Disqualified = 3
}

public enum OpportunityStage
{
    Qualify = 1,
    Develop = 2,
    Propose = 3,
    Close = 4
}

public enum OpportunityStatus
{
    Open = 0,
    Won = 1,
    Lost = 2
}

public enum ActivityType
{
    Task = 0,
    PhoneCall = 1,
    Email = 2,
    Appointment = 3
}

public enum ActivityStatus
{
    Open = 0,
    InProgress = 1,
    Completed = 2,
    Cancelled = 3
}

public enum ActivityPriority
{
    Low = 0,
    Normal = 1,
    High = 2
}

public enum RegardingEntityType
{
    Lead = 0,
    Account = 1,
    Contact = 2,
    Opportunity = 3,
    Quote = 4,
    SalesOrder = 5,
    Invoice = 6
}

public enum QuoteStatus
{
    Draft = 0,
    Active = 1,
    Accepted = 2,
    Rejected = 3,
    Expired = 4,
    Cancelled = 5
}

public enum SalesOrderStatus
{
    Draft = 0,
    Confirmed = 1,
    Fulfilled = 2,
    Cancelled = 3
}

public enum InvoiceStatus
{
    Draft = 0,
    Issued = 1,
    PartiallyPaid = 2,
    Paid = 3,
    Overdue = 4,
    Cancelled = 5
}
