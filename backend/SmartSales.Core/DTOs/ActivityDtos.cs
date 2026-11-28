using System.ComponentModel.DataAnnotations;
using SmartSales.Core.Enums;

namespace SmartSales.Core.DTOs;

public class ActivityListQueryDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? Search { get; set; }
    public ActivityType? ActivityType { get; set; }
    public ActivityStatus? Status { get; set; }
    public ActivityPriority? Priority { get; set; }
    public RegardingEntityType? RegardingEntityType { get; set; }
    public Guid? RegardingEntityId { get; set; }
    public string? ScheduleBucket { get; set; } // all | overdue | upcoming | active | noduedate | history
    public string SortBy { get; set; } = "dueDate";
    public string SortDirection { get; set; } = "asc";

    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize is < 1 or > 200 ? 10 : PageSize;
}

public record ActivityDto(
    Guid ActivityId,
    string Subject,
    ActivityType ActivityType,
    string? Description,
    DateTime? DueDate,
    DateTime? CompletedAt,
    ActivityPriority Priority,
    ActivityStatus Status,
    bool IsOverdue,
    RegardingEntityType RegardingEntityType,
    Guid RegardingEntityId,
    string RegardingEntityName,
    DateTime CreatedAt,
    DateTime ModifiedAt
);

public record ActivityOverviewDto(
    int TotalActivities,
    int OpenCount,
    int InProgressCount,
    int CompletedCount,
    int CancelledCount,
    int OverdueCount,
    int UpcomingCount,
    IReadOnlyList<ActivityDto> OverdueActivities,
    IReadOnlyList<ActivityDto> UpcomingActivities,
    IReadOnlyList<ActivityDto> RecentHistory
);

public record RegardingRecordOptionDto(
    Guid Id,
    string Label,
    string? SecondaryText
);

public class SaveActivityRequestDto
{
    [Required]
    [MaxLength(250)]
    public string Subject { get; set; } = string.Empty;

    [Required]
    public ActivityType ActivityType { get; set; } = ActivityType.Task;

    [MaxLength(4000)]
    public string? Description { get; set; }

    public DateTime? DueDate { get; set; }

    [Required]
    public ActivityPriority Priority { get; set; } = ActivityPriority.Normal;

    [Required]
    public ActivityStatus Status { get; set; } = ActivityStatus.Open;

    [Required]
    public RegardingEntityType RegardingEntityType { get; set; }

    [Required]
    public Guid RegardingEntityId { get; set; }
}

public class UpdateActivityStatusRequestDto
{
    [Required]
    public ActivityStatus Status { get; set; }
}

public class CompleteActivityRequestDto
{
    [MaxLength(1000)]
    public string? CompletionNotes { get; set; }
}
