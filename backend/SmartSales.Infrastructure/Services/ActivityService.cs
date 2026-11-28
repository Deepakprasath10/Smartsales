using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Data;

namespace SmartSales.Infrastructure.Services;

public class ActivityService : IActivityService
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly ILogger<ActivityService> _logger;

    public ActivityService(SmartSalesDbContext dbContext, ILogger<ActivityService> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<PagedResultDto<ActivityDto>> GetPagedAsync(
        ActivityListQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var utcNow = DateTime.UtcNow;
        var activities = _dbContext.Activities.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLower();
            activities = activities.Where(a =>
                a.Subject.ToLower().Contains(term) ||
                (a.Description != null && a.Description.ToLower().Contains(term)));
        }

        if (query.ActivityType.HasValue)
            activities = activities.Where(a => a.ActivityType == query.ActivityType.Value);

        if (query.Status.HasValue)
            activities = activities.Where(a => a.Status == query.Status.Value);

        if (query.Priority.HasValue)
            activities = activities.Where(a => a.Priority == query.Priority.Value);

        if (query.RegardingEntityType.HasValue)
            activities = activities.Where(a => a.RegardingEntityType == query.RegardingEntityType.Value);

        if (query.RegardingEntityId.HasValue)
            activities = activities.Where(a => a.RegardingEntityId == query.RegardingEntityId.Value);

        if (!string.IsNullOrWhiteSpace(query.ScheduleBucket))
        {
            switch (query.ScheduleBucket.Trim().ToLowerInvariant())
            {
                case "overdue":
                    activities = activities.Where(a =>
                        a.DueDate.HasValue &&
                        a.DueDate.Value < utcNow &&
                        (a.Status == ActivityStatus.Open || a.Status == ActivityStatus.InProgress));
                    break;
                case "upcoming":
                    activities = activities.Where(a =>
                        a.DueDate.HasValue &&
                        a.DueDate.Value >= utcNow &&
                        (a.Status == ActivityStatus.Open || a.Status == ActivityStatus.InProgress));
                    break;
                case "active":
                    activities = activities.Where(a =>
                        a.Status == ActivityStatus.Open || a.Status == ActivityStatus.InProgress);
                    break;
                case "noduedate":
                    activities = activities.Where(a =>
                        !a.DueDate.HasValue &&
                        (a.Status == ActivityStatus.Open || a.Status == ActivityStatus.InProgress));
                    break;
                case "history":
                    activities = activities.Where(a =>
                        a.Status == ActivityStatus.Completed || a.Status == ActivityStatus.Cancelled);
                    break;
            }
        }

        var desc = string.Equals(query.SortDirection, "desc", StringComparison.OrdinalIgnoreCase);
        activities = (query.SortBy?.ToLowerInvariant()) switch
        {
            "subject" => desc ? activities.OrderByDescending(a => a.Subject) : activities.OrderBy(a => a.Subject),
            "priority" => desc
                ? activities.OrderByDescending(a => a.Priority).ThenBy(a => a.DueDate ?? DateTime.MaxValue)
                : activities.OrderBy(a => a.Priority).ThenBy(a => a.DueDate ?? DateTime.MaxValue),
            "status" => desc ? activities.OrderByDescending(a => a.Status) : activities.OrderBy(a => a.Status),
            "type" or "activitytype" => desc
                ? activities.OrderByDescending(a => a.ActivityType)
                : activities.OrderBy(a => a.ActivityType),
            "completedat" => desc
                ? activities.OrderByDescending(a => a.CompletedAt ?? a.ModifiedAt)
                : activities.OrderBy(a => a.CompletedAt ?? a.ModifiedAt),
            "createdat" => desc
                ? activities.OrderByDescending(a => a.CreatedAt)
                : activities.OrderBy(a => a.CreatedAt),
            _ => desc
                ? activities.OrderByDescending(a => a.DueDate ?? a.CreatedAt)
                : activities.OrderBy(a => a.DueDate ?? DateTime.MaxValue).ThenByDescending(a => a.CreatedAt)
        };

        var totalCount = await activities.CountAsync(cancellationToken);
        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;

        var rows = await activities
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        var items = await MapToDtosAsync(rows, utcNow, cancellationToken);
        return new PagedResultDto<ActivityDto>(items, page, pageSize, totalCount);
    }

    public async Task<ActivityOverviewDto> GetOverviewAsync(
        int limit = 6,
        CancellationToken cancellationToken = default)
    {
        var boundedLimit = limit is < 1 or > 25 ? 6 : limit;
        var utcNow = DateTime.UtcNow;

        var all = await _dbContext.Activities
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        var openCount = all.Count(a => a.Status == ActivityStatus.Open);
        var inProgressCount = all.Count(a => a.Status == ActivityStatus.InProgress);
        var completedCount = all.Count(a => a.Status == ActivityStatus.Completed);
        var cancelledCount = all.Count(a => a.Status == ActivityStatus.Cancelled);

        var overdueRows = all
            .Where(a => a.DueDate.HasValue && a.DueDate.Value < utcNow && IsActiveStatus(a.Status))
            .OrderBy(a => a.DueDate)
            .ThenByDescending(a => a.Priority)
            .ToList();

        var upcomingRows = all
            .Where(a => a.DueDate.HasValue && a.DueDate.Value >= utcNow && IsActiveStatus(a.Status))
            .OrderBy(a => a.DueDate)
            .ThenByDescending(a => a.Priority)
            .ToList();

        var recentRows = all
            .OrderByDescending(a => a.CompletedAt ?? a.ModifiedAt)
            .Take(boundedLimit)
            .ToList();

        var combinedSample = overdueRows.Take(boundedLimit)
            .Concat(upcomingRows.Take(boundedLimit))
            .Concat(recentRows)
            .DistinctBy(a => a.ActivityId)
            .ToList();

        var nameMap = await ResolveRegardingNamesAsync(combinedSample, cancellationToken);

        ActivityDto MapItem(Activity a) => BuildDto(a, utcNow, nameMap);

        return new ActivityOverviewDto(
            TotalActivities: all.Count,
            OpenCount: openCount,
            InProgressCount: inProgressCount,
            CompletedCount: completedCount,
            CancelledCount: cancelledCount,
            OverdueCount: overdueRows.Count,
            UpcomingCount: upcomingRows.Count,
            OverdueActivities: overdueRows.Take(boundedLimit).Select(MapItem).ToList(),
            UpcomingActivities: upcomingRows.Take(boundedLimit).Select(MapItem).ToList(),
            RecentHistory: recentRows.Select(MapItem).ToList());
    }

    public async Task<IReadOnlyList<RegardingRecordOptionDto>> GetRegardingOptionsAsync(
        RegardingEntityType entityType,
        CancellationToken cancellationToken = default)
    {
        return entityType switch
        {
            RegardingEntityType.Lead => await _dbContext.Leads
                .AsNoTracking()
                .OrderBy(l => l.FirstName).ThenBy(l => l.LastName)
                .Select(l => new RegardingRecordOptionDto(
                    l.LeadId,
                    (l.FirstName + " " + l.LastName).Trim(),
                    l.CompanyName))
                .ToListAsync(cancellationToken),

            RegardingEntityType.Account => await _dbContext.Accounts
                .AsNoTracking()
                .OrderBy(a => a.AccountName)
                .Select(a => new RegardingRecordOptionDto(
                    a.AccountId,
                    a.AccountName,
                    a.Industry))
                .ToListAsync(cancellationToken),

            RegardingEntityType.Contact => await _dbContext.Contacts
                .AsNoTracking()
                .OrderBy(c => c.FirstName).ThenBy(c => c.LastName)
                .Select(c => new RegardingRecordOptionDto(
                    c.ContactId,
                    (c.FirstName + " " + c.LastName).Trim(),
                    c.Account != null ? c.Account.AccountName : null))
                .ToListAsync(cancellationToken),

            RegardingEntityType.Opportunity => await _dbContext.Opportunities
                .AsNoTracking()
                .OrderBy(o => o.Name)
                .Select(o => new RegardingRecordOptionDto(
                    o.OpportunityId,
                    o.Name,
                    o.Account != null ? o.Account.AccountName : null))
                .ToListAsync(cancellationToken),

            _ => throw new BusinessRuleException(
                $"Regarding entity type '{entityType}' is not supported for activity assignment. Choose Lead, Account, Contact, or Opportunity.")
        };
    }

    public async Task<ActivityDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Activities
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.ActivityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Activity), id);

        var items = await MapToDtosAsync([entity], DateTime.UtcNow, cancellationToken);
        return items[0];
    }

    public async Task<ActivityDto> CreateAsync(
        SaveActivityRequestDto request,
        CancellationToken cancellationToken = default)
    {
        await ValidateRegardingRecordAsync(request.RegardingEntityType, request.RegardingEntityId, cancellationToken);

        var entity = new Activity
        {
            Subject = request.Subject.Trim(),
            ActivityType = request.ActivityType,
            Description = NullIfWhiteSpace(request.Description),
            DueDate = request.DueDate?.ToUniversalTime(),
            Priority = request.Priority,
            Status = request.Status,
            CompletedAt = request.Status == ActivityStatus.Completed ? DateTime.UtcNow : null,
            RegardingEntityType = request.RegardingEntityType,
            RegardingEntityId = request.RegardingEntityId
        };

        _dbContext.Activities.Add(entity);
        await _dbContext.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Activity {ActivityId} created ({Subject})", entity.ActivityId, entity.Subject);
        return await GetByIdAsync(entity.ActivityId, cancellationToken);
    }

    public async Task<ActivityDto> UpdateAsync(
        Guid id,
        SaveActivityRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Activities
            .FirstOrDefaultAsync(a => a.ActivityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Activity), id);

        await ValidateRegardingRecordAsync(request.RegardingEntityType, request.RegardingEntityId, cancellationToken);

        var previousStatus = entity.Status;
        entity.Subject = request.Subject.Trim();
        entity.ActivityType = request.ActivityType;
        entity.Description = NullIfWhiteSpace(request.Description);
        entity.DueDate = request.DueDate?.ToUniversalTime();
        entity.Priority = request.Priority;
        entity.Status = request.Status;
        entity.RegardingEntityType = request.RegardingEntityType;
        entity.RegardingEntityId = request.RegardingEntityId;

        if (request.Status == ActivityStatus.Completed && previousStatus != ActivityStatus.Completed)
            entity.CompletedAt = DateTime.UtcNow;
        else if (request.Status != ActivityStatus.Completed)
            entity.CompletedAt = null;

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Activity {ActivityId} updated", entity.ActivityId);
        return await GetByIdAsync(entity.ActivityId, cancellationToken);
    }

    public async Task<ActivityDto> UpdateStatusAsync(
        Guid id,
        ActivityStatus status,
        CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Activities
            .FirstOrDefaultAsync(a => a.ActivityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Activity), id);

        if (entity.Status == status)
            return await GetByIdAsync(entity.ActivityId, cancellationToken);

        entity.Status = status;
        entity.CompletedAt = status == ActivityStatus.Completed ? DateTime.UtcNow : null;

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Activity {ActivityId} status changed to {Status}", entity.ActivityId, status);
        return await GetByIdAsync(entity.ActivityId, cancellationToken);
    }

    public async Task<ActivityDto> CompleteAsync(
        Guid id,
        CompleteActivityRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Activities
            .FirstOrDefaultAsync(a => a.ActivityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Activity), id);

        if (entity.Status == ActivityStatus.Cancelled)
        {
            throw new BusinessRuleException(
                "Cancelled activities cannot be marked completed directly. Reopen the activity first.");
        }

        entity.Status = ActivityStatus.Completed;
        entity.CompletedAt ??= DateTime.UtcNow;

        if (!string.IsNullOrWhiteSpace(request.CompletionNotes))
        {
            var note = request.CompletionNotes.Trim();
            entity.Description = string.IsNullOrWhiteSpace(entity.Description)
                ? $"Completion note: {note}"
                : $"{entity.Description}\n\nCompletion note: {note}";
        }

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Activity {ActivityId} completed", entity.ActivityId);
        return await GetByIdAsync(entity.ActivityId, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Activities
            .FirstOrDefaultAsync(a => a.ActivityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Activity), id);

        _dbContext.Activities.Remove(entity);
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Activity {ActivityId} soft-deleted", entity.ActivityId);
    }

    private async Task ValidateRegardingRecordAsync(
        RegardingEntityType entityType,
        Guid entityId,
        CancellationToken cancellationToken)
    {
        var exists = entityType switch
        {
            RegardingEntityType.Lead => await _dbContext.Leads.AnyAsync(x => x.LeadId == entityId, cancellationToken),
            RegardingEntityType.Account => await _dbContext.Accounts.AnyAsync(x => x.AccountId == entityId, cancellationToken),
            RegardingEntityType.Contact => await _dbContext.Contacts.AnyAsync(x => x.ContactId == entityId, cancellationToken),
            RegardingEntityType.Opportunity => await _dbContext.Opportunities.AnyAsync(x => x.OpportunityId == entityId, cancellationToken),
            _ => throw new BusinessRuleException(
                $"Regarding entity type '{entityType}' is invalid. Associate activities with Lead, Account, Contact, or Opportunity.")
        };

        if (!exists)
            throw new NotFoundException(entityType.ToString(), entityId);
    }

    private async Task<List<ActivityDto>> MapToDtosAsync(
        List<Activity> rows,
        DateTime utcNow,
        CancellationToken cancellationToken)
    {
        if (rows.Count == 0) return [];
        var nameMap = await ResolveRegardingNamesAsync(rows, cancellationToken);
        return rows.Select(a => BuildDto(a, utcNow, nameMap)).ToList();
    }

    private async Task<Dictionary<(RegardingEntityType, Guid), string>> ResolveRegardingNamesAsync(
        IReadOnlyList<Activity> rows,
        CancellationToken cancellationToken)
    {
        var result = new Dictionary<(RegardingEntityType, Guid), string>();

        var leadIds = rows.Where(r => r.RegardingEntityType == RegardingEntityType.Lead).Select(r => r.RegardingEntityId).Distinct().ToList();
        var accountIds = rows.Where(r => r.RegardingEntityType == RegardingEntityType.Account).Select(r => r.RegardingEntityId).Distinct().ToList();
        var contactIds = rows.Where(r => r.RegardingEntityType == RegardingEntityType.Contact).Select(r => r.RegardingEntityId).Distinct().ToList();
        var oppIds = rows.Where(r => r.RegardingEntityType == RegardingEntityType.Opportunity).Select(r => r.RegardingEntityId).Distinct().ToList();

        if (leadIds.Count > 0)
        {
            var leads = await _dbContext.Leads.AsNoTracking()
                .Where(x => leadIds.Contains(x.LeadId))
                .Select(x => new { x.LeadId, Name = (x.FirstName + " " + x.LastName).Trim() })
                .ToListAsync(cancellationToken);
            foreach (var l in leads) result[(RegardingEntityType.Lead, l.LeadId)] = l.Name;
        }

        if (accountIds.Count > 0)
        {
            var accounts = await _dbContext.Accounts.AsNoTracking()
                .Where(x => accountIds.Contains(x.AccountId))
                .Select(x => new { x.AccountId, x.AccountName })
                .ToListAsync(cancellationToken);
            foreach (var a in accounts) result[(RegardingEntityType.Account, a.AccountId)] = a.AccountName;
        }

        if (contactIds.Count > 0)
        {
            var contacts = await _dbContext.Contacts.AsNoTracking()
                .Where(x => contactIds.Contains(x.ContactId))
                .Select(x => new { x.ContactId, Name = (x.FirstName + " " + x.LastName).Trim() })
                .ToListAsync(cancellationToken);
            foreach (var c in contacts) result[(RegardingEntityType.Contact, c.ContactId)] = c.Name;
        }

        if (oppIds.Count > 0)
        {
            var opps = await _dbContext.Opportunities.AsNoTracking()
                .Where(x => oppIds.Contains(x.OpportunityId))
                .Select(x => new { x.OpportunityId, x.Name })
                .ToListAsync(cancellationToken);
            foreach (var o in opps) result[(RegardingEntityType.Opportunity, o.OpportunityId)] = o.Name;
        }

        return result;
    }

    private static ActivityDto BuildDto(
        Activity entity,
        DateTime utcNow,
        IReadOnlyDictionary<(RegardingEntityType, Guid), string> nameMap)
    {
        var isOverdue = entity.DueDate.HasValue &&
                        entity.DueDate.Value < utcNow &&
                        IsActiveStatus(entity.Status);

        var regardingName = nameMap.TryGetValue((entity.RegardingEntityType, entity.RegardingEntityId), out var resolved)
            ? resolved
            : $"{entity.RegardingEntityType} Record";

        return new ActivityDto(
            entity.ActivityId,
            entity.Subject,
            entity.ActivityType,
            entity.Description,
            entity.DueDate,
            entity.CompletedAt,
            entity.Priority,
            entity.Status,
            isOverdue,
            entity.RegardingEntityType,
            entity.RegardingEntityId,
            regardingName,
            entity.CreatedAt,
            entity.ModifiedAt);
    }

    private static bool IsActiveStatus(ActivityStatus status) =>
        status == ActivityStatus.Open || status == ActivityStatus.InProgress;

    private static string? NullIfWhiteSpace(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
