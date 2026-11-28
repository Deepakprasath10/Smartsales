using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Data;

namespace SmartSales.Infrastructure.Services;

public class OpportunityService : IOpportunityService
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly ILogger<OpportunityService> _logger;

    public OpportunityService(SmartSalesDbContext dbContext, ILogger<OpportunityService> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<PagedResultDto<OpportunitySummaryDto>> GetPagedAsync(
        OpportunityListQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var opportunities = _dbContext.Opportunities.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLower();
            opportunities = opportunities.Where(o =>
                o.Name.ToLower().Contains(term) ||
                (o.Account != null && o.Account.AccountName.ToLower().Contains(term)) ||
                (o.PrimaryContact != null &&
                 (o.PrimaryContact.FirstName.ToLower() + " " + o.PrimaryContact.LastName.ToLower()).Contains(term)) ||
                (o.Description != null && o.Description.ToLower().Contains(term)));
        }

        if (query.SalesStage.HasValue)
            opportunities = opportunities.Where(o => o.SalesStage == query.SalesStage.Value);

        if (query.Status.HasValue)
            opportunities = opportunities.Where(o => o.Status == query.Status.Value);

        if (query.AccountId.HasValue)
            opportunities = opportunities.Where(o => o.AccountId == query.AccountId.Value);

        var desc = string.Equals(query.SortDirection, "desc", StringComparison.OrdinalIgnoreCase);
        opportunities = (query.SortBy?.ToLowerInvariant()) switch
        {
            "name" => desc ? opportunities.OrderByDescending(o => o.Name) : opportunities.OrderBy(o => o.Name),
            "account" or "accountname" => desc
                ? opportunities.OrderByDescending(o => o.Account != null ? o.Account.AccountName : string.Empty)
                : opportunities.OrderBy(o => o.Account != null ? o.Account.AccountName : string.Empty),
            "estimatedrevenue" or "revenue" => desc
                ? opportunities.OrderByDescending(o => o.EstimatedRevenue)
                : opportunities.OrderBy(o => o.EstimatedRevenue),
            "weightedrevenue" => desc
                ? opportunities.OrderByDescending(o => o.EstimatedRevenue * o.Probability)
                : opportunities.OrderBy(o => o.EstimatedRevenue * o.Probability),
            "probability" => desc
                ? opportunities.OrderByDescending(o => o.Probability)
                : opportunities.OrderBy(o => o.Probability),
            "stage" or "salesstage" => desc
                ? opportunities.OrderByDescending(o => o.SalesStage)
                : opportunities.OrderBy(o => o.SalesStage),
            "status" => desc
                ? opportunities.OrderByDescending(o => o.Status)
                : opportunities.OrderBy(o => o.Status),
            "expectedclosedate" => desc
                ? opportunities.OrderByDescending(o => o.ExpectedCloseDate)
                : opportunities.OrderBy(o => o.ExpectedCloseDate),
            _ => desc ? opportunities.OrderByDescending(o => o.CreatedAt) : opportunities.OrderBy(o => o.CreatedAt)
        };

        var totalCount = await opportunities.CountAsync(cancellationToken);
        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;

        var rows = await opportunities
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(o => new
            {
                o.OpportunityId,
                o.Name,
                o.AccountId,
                AccountName = o.Account != null ? o.Account.AccountName : string.Empty,
                o.PrimaryContactId,
                PrimaryContactName = o.PrimaryContact != null
                    ? o.PrimaryContact.FirstName + " " + o.PrimaryContact.LastName
                    : null,
                o.EstimatedRevenue,
                o.ActualRevenue,
                o.Probability,
                o.ExpectedCloseDate,
                o.ActualCloseDate,
                o.SalesStage,
                o.Status,
                o.CloseReason,
                o.Description,
                o.CreatedAt,
                o.ModifiedAt
            })
            .ToListAsync(cancellationToken);

        var items = rows.Select(o => new OpportunitySummaryDto(
            o.OpportunityId,
            o.Name,
            o.AccountId,
            o.AccountName,
            o.PrimaryContactId,
            o.PrimaryContactName,
            o.EstimatedRevenue,
            o.ActualRevenue,
            o.Probability,
            CalculateWeightedRevenue(o.EstimatedRevenue, o.Probability),
            o.ExpectedCloseDate,
            o.ActualCloseDate,
            o.SalesStage,
            o.Status,
            o.CloseReason,
            o.Description,
            o.CreatedAt,
            o.ModifiedAt)).ToList();

        return new PagedResultDto<OpportunitySummaryDto>(items, page, pageSize, totalCount);
    }

    public async Task<OpportunityStatsDto> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var items = await _dbContext.Opportunities
            .AsNoTracking()
            .Select(o => new
            {
                o.SalesStage,
                o.Status,
                o.EstimatedRevenue,
                o.ActualRevenue,
                o.Probability
            })
            .ToListAsync(cancellationToken);

        var openItems = items.Where(o => o.Status == OpportunityStatus.Open).ToList();
        var wonItems = items.Where(o => o.Status == OpportunityStatus.Won).ToList();
        var lostCount = items.Count(o => o.Status == OpportunityStatus.Lost);

        var stages = Enum.GetValues<OpportunityStage>()
            .Select(stage =>
            {
                var stageOpen = openItems.Where(o => o.SalesStage == stage).ToList();
                return new StagePipelineMetricDto(
                    stage,
                    stageOpen.Count,
                    stageOpen.Sum(o => o.EstimatedRevenue),
                    stageOpen.Sum(o => CalculateWeightedRevenue(o.EstimatedRevenue, o.Probability)));
            })
            .ToList();

        return new OpportunityStatsDto(
            TotalOpportunities: items.Count,
            OpenOpportunities: openItems.Count,
            WonOpportunities: wonItems.Count,
            LostOpportunities: lostCount,
            TotalOpenRevenue: openItems.Sum(o => o.EstimatedRevenue),
            TotalWeightedOpenRevenue: openItems.Sum(o => CalculateWeightedRevenue(o.EstimatedRevenue, o.Probability)),
            TotalWonRevenue: wonItems.Sum(o => o.ActualRevenue ?? o.EstimatedRevenue),
            Stages: stages);
    }

    public async Task<OpportunityDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var opportunity = await _dbContext.Opportunities
            .AsNoTracking()
            .Include(o => o.Account)
            .Include(o => o.PrimaryContact)
            .Include(o => o.StageHistory)
            .Include(o => o.Quotes)
            .FirstOrDefaultAsync(o => o.OpportunityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Opportunity), id);

        var activities = await _dbContext.Activities
            .AsNoTracking()
            .Where(a => a.RegardingEntityType == RegardingEntityType.Opportunity && a.RegardingEntityId == id)
            .OrderByDescending(a => a.CreatedAt)
            .Select(a => new RelatedActivityItemDto(
                a.ActivityId,
                a.Subject,
                a.ActivityType,
                a.Description,
                a.DueDate,
                a.Status,
                a.RegardingEntityType,
                a.RegardingEntityId,
                a.CreatedAt,
                a.Priority,
                a.CompletedAt))
            .ToListAsync(cancellationToken);

        var stageHistory = opportunity.StageHistory
            .OrderByDescending(h => h.ChangedAt)
            .Select(h => new OpportunityStageHistoryDto(
                h.OpportunityStageHistoryId,
                h.FromStage,
                h.ToStage,
                h.FromStatus,
                h.ToStatus,
                h.Probability,
                h.EstimatedRevenue,
                h.Reason,
                h.ChangedAt))
            .ToList();

        var quotes = opportunity.Quotes
            .OrderByDescending(q => q.QuoteDate)
            .Select(q => new RelatedQuoteItemDto(
                q.QuoteId,
                q.QuoteNumber,
                q.QuoteDate,
                q.ExpiryDate,
                q.Status,
                q.TotalAmount))
            .ToList();

        return new OpportunityDetailDto(
            opportunity.OpportunityId,
            opportunity.Name,
            opportunity.AccountId,
            opportunity.Account?.AccountName ?? string.Empty,
            opportunity.PrimaryContactId,
            opportunity.PrimaryContact is null
                ? null
                : $"{opportunity.PrimaryContact.FirstName} {opportunity.PrimaryContact.LastName}",
            opportunity.PrimaryContact?.Email,
            opportunity.PrimaryContact?.Phone,
            opportunity.EstimatedRevenue,
            opportunity.ActualRevenue,
            opportunity.Probability,
            CalculateWeightedRevenue(opportunity.EstimatedRevenue, opportunity.Probability),
            opportunity.ExpectedCloseDate,
            opportunity.ActualCloseDate,
            opportunity.SalesStage,
            opportunity.Status,
            opportunity.CloseReason,
            opportunity.Description,
            opportunity.CreatedAt,
            opportunity.ModifiedAt,
            stageHistory,
            quotes,
            activities);
    }

    public async Task<OpportunityDetailDto> CreateAsync(
        SaveOpportunityRequestDto request,
        CancellationToken cancellationToken = default)
    {
        await ValidateAccountAndContactAsync(request.AccountId, request.PrimaryContactId, cancellationToken);

        var entity = new Opportunity
        {
            Name = request.Name.Trim(),
            AccountId = request.AccountId,
            PrimaryContactId = request.PrimaryContactId,
            EstimatedRevenue = request.EstimatedRevenue,
            Probability = request.Probability,
            ExpectedCloseDate = request.ExpectedCloseDate?.ToUniversalTime(),
            SalesStage = request.SalesStage,
            Status = OpportunityStatus.Open,
            Description = NullIfWhiteSpace(request.Description)
        };

        _dbContext.Opportunities.Add(entity);
        _dbContext.OpportunityStageHistories.Add(new OpportunityStageHistory
        {
            OpportunityId = entity.OpportunityId,
            FromStage = null,
            ToStage = entity.SalesStage,
            FromStatus = null,
            ToStatus = OpportunityStatus.Open,
            Probability = entity.Probability,
            EstimatedRevenue = entity.EstimatedRevenue,
            Reason = "Opportunity created",
            ChangedAt = DateTime.UtcNow
        });

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Opportunity {OpportunityId} created ({Name})", entity.OpportunityId, entity.Name);

        return await GetByIdAsync(entity.OpportunityId, cancellationToken);
    }

    public async Task<OpportunityDetailDto> UpdateAsync(
        Guid id,
        SaveOpportunityRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Opportunities
            .FirstOrDefaultAsync(o => o.OpportunityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Opportunity), id);

        if (entity.Status != OpportunityStatus.Open)
        {
            throw new BusinessRuleException(
                "Closed opportunities cannot be edited. Reopen the opportunity first.");
        }

        await ValidateAccountAndContactAsync(request.AccountId, request.PrimaryContactId, cancellationToken);

        var previousStage = entity.SalesStage;
        if (request.SalesStage != previousStage)
            ValidateStageTransition(previousStage, request.SalesStage);

        entity.Name = request.Name.Trim();
        entity.AccountId = request.AccountId;
        entity.PrimaryContactId = request.PrimaryContactId;
        entity.EstimatedRevenue = request.EstimatedRevenue;
        entity.Probability = request.Probability;
        entity.ExpectedCloseDate = request.ExpectedCloseDate?.ToUniversalTime();
        entity.SalesStage = request.SalesStage;
        entity.Description = NullIfWhiteSpace(request.Description);

        if (request.SalesStage != previousStage)
        {
            _dbContext.OpportunityStageHistories.Add(new OpportunityStageHistory
            {
                OpportunityId = entity.OpportunityId,
                FromStage = previousStage,
                ToStage = entity.SalesStage,
                FromStatus = entity.Status,
                ToStatus = entity.Status,
                Probability = entity.Probability,
                EstimatedRevenue = entity.EstimatedRevenue,
                Reason = $"Stage updated via edit from {previousStage} to {entity.SalesStage}",
                ChangedAt = DateTime.UtcNow
            });
        }

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Opportunity {OpportunityId} updated", entity.OpportunityId);

        return await GetByIdAsync(entity.OpportunityId, cancellationToken);
    }

    public async Task<OpportunityDetailDto> ChangeStageAsync(
        Guid id,
        ChangeOpportunityStageRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Opportunities
            .FirstOrDefaultAsync(o => o.OpportunityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Opportunity), id);

        if (entity.Status != OpportunityStatus.Open)
        {
            throw new BusinessRuleException(
                "Closed opportunities cannot change stage. Reopen the opportunity first.");
        }

        if (request.TargetStage == entity.SalesStage)
        {
            throw new BusinessRuleException(
                $"Opportunity is already in stage '{entity.SalesStage}'.");
        }

        ValidateStageTransition(entity.SalesStage, request.TargetStage);

        var previousStage = entity.SalesStage;
        entity.SalesStage = request.TargetStage;
        entity.Probability = request.Probability ?? DefaultProbabilityForStage(request.TargetStage);

        _dbContext.OpportunityStageHistories.Add(new OpportunityStageHistory
        {
            OpportunityId = entity.OpportunityId,
            FromStage = previousStage,
            ToStage = entity.SalesStage,
            FromStatus = entity.Status,
            ToStatus = entity.Status,
            Probability = entity.Probability,
            EstimatedRevenue = entity.EstimatedRevenue,
            Reason = NullIfWhiteSpace(request.Reason) ?? $"Moved from {previousStage} to {entity.SalesStage}",
            ChangedAt = DateTime.UtcNow
        });

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation(
            "Opportunity {OpportunityId} moved from {FromStage} to {ToStage}",
            entity.OpportunityId,
            previousStage,
            entity.SalesStage);

        return await GetByIdAsync(entity.OpportunityId, cancellationToken);
    }

    public async Task<OpportunityDetailDto> WinAsync(
        Guid id,
        WinOpportunityRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Opportunities
            .FirstOrDefaultAsync(o => o.OpportunityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Opportunity), id);

        if (entity.Status != OpportunityStatus.Open)
        {
            throw new BusinessRuleException(
                "Only open opportunities can be marked as Won.");
        }

        var previousStage = entity.SalesStage;
        var previousStatus = entity.Status;

        entity.SalesStage = OpportunityStage.Close;
        entity.Status = OpportunityStatus.Won;
        entity.Probability = 100;
        entity.ActualRevenue = request.ActualRevenue ?? entity.EstimatedRevenue;
        entity.ActualCloseDate = (request.ActualCloseDate ?? DateTime.UtcNow).ToUniversalTime();
        entity.CloseReason = NullIfWhiteSpace(request.Notes) ?? "Closed Won";

        _dbContext.OpportunityStageHistories.Add(new OpportunityStageHistory
        {
            OpportunityId = entity.OpportunityId,
            FromStage = previousStage,
            ToStage = entity.SalesStage,
            FromStatus = previousStatus,
            ToStatus = OpportunityStatus.Won,
            Probability = entity.Probability,
            EstimatedRevenue = entity.ActualRevenue ?? entity.EstimatedRevenue,
            Reason = entity.CloseReason,
            ChangedAt = DateTime.UtcNow
        });

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Opportunity {OpportunityId} marked as Won", entity.OpportunityId);

        return await GetByIdAsync(entity.OpportunityId, cancellationToken);
    }

    public async Task<OpportunityDetailDto> LoseAsync(
        Guid id,
        LoseOpportunityRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Opportunities
            .FirstOrDefaultAsync(o => o.OpportunityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Opportunity), id);

        if (entity.Status != OpportunityStatus.Open)
        {
            throw new BusinessRuleException(
                "Only open opportunities can be marked as Lost.");
        }

        if (string.IsNullOrWhiteSpace(request.Reason))
        {
            throw new BusinessRuleException("A reason is required when marking an opportunity as Lost.");
        }

        var previousStage = entity.SalesStage;
        var previousStatus = entity.Status;
        var trimmedReason = request.Reason.Trim();

        entity.Status = OpportunityStatus.Lost;
        entity.Probability = 0;
        entity.ActualRevenue = 0m;
        entity.ActualCloseDate = (request.ActualCloseDate ?? DateTime.UtcNow).ToUniversalTime();
        entity.CloseReason = trimmedReason;

        _dbContext.OpportunityStageHistories.Add(new OpportunityStageHistory
        {
            OpportunityId = entity.OpportunityId,
            FromStage = previousStage,
            ToStage = entity.SalesStage,
            FromStatus = previousStatus,
            ToStatus = OpportunityStatus.Lost,
            Probability = entity.Probability,
            EstimatedRevenue = entity.EstimatedRevenue,
            Reason = trimmedReason,
            ChangedAt = DateTime.UtcNow
        });

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Opportunity {OpportunityId} marked as Lost", entity.OpportunityId);

        return await GetByIdAsync(entity.OpportunityId, cancellationToken);
    }

    public async Task<OpportunityDetailDto> ReopenAsync(
        Guid id,
        ReopenOpportunityRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Opportunities
            .FirstOrDefaultAsync(o => o.OpportunityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Opportunity), id);

        if (entity.Status == OpportunityStatus.Open)
        {
            throw new BusinessRuleException("Opportunity is already open.");
        }

        var previousStage = entity.SalesStage;
        var previousStatus = entity.Status;
        var targetStage = request.SalesStage ?? entity.SalesStage;

        entity.Status = OpportunityStatus.Open;
        entity.SalesStage = targetStage;
        entity.Probability = request.Probability ?? DefaultProbabilityForStage(targetStage);
        entity.ActualRevenue = null;
        entity.ActualCloseDate = null;
        entity.CloseReason = null;

        _dbContext.OpportunityStageHistories.Add(new OpportunityStageHistory
        {
            OpportunityId = entity.OpportunityId,
            FromStage = previousStage,
            ToStage = entity.SalesStage,
            FromStatus = previousStatus,
            ToStatus = OpportunityStatus.Open,
            Probability = entity.Probability,
            EstimatedRevenue = entity.EstimatedRevenue,
            Reason = NullIfWhiteSpace(request.Reason) ?? $"Reopened from {previousStatus}",
            ChangedAt = DateTime.UtcNow
        });

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Opportunity {OpportunityId} reopened", entity.OpportunityId);

        return await GetByIdAsync(entity.OpportunityId, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Opportunities
            .FirstOrDefaultAsync(o => o.OpportunityId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Opportunity), id);

        if (entity.Status == OpportunityStatus.Won)
        {
            throw new BusinessRuleException(
                $"Cannot delete won opportunity '{entity.Name}'. Reopen it first if removal is required.");
        }

        var blockers = new List<string>();
        var quoteCount = await _dbContext.Quotes.CountAsync(q => q.OpportunityId == id, cancellationToken);
        var leadRefCount = await _dbContext.Leads.CountAsync(l => l.QualifiedOpportunityId == id, cancellationToken);

        if (quoteCount > 0) blockers.Add($"{quoteCount} quote(s)");
        if (leadRefCount > 0) blockers.Add($"{leadRefCount} qualified lead(s)");

        if (blockers.Count > 0)
        {
            throw new BusinessRuleException(
                $"Cannot delete opportunity '{entity.Name}' because it is referenced by {string.Join(", ", blockers)}.");
        }

        entity.IsDeleted = true;
        entity.DeletedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Opportunity {OpportunityId} soft-deleted", entity.OpportunityId);
    }

    public async Task<RelatedActivityItemDto> LogActivityAsync(
        Guid opportunityId,
        LogRelatedActivityRequestDto request,
        CancellationToken cancellationToken = default)
    {
        if (!await _dbContext.Opportunities.AnyAsync(o => o.OpportunityId == opportunityId, cancellationToken))
            throw new NotFoundException(nameof(Opportunity), opportunityId);

        return await ActivityHelper.CreateAndSaveAsync(
            _dbContext,
            RegardingEntityType.Opportunity,
            opportunityId,
            request,
            cancellationToken);
    }

    private async Task ValidateAccountAndContactAsync(
        Guid accountId,
        Guid? primaryContactId,
        CancellationToken cancellationToken)
    {
        if (!await _dbContext.Accounts.AnyAsync(a => a.AccountId == accountId, cancellationToken))
            throw new NotFoundException(nameof(Account), accountId);

        if (primaryContactId.HasValue)
        {
            var contact = await _dbContext.Contacts
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.ContactId == primaryContactId.Value, cancellationToken)
                ?? throw new NotFoundException(nameof(Contact), primaryContactId.Value);

            if (contact.AccountId != accountId)
            {
                throw new BusinessRuleException(
                    "The selected primary contact does not belong to the selected account.");
            }
        }
    }

    private static void ValidateStageTransition(OpportunityStage currentStage, OpportunityStage targetStage)
    {
        if ((int)targetStage > (int)currentStage + 1)
        {
            throw new BusinessRuleException(
                $"Invalid stage transition from '{currentStage}' to '{targetStage}'. Opportunities can advance one stage at a time or return to an earlier stage.");
        }
    }

    private static int DefaultProbabilityForStage(OpportunityStage stage) => stage switch
    {
        OpportunityStage.Qualify => 25,
        OpportunityStage.Develop => 50,
        OpportunityStage.Propose => 75,
        OpportunityStage.Close => 90,
        _ => 25
    };

    private static decimal CalculateWeightedRevenue(decimal estimatedRevenue, int probability) =>
        Math.Round(estimatedRevenue * probability / 100m, 2, MidpointRounding.AwayFromZero);

    private static string? NullIfWhiteSpace(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
