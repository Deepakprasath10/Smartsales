using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Data;

namespace SmartSales.Infrastructure.Services;

public class ContactService : IContactService
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly ILogger<ContactService> _logger;

    public ContactService(SmartSalesDbContext dbContext, ILogger<ContactService> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<PagedResultDto<ContactDto>> GetPagedAsync(ContactListQueryDto query, CancellationToken cancellationToken = default)
    {
        var q = _dbContext.Contacts
            .AsNoTracking()
            .Include(c => c.Account)
            .AsQueryable();

        if (query.AccountId.HasValue)
            q = q.Where(c => c.AccountId == query.AccountId.Value);

        if (query.IsActive.HasValue)
            q = q.Where(c => c.IsActive == query.IsActive.Value);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(c =>
                c.FirstName.ToLower().Contains(term) ||
                c.LastName.ToLower().Contains(term) ||
                (c.Email != null && c.Email.ToLower().Contains(term)) ||
                (c.Phone != null && c.Phone.ToLower().Contains(term)) ||
                (c.JobTitle != null && c.JobTitle.ToLower().Contains(term)) ||
                (c.Account != null && c.Account.AccountName.ToLower().Contains(term)));
        }

        var desc = !string.Equals(query.SortDirection, "asc", StringComparison.OrdinalIgnoreCase);
        q = (query.SortBy.Trim().ToLowerInvariant(), desc) switch
        {
            ("firstname", true) => q.OrderByDescending(c => c.FirstName),
            ("firstname", false) => q.OrderBy(c => c.FirstName),
            ("lastname", true) => q.OrderByDescending(c => c.LastName),
            ("lastname", false) => q.OrderBy(c => c.LastName),
            ("accountname", true) => q.OrderByDescending(c => c.Account!.AccountName),
            ("accountname", false) => q.OrderBy(c => c.Account!.AccountName),
            ("jobtitle", true) => q.OrderByDescending(c => c.JobTitle),
            ("jobtitle", false) => q.OrderBy(c => c.JobTitle),
            ("modifiedat", true) => q.OrderByDescending(c => c.ModifiedAt),
            ("modifiedat", false) => q.OrderBy(c => c.ModifiedAt),
            (_, true) => q.OrderByDescending(c => c.CreatedAt),
            (_, false) => q.OrderBy(c => c.CreatedAt),
        };

        var totalCount = await q.CountAsync(cancellationToken);
        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;

        var items = await q
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(c => new ContactDto(
                c.ContactId,
                c.FirstName,
                c.LastName,
                c.FirstName + " " + c.LastName,
                c.Email,
                c.Phone,
                c.JobTitle,
                c.AccountId,
                c.Account != null ? c.Account.AccountName : string.Empty,
                c.IsActive,
                c.CreatedAt,
                c.ModifiedAt))
            .ToListAsync(cancellationToken);

        return new PagedResultDto<ContactDto>(items, page, pageSize, totalCount);
    }

    public async Task<ContactStatsDto> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var contacts = await _dbContext.Contacts
            .AsNoTracking()
            .Select(c => new { c.IsActive })
            .ToListAsync(cancellationToken);

        return new ContactStatsDto(
            TotalContacts: contacts.Count,
            ActiveContacts: contacts.Count(c => c.IsActive),
            InactiveContacts: contacts.Count(c => !c.IsActive));
    }

    public async Task<ContactDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var contact = await _dbContext.Contacts
            .AsNoTracking()
            .Include(c => c.Account)
            .Include(c => c.PrimaryForOpportunities)
            .FirstOrDefaultAsync(c => c.ContactId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Contact), id);

        var activities = await _dbContext.Activities
            .AsNoTracking()
            .Where(a => a.RegardingEntityType == RegardingEntityType.Contact && a.RegardingEntityId == id)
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

        var fullName = $"{contact.FirstName} {contact.LastName}".Trim();
        var opportunities = contact.PrimaryForOpportunities
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => new RelatedOpportunityItemDto(
                o.OpportunityId,
                o.Name,
                fullName,
                o.EstimatedRevenue,
                o.Probability,
                o.SalesStage,
                o.Status,
                o.ExpectedCloseDate))
            .ToList();

        return new ContactDetailDto(
            contact.ContactId,
            contact.FirstName,
            contact.LastName,
            fullName,
            contact.Email,
            contact.Phone,
            contact.JobTitle,
            contact.AccountId,
            contact.Account?.AccountName ?? string.Empty,
            contact.IsActive,
            contact.CreatedAt,
            contact.ModifiedAt,
            opportunities,
            activities);
    }

    public async Task<ContactDetailDto> CreateAsync(SaveContactRequestDto request, CancellationToken cancellationToken = default)
    {
        var account = await _dbContext.Accounts
            .FirstOrDefaultAsync(a => a.AccountId == request.AccountId, cancellationToken)
            ?? throw new NotFoundException(nameof(Account), request.AccountId);

        if (!account.IsActive)
            throw new BusinessRuleException($"Cannot add a contact to inactive account '{account.AccountName}'.");

        var entity = new Contact
        {
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            Email = NullIfWhiteSpace(request.Email)?.ToLowerInvariant(),
            Phone = NullIfWhiteSpace(request.Phone),
            JobTitle = NullIfWhiteSpace(request.JobTitle),
            AccountId = account.AccountId,
            IsActive = request.IsActive
        };

        _dbContext.Contacts.Add(entity);
        await _dbContext.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Contact {ContactId} created under Account {AccountId}", entity.ContactId, entity.AccountId);
        return await GetByIdAsync(entity.ContactId, cancellationToken);
    }

    public async Task<ContactDetailDto> UpdateAsync(Guid id, SaveContactRequestDto request, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Contacts.FirstOrDefaultAsync(c => c.ContactId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Contact), id);

        if (entity.AccountId != request.AccountId)
        {
            var targetAccount = await _dbContext.Accounts
                .FirstOrDefaultAsync(a => a.AccountId == request.AccountId, cancellationToken)
                ?? throw new NotFoundException(nameof(Account), request.AccountId);

            if (!targetAccount.IsActive)
                throw new BusinessRuleException($"Cannot associate contact with inactive account '{targetAccount.AccountName}'.");
        }

        entity.FirstName = request.FirstName.Trim();
        entity.LastName = request.LastName.Trim();
        entity.Email = NullIfWhiteSpace(request.Email)?.ToLowerInvariant();
        entity.Phone = NullIfWhiteSpace(request.Phone);
        entity.JobTitle = NullIfWhiteSpace(request.JobTitle);
        entity.AccountId = request.AccountId;
        entity.IsActive = request.IsActive;

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Contact {ContactId} updated", entity.ContactId);
        return await GetByIdAsync(entity.ContactId, cancellationToken);
    }

    public async Task<ContactDetailDto> ToggleActiveAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Contacts.FirstOrDefaultAsync(c => c.ContactId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Contact), id);

        entity.IsActive = !entity.IsActive;
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Contact {ContactId} active status set to {IsActive}", entity.ContactId, entity.IsActive);
        return await GetByIdAsync(entity.ContactId, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Contacts.FirstOrDefaultAsync(c => c.ContactId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Contact), id);

        var oppCount = await _dbContext.Opportunities.CountAsync(o => o.PrimaryContactId == id, cancellationToken);
        var leadCount = await _dbContext.Leads.CountAsync(l => l.QualifiedContactId == id, cancellationToken);

        var blockers = new List<string>();
        if (oppCount > 0) blockers.Add($"{oppCount} opportunity(ies)");
        if (leadCount > 0) blockers.Add($"{leadCount} qualified lead(s)");

        if (blockers.Count > 0)
        {
            throw new BusinessRuleException(
                $"Cannot delete contact '{entity.FirstName} {entity.LastName}' because it is referenced by {string.Join(", ", blockers)}. Deactivate the contact instead.");
        }

        entity.IsDeleted = true;
        entity.DeletedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Contact {ContactId} soft-deleted", entity.ContactId);
    }

    public async Task<RelatedActivityItemDto> LogActivityAsync(Guid contactId, LogRelatedActivityRequestDto request, CancellationToken cancellationToken = default)
    {
        if (!await _dbContext.Contacts.AnyAsync(c => c.ContactId == contactId, cancellationToken))
            throw new NotFoundException(nameof(Contact), contactId);

        return await ActivityHelper.CreateAndSaveAsync(_dbContext, RegardingEntityType.Contact, contactId, request, cancellationToken);
    }

    private static string? NullIfWhiteSpace(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
