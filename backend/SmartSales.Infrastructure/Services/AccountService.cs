using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Data;

namespace SmartSales.Infrastructure.Services;

public class AccountService : IAccountService
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly ILogger<AccountService> _logger;

    public AccountService(SmartSalesDbContext dbContext, ILogger<AccountService> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<PagedResultDto<AccountSummaryDto>> GetPagedAsync(AccountListQueryDto query, CancellationToken cancellationToken = default)
    {
        var q = _dbContext.Accounts.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(query.Industry))
        {
            var ind = query.Industry.Trim().ToLowerInvariant();
            q = q.Where(a => a.Industry != null && a.Industry.ToLower() == ind);
        }

        if (query.IsActive.HasValue)
        {
            q = q.Where(a => a.IsActive == query.IsActive.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(a =>
                a.AccountName.ToLower().Contains(term) ||
                (a.Industry != null && a.Industry.ToLower().Contains(term)) ||
                (a.Email != null && a.Email.ToLower().Contains(term)) ||
                (a.Phone != null && a.Phone.ToLower().Contains(term)) ||
                (a.Address != null && a.Address.ToLower().Contains(term)));
        }

        var desc = !string.Equals(query.SortDirection, "asc", StringComparison.OrdinalIgnoreCase);
        q = (query.SortBy.Trim().ToLowerInvariant(), desc) switch
        {
            ("accountname", true) => q.OrderByDescending(a => a.AccountName),
            ("accountname", false) => q.OrderBy(a => a.AccountName),
            ("industry", true) => q.OrderByDescending(a => a.Industry),
            ("industry", false) => q.OrderBy(a => a.Industry),
            ("contactcount", true) => q.OrderByDescending(a => a.Contacts.Count),
            ("contactcount", false) => q.OrderBy(a => a.Contacts.Count),
            ("opportunitycount", true) => q.OrderByDescending(a => a.Opportunities.Count(o => o.Status == OpportunityStatus.Open)),
            ("opportunitycount", false) => q.OrderBy(a => a.Opportunities.Count(o => o.Status == OpportunityStatus.Open)),
            ("modifiedat", true) => q.OrderByDescending(a => a.ModifiedAt),
            ("modifiedat", false) => q.OrderBy(a => a.ModifiedAt),
            (_, true) => q.OrderByDescending(a => a.CreatedAt),
            (_, false) => q.OrderBy(a => a.CreatedAt),
        };

        var totalCount = await q.CountAsync(cancellationToken);
        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;

        var items = await q
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(a => new AccountSummaryDto(
                a.AccountId,
                a.AccountName,
                a.Industry,
                a.Website,
                a.Phone,
                a.Email,
                a.Address,
                a.IsActive,
                a.Contacts.Count,
                a.Opportunities.Count(o => o.Status == OpportunityStatus.Open),
                a.Invoices.Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled).Sum(i => i.TotalAmount),
                a.CreatedAt,
                a.ModifiedAt))
            .ToListAsync(cancellationToken);

        return new PagedResultDto<AccountSummaryDto>(items, page, pageSize, totalCount);
    }

    public async Task<AccountStatsDto> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var accounts = await _dbContext.Accounts
            .AsNoTracking()
            .Select(a => new { a.IsActive })
            .ToListAsync(cancellationToken);

        var totalContacts = await _dbContext.Contacts.CountAsync(cancellationToken);
        var openPipeline = await _dbContext.Opportunities
            .Where(o => o.Status == OpportunityStatus.Open)
            .SumAsync(o => o.EstimatedRevenue, cancellationToken);

        return new AccountStatsDto(
            TotalAccounts: accounts.Count,
            ActiveAccounts: accounts.Count(a => a.IsActive),
            InactiveAccounts: accounts.Count(a => !a.IsActive),
            TotalLinkedContacts: totalContacts,
            OpenPipelineRevenue: openPipeline);
    }

    public async Task<IReadOnlyList<string>> GetIndustriesAsync(CancellationToken cancellationToken = default)
    {
        return await _dbContext.Accounts
            .AsNoTracking()
            .Where(a => a.Industry != null && a.Industry != "")
            .Select(a => a.Industry!)
            .Distinct()
            .OrderBy(i => i)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<AccountOptionDto>> GetOptionsAsync(bool activeOnly = true, CancellationToken cancellationToken = default)
    {
        var q = _dbContext.Accounts.AsNoTracking();
        if (activeOnly) q = q.Where(a => a.IsActive);

        return await q
            .OrderBy(a => a.AccountName)
            .Select(a => new AccountOptionDto(a.AccountId, a.AccountName))
            .ToListAsync(cancellationToken);
    }

    public async Task<AccountDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var account = await _dbContext.Accounts
            .AsNoTracking()
            .Include(a => a.Contacts)
            .Include(a => a.Opportunities).ThenInclude(o => o.PrimaryContact)
            .Include(a => a.Quotes)
            .Include(a => a.SalesOrders)
            .Include(a => a.Invoices)
            .FirstOrDefaultAsync(a => a.AccountId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Account), id);

        var contactIds = account.Contacts.Select(c => c.ContactId).ToList();
        var oppIds = account.Opportunities.Select(o => o.OpportunityId).ToList();

        var activities = await _dbContext.Activities
            .AsNoTracking()
            .Where(act =>
                (act.RegardingEntityType == RegardingEntityType.Account && act.RegardingEntityId == id) ||
                (act.RegardingEntityType == RegardingEntityType.Contact && contactIds.Contains(act.RegardingEntityId)) ||
                (act.RegardingEntityType == RegardingEntityType.Opportunity && oppIds.Contains(act.RegardingEntityId)))
            .OrderByDescending(act => act.CreatedAt)
            .Select(act => new RelatedActivityItemDto(
                act.ActivityId,
                act.Subject,
                act.ActivityType,
                act.Description,
                act.DueDate,
                act.Status,
                act.RegardingEntityType,
                act.RegardingEntityId,
                act.CreatedAt,
                act.Priority,
                act.CompletedAt))
            .ToListAsync(cancellationToken);

        var contacts = account.Contacts
            .OrderBy(c => c.LastName).ThenBy(c => c.FirstName)
            .Select(c => new ContactDto(
                c.ContactId,
                c.FirstName,
                c.LastName,
                $"{c.FirstName} {c.LastName}".Trim(),
                c.Email,
                c.Phone,
                c.JobTitle,
                c.AccountId,
                account.AccountName,
                c.IsActive,
                c.CreatedAt,
                c.ModifiedAt))
            .ToList();

        var opportunities = account.Opportunities
            .OrderByDescending(o => o.CreatedAt)
            .Select(o => new RelatedOpportunityItemDto(
                o.OpportunityId,
                o.Name,
                o.PrimaryContact is null ? null : $"{o.PrimaryContact.FirstName} {o.PrimaryContact.LastName}".Trim(),
                o.EstimatedRevenue,
                o.Probability,
                o.SalesStage,
                o.Status,
                o.ExpectedCloseDate))
            .ToList();

        var quotes = account.Quotes
            .OrderByDescending(q => q.QuoteDate)
            .Select(q => new RelatedQuoteItemDto(q.QuoteId, q.QuoteNumber, q.QuoteDate, q.ExpiryDate, q.Status, q.TotalAmount))
            .ToList();

        var orders = account.SalesOrders
            .OrderByDescending(o => o.OrderDate)
            .Select(o => new RelatedOrderItemDto(o.SalesOrderId, o.OrderNumber, o.OrderDate, o.Status, o.TotalAmount))
            .ToList();

        var invoices = account.Invoices
            .OrderByDescending(i => i.InvoiceDate)
            .Select(i => new RelatedInvoiceItemDto(i.InvoiceId, i.InvoiceNumber, i.InvoiceDate, i.DueDate, i.Status, i.TotalAmount, i.AmountPaid, i.BalanceDue))
            .ToList();

        var activeQuotes = quotes.Where(q =>
            q.Status != QuoteStatus.Cancelled &&
            q.Status != QuoteStatus.Rejected &&
            q.Status != QuoteStatus.Expired);
        var activeOrders = orders.Where(o => o.Status != SalesOrderStatus.Cancelled);
        var activeInvoices = invoices.Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled);

        var salesHistory = new AccountSalesHistoryDto(
            TotalQuotedAmount: activeQuotes.Sum(q => q.TotalAmount),
            TotalOrderedAmount: activeOrders.Sum(o => o.TotalAmount),
            TotalInvoicedAmount: activeInvoices.Sum(i => i.TotalAmount),
            TotalCollectedAmount: activeInvoices.Sum(i => i.AmountPaid),
            OutstandingBalance: activeInvoices.Sum(i => i.BalanceDue),
            Quotes: quotes,
            Orders: orders,
            Invoices: invoices);

        return new AccountDetailDto(
            account.AccountId,
            account.AccountName,
            account.Industry,
            account.Website,
            account.Phone,
            account.Email,
            account.Address,
            account.IsActive,
            account.CreatedAt,
            account.ModifiedAt,
            contacts,
            opportunities,
            activities,
            salesHistory);
    }

    public async Task<AccountDetailDto> CreateAsync(SaveAccountRequestDto request, CancellationToken cancellationToken = default)
    {
        var normalizedName = request.AccountName.Trim();
        if (await _dbContext.Accounts.AnyAsync(a => a.AccountName.ToLower() == normalizedName.ToLower(), cancellationToken))
            throw new ConflictException($"An account named '{normalizedName}' already exists.");

        var entity = new Account
        {
            AccountName = normalizedName,
            Industry = NullIfWhiteSpace(request.Industry),
            Website = NullIfWhiteSpace(request.Website),
            Phone = NullIfWhiteSpace(request.Phone),
            Email = NullIfWhiteSpace(request.Email)?.ToLowerInvariant(),
            Address = NullIfWhiteSpace(request.Address),
            IsActive = request.IsActive
        };

        _dbContext.Accounts.Add(entity);
        await _dbContext.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Account {AccountId} created ({AccountName})", entity.AccountId, entity.AccountName);
        return await GetByIdAsync(entity.AccountId, cancellationToken);
    }

    public async Task<AccountDetailDto> UpdateAsync(Guid id, SaveAccountRequestDto request, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Accounts.FirstOrDefaultAsync(a => a.AccountId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Account), id);

        var normalizedName = request.AccountName.Trim();
        if (await _dbContext.Accounts.AnyAsync(a => a.AccountId != id && a.AccountName.ToLower() == normalizedName.ToLower(), cancellationToken))
            throw new ConflictException($"Another account named '{normalizedName}' already exists.");

        entity.AccountName = normalizedName;
        entity.Industry = NullIfWhiteSpace(request.Industry);
        entity.Website = NullIfWhiteSpace(request.Website);
        entity.Phone = NullIfWhiteSpace(request.Phone);
        entity.Email = NullIfWhiteSpace(request.Email)?.ToLowerInvariant();
        entity.Address = NullIfWhiteSpace(request.Address);
        entity.IsActive = request.IsActive;

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Account {AccountId} updated", entity.AccountId);
        return await GetByIdAsync(entity.AccountId, cancellationToken);
    }

    public async Task<AccountDetailDto> ToggleActiveAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Accounts.FirstOrDefaultAsync(a => a.AccountId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Account), id);

        entity.IsActive = !entity.IsActive;
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Account {AccountId} active status set to {IsActive}", entity.AccountId, entity.IsActive);
        return await GetByIdAsync(entity.AccountId, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Accounts.FirstOrDefaultAsync(a => a.AccountId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Account), id);

        var contactCount = await _dbContext.Contacts.CountAsync(c => c.AccountId == id, cancellationToken);
        var oppCount = await _dbContext.Opportunities.CountAsync(o => o.AccountId == id, cancellationToken);
        var quoteCount = await _dbContext.Quotes.CountAsync(q => q.AccountId == id, cancellationToken);
        var orderCount = await _dbContext.SalesOrders.CountAsync(o => o.AccountId == id, cancellationToken);
        var invoiceCount = await _dbContext.Invoices.CountAsync(i => i.AccountId == id, cancellationToken);
        var leadRefCount = await _dbContext.Leads.CountAsync(l => l.QualifiedAccountId == id, cancellationToken);

        var blockers = new List<string>();
        if (contactCount > 0) blockers.Add($"{contactCount} contact(s)");
        if (oppCount > 0) blockers.Add($"{oppCount} opportunity(ies)");
        if (quoteCount > 0) blockers.Add($"{quoteCount} quote(s)");
        if (orderCount > 0) blockers.Add($"{orderCount} order(s)");
        if (invoiceCount > 0) blockers.Add($"{invoiceCount} invoice(s)");
        if (leadRefCount > 0) blockers.Add($"{leadRefCount} qualified lead(s)");

        if (blockers.Count > 0)
        {
            throw new BusinessRuleException(
                $"Cannot delete account '{entity.AccountName}' because it is referenced by {string.Join(", ", blockers)}. Deactivate the account instead.");
        }

        entity.IsDeleted = true;
        entity.DeletedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Account {AccountId} soft-deleted", entity.AccountId);
    }

    public async Task<RelatedActivityItemDto> LogActivityAsync(Guid accountId, LogRelatedActivityRequestDto request, CancellationToken cancellationToken = default)
    {
        if (!await _dbContext.Accounts.AnyAsync(a => a.AccountId == accountId, cancellationToken))
            throw new NotFoundException(nameof(Account), accountId);

        return await ActivityHelper.CreateAndSaveAsync(_dbContext, RegardingEntityType.Account, accountId, request, cancellationToken);
    }

    private static string? NullIfWhiteSpace(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

internal static class ActivityHelper
{
    public static async Task<RelatedActivityItemDto> CreateAndSaveAsync(
        SmartSalesDbContext dbContext,
        RegardingEntityType regardingType,
        Guid regardingId,
        LogRelatedActivityRequestDto request,
        CancellationToken cancellationToken)
    {
        var completedAt = request.Status == ActivityStatus.Completed ? DateTime.UtcNow : (DateTime?)null;
        var activity = new Activity
        {
            Subject = request.Subject.Trim(),
            ActivityType = request.ActivityType,
            Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
            DueDate = request.DueDate?.ToUniversalTime(),
            CompletedAt = completedAt,
            Priority = request.Priority,
            Status = request.Status,
            RegardingEntityType = regardingType,
            RegardingEntityId = regardingId
        };

        dbContext.Activities.Add(activity);
        await dbContext.SaveChangesAsync(cancellationToken);

        return new RelatedActivityItemDto(
            activity.ActivityId,
            activity.Subject,
            activity.ActivityType,
            activity.Description,
            activity.DueDate,
            activity.Status,
            activity.RegardingEntityType,
            activity.RegardingEntityId,
            activity.CreatedAt,
            activity.Priority,
            activity.CompletedAt);
    }
}
