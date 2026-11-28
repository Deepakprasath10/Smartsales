using System.Globalization;
using System.Text;
using Microsoft.EntityFrameworkCore;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Data;

namespace SmartSales.Infrastructure.Services;

public class ReportService : IReportService
{
    private readonly SmartSalesDbContext _dbContext;

    public ReportService(SmartSalesDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<DashboardMetricsDto> GetDashboardAsync(
        DateTime? fromDate,
        DateTime? toDate,
        CancellationToken cancellationToken = default)
    {
        var utcNow = DateTime.UtcNow;
        var fromUtc = fromDate?.Date.ToUniversalTime();
        var toExclusiveUtc = toDate?.Date.AddDays(1).ToUniversalTime();

        var leadsQuery = ApplyDateFilter(_dbContext.Leads.AsNoTracking(), l => l.CreatedAt, fromUtc, toExclusiveUtc);
        var oppsQuery = ApplyDateFilter(_dbContext.Opportunities.AsNoTracking(), o => o.CreatedAt, fromUtc, toExclusiveUtc);
        var wonOppsQuery = ApplyDateFilter(
            _dbContext.Opportunities.AsNoTracking().Where(o => o.Status == OpportunityStatus.Won),
            o => o.ActualCloseDate ?? o.ModifiedAt,
            fromUtc,
            toExclusiveUtc);
        var billedInvoicesQuery = ApplyDateFilter(
            _dbContext.Invoices.AsNoTracking().Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled),
            i => i.InvoiceDate,
            fromUtc,
            toExclusiveUtc);
        var paymentsQuery = ApplyDateFilter(_dbContext.InvoicePayments.AsNoTracking(), p => p.PaymentDate, fromUtc, toExclusiveUtc);

        var totalLeads = await leadsQuery.CountAsync(cancellationToken);
        var qualifiedLeads = await leadsQuery.CountAsync(l => l.Status == LeadStatus.Qualified, cancellationToken);
        var conversionRate = totalLeads == 0 ? 0m : Math.Round(qualifiedLeads * 100m / totalLeads, 1);

        var openOpps = await oppsQuery.CountAsync(o => o.Status == OpportunityStatus.Open, cancellationToken);
        var wonOpps = await oppsQuery.CountAsync(o => o.Status == OpportunityStatus.Won, cancellationToken);
        var lostOpps = await oppsQuery.CountAsync(o => o.Status == OpportunityStatus.Lost, cancellationToken);

        var totalOppValue = await oppsQuery.SumAsync(o => (decimal?)o.EstimatedRevenue, cancellationToken) ?? 0m;
        var weightedPipeline = await oppsQuery
            .Where(o => o.Status == OpportunityStatus.Open)
            .SumAsync(o => (decimal?)(o.EstimatedRevenue * o.Probability / 100m), cancellationToken) ?? 0m;

        var totalWonRevenue = await wonOppsQuery
            .SumAsync(o => (decimal?)(o.ActualRevenue ?? o.EstimatedRevenue), cancellationToken) ?? 0m;
        var totalInvoicedRevenue = await billedInvoicesQuery
            .SumAsync(i => (decimal?)i.TotalAmount, cancellationToken) ?? 0m;
        var totalCashCollected = await paymentsQuery
            .SumAsync(p => (decimal?)p.Amount, cancellationToken) ?? 0m;

        var outstandingBalance = await _dbContext.Invoices
            .AsNoTracking()
            .Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled)
            .SumAsync(i => (decimal?)i.BalanceDue, cancellationToken) ?? 0m;

        var overdueActivities = await _dbContext.Activities
            .AsNoTracking()
            .CountAsync(a =>
                a.DueDate.HasValue &&
                a.DueDate.Value < utcNow &&
                (a.Status == ActivityStatus.Open || a.Status == ActivityStatus.InProgress),
                cancellationToken);

        // Sales Growth: current window vs preceding equal window (or current month vs previous month if unfiltered)
        var (curStart, curEndExcl, prevStart, prevEndExcl) = ResolveGrowthWindows(fromUtc, toExclusiveUtc, utcNow);
        var currentPeriodWon = await _dbContext.Opportunities.AsNoTracking()
            .Where(o => o.Status == OpportunityStatus.Won &&
                        (o.ActualCloseDate ?? o.ModifiedAt) >= curStart &&
                        (o.ActualCloseDate ?? o.ModifiedAt) < curEndExcl)
            .SumAsync(o => (decimal?)(o.ActualRevenue ?? o.EstimatedRevenue), cancellationToken) ?? 0m;

        var previousPeriodWon = await _dbContext.Opportunities.AsNoTracking()
            .Where(o => o.Status == OpportunityStatus.Won &&
                        (o.ActualCloseDate ?? o.ModifiedAt) >= prevStart &&
                        (o.ActualCloseDate ?? o.ModifiedAt) < prevEndExcl)
            .SumAsync(o => (decimal?)(o.ActualRevenue ?? o.EstimatedRevenue), cancellationToken) ?? 0m;

        decimal? salesGrowth = previousPeriodWon > 0m
            ? Math.Round((currentPeriodWon - previousPeriodWon) * 100m / previousPeriodWon, 1)
            : null;

        // Charts: SQL-side grouping
        var leadStatusGroups = await leadsQuery
            .GroupBy(l => l.Status)
            .Select(g => new { Label = g.Key, Count = g.Count(), Value = g.Sum(x => x.EstimatedBudget) })
            .ToListAsync(cancellationToken);

        var leadStatusDistribution = Enum.GetValues<LeadStatus>()
            .Select(st =>
            {
                var hit = leadStatusGroups.FirstOrDefault(x => x.Label == st);
                return new ChartCategoryPointDto(st.ToString(), hit?.Count ?? 0, hit?.Value ?? 0m);
            }).ToList();

        var leadSourceGroups = await leadsQuery
            .GroupBy(l => l.LeadSource)
            .Select(g => new { Label = g.Key, Count = g.Count(), Value = g.Sum(x => x.EstimatedBudget) })
            .ToListAsync(cancellationToken);

        var leadSourceDistribution = Enum.GetValues<LeadSource>()
            .Select(src =>
            {
                var hit = leadSourceGroups.FirstOrDefault(x => x.Label == src);
                return new ChartCategoryPointDto(src.ToString(), hit?.Count ?? 0, hit?.Value ?? 0m);
            }).ToList();

        var stageGroups = await oppsQuery
            .Where(o => o.Status == OpportunityStatus.Open)
            .GroupBy(o => o.SalesStage)
            .Select(g => new { Label = g.Key, Count = g.Count(), Value = g.Sum(x => x.EstimatedRevenue) })
            .ToListAsync(cancellationToken);

        var stageDistribution = Enum.GetValues<OpportunityStage>()
            .Select(st =>
            {
                var hit = stageGroups.FirstOrDefault(x => x.Label == st);
                return new ChartCategoryPointDto(st.ToString(), hit?.Count ?? 0, hit?.Value ?? 0m);
            }).ToList();

        var outcomeGroups = await oppsQuery
            .Where(o => o.Status == OpportunityStatus.Won || o.Status == OpportunityStatus.Lost)
            .GroupBy(o => o.Status)
            .Select(g => new
            {
                Label = g.Key,
                Count = g.Count(),
                Value = g.Sum(x => x.ActualRevenue ?? x.EstimatedRevenue)
            })
            .ToListAsync(cancellationToken);

        var wonVsLost = new List<ChartCategoryPointDto>
        {
            new("Won",
                outcomeGroups.FirstOrDefault(x => x.Label == OpportunityStatus.Won)?.Count ?? 0,
                outcomeGroups.FirstOrDefault(x => x.Label == OpportunityStatus.Won)?.Value ?? 0m),
            new("Lost",
                outcomeGroups.FirstOrDefault(x => x.Label == OpportunityStatus.Lost)?.Count ?? 0,
                outcomeGroups.FirstOrDefault(x => x.Label == OpportunityStatus.Lost)?.Value ?? 0m),
        };

        var monthlyBuckets = BuildMonthBuckets(fromUtc, toExclusiveUtc, utcNow);
        var monthlyRevenue = await BuildMonthlyRevenueSeriesAsync(monthlyBuckets, cancellationToken);
        var monthlyOpps = await BuildMonthlyOpportunitySeriesAsync(monthlyBuckets, cancellationToken);

        return new DashboardMetricsDto(
            totalLeads,
            qualifiedLeads,
            conversionRate,
            openOpps,
            wonOpps,
            lostOpps,
            totalOppValue,
            Math.Round(weightedPipeline, 2),
            totalWonRevenue,
            totalInvoicedRevenue,
            totalCashCollected,
            outstandingBalance,
            overdueActivities,
            currentPeriodWon,
            previousPeriodWon,
            salesGrowth,
            monthlyRevenue,
            leadStatusDistribution,
            leadSourceDistribution,
            stageDistribution,
            wonVsLost,
            monthlyOpps);
    }

    public async Task<LeadReportDto> GetLeadReportAsync(
        ReportFilterQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var leads = BuildFilteredLeadsQuery(query);

        var total = await leads.CountAsync(cancellationToken);
        var qualified = await leads.CountAsync(l => l.Status == LeadStatus.Qualified, cancellationToken);
        var disqualified = await leads.CountAsync(l => l.Status == LeadStatus.Disqualified, cancellationToken);
        var totalBudget = await leads.SumAsync(l => (decimal?)l.EstimatedBudget, cancellationToken) ?? 0m;
        var conversionRate = total == 0 ? 0m : Math.Round(qualified * 100m / total, 1);

        var byStatusRaw = await leads.GroupBy(l => l.Status)
            .Select(g => new { g.Key, Count = g.Count(), Value = g.Sum(x => x.EstimatedBudget) })
            .ToListAsync(cancellationToken);
        var byStatus = Enum.GetValues<LeadStatus>()
            .Select(s =>
            {
                var m = byStatusRaw.FirstOrDefault(x => x.Key == s);
                return new ChartCategoryPointDto(s.ToString(), m?.Count ?? 0, m?.Value ?? 0m);
            }).ToList();

        var bySourceRaw = await leads.GroupBy(l => l.LeadSource)
            .Select(g => new { g.Key, Count = g.Count(), Value = g.Sum(x => x.EstimatedBudget) })
            .ToListAsync(cancellationToken);
        var bySource = Enum.GetValues<LeadSource>()
            .Select(s =>
            {
                var m = bySourceRaw.FirstOrDefault(x => x.Key == s);
                return new ChartCategoryPointDto(s.ToString(), m?.Count ?? 0, m?.Value ?? 0m);
            }).ToList();

        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;
        var rows = await leads
            .OrderByDescending(l => l.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(l => new LeadReportRowDto(
                l.LeadId,
                (l.FirstName + " " + l.LastName).Trim(),
                l.CompanyName,
                l.Email,
                l.LeadSource,
                l.Rating,
                l.Status,
                l.EstimatedBudget,
                l.CreatedAt,
                l.QualifiedAt))
            .ToListAsync(cancellationToken);

        return new LeadReportDto(
            total,
            qualified,
            disqualified,
            conversionRate,
            totalBudget,
            byStatus,
            bySource,
            new PagedResultDto<LeadReportRowDto>(rows, page, pageSize, total));
    }

    public async Task<AccountReportDto> GetAccountReportAsync(
        ReportFilterQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var accounts = BuildFilteredAccountsQuery(query);

        var total = await accounts.CountAsync(cancellationToken);
        var active = await accounts.CountAsync(a => a.IsActive, cancellationToken);

        var totals = await accounts
            .Select(a => new
            {
                Invoiced = a.Invoices.Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled).Sum(i => (decimal?)i.TotalAmount) ?? 0m,
                Outstanding = a.Invoices.Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled).Sum(i => (decimal?)i.BalanceDue) ?? 0m
            })
            .ToListAsync(cancellationToken);

        var byIndustryGroups = await accounts
            .GroupBy(a => a.Industry)
            .Select(g => new { Industry = g.Key, Count = g.Count() })
            .OrderByDescending(x => x.Count)
            .ToListAsync(cancellationToken);

        var byIndustryRaw = byIndustryGroups
            .Select(x => new ChartCategoryPointDto(x.Industry ?? "Unspecified", x.Count, 0m))
            .ToList();

        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;
        var rows = await accounts
            .OrderBy(a => a.AccountName)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(a => new AccountReportRowDto(
                a.AccountId,
                a.AccountName,
                a.Industry,
                a.IsActive,
                a.Contacts.Count(),
                a.Opportunities.Count(),
                a.Opportunities.Where(o => o.Status == OpportunityStatus.Open).Sum(o => (decimal?)o.EstimatedRevenue) ?? 0m,
                a.Invoices.Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled).Sum(i => (decimal?)i.TotalAmount) ?? 0m,
                a.Invoices.Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled).Sum(i => (decimal?)i.AmountPaid) ?? 0m,
                a.Invoices.Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled).Sum(i => (decimal?)i.BalanceDue) ?? 0m,
                a.CreatedAt))
            .ToListAsync(cancellationToken);

        return new AccountReportDto(
            total,
            active,
            total - active,
            totals.Sum(t => t.Invoiced),
            totals.Sum(t => t.Outstanding),
            byIndustryRaw,
            new PagedResultDto<AccountReportRowDto>(rows, page, pageSize, total));
    }

    public async Task<ContactReportDto> GetContactReportAsync(
        ReportFilterQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var contacts = BuildFilteredContactsQuery(query);

        var total = await contacts.CountAsync(cancellationToken);
        var active = await contacts.CountAsync(c => c.IsActive, cancellationToken);
        var distinctAccounts = await contacts.Select(c => c.AccountId).Distinct().CountAsync(cancellationToken);

        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;
        var rows = await contacts
            .OrderBy(c => c.LastName).ThenBy(c => c.FirstName)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(c => new ContactReportRowDto(
                c.ContactId,
                (c.FirstName + " " + c.LastName).Trim(),
                c.Email,
                c.Phone,
                c.JobTitle,
                c.AccountId,
                c.Account != null ? c.Account.AccountName : string.Empty,
                c.IsActive,
                c.PrimaryForOpportunities.Count(),
                c.CreatedAt))
            .ToListAsync(cancellationToken);

        return new ContactReportDto(
            total,
            active,
            total - active,
            distinctAccounts,
            new PagedResultDto<ContactReportRowDto>(rows, page, pageSize, total));
    }

    public async Task<OpportunityReportDto> GetOpportunityReportAsync(
        ReportFilterQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var opps = BuildFilteredOpportunitiesQuery(query);

        var total = await opps.CountAsync(cancellationToken);
        var openCount = await opps.CountAsync(o => o.Status == OpportunityStatus.Open, cancellationToken);
        var wonCount = await opps.CountAsync(o => o.Status == OpportunityStatus.Won, cancellationToken);
        var lostCount = await opps.CountAsync(o => o.Status == OpportunityStatus.Lost, cancellationToken);
        var totalValue = await opps.SumAsync(o => (decimal?)o.EstimatedRevenue, cancellationToken) ?? 0m;
        var weightedPipeline = await opps
            .Where(o => o.Status == OpportunityStatus.Open)
            .SumAsync(o => (decimal?)(o.EstimatedRevenue * o.Probability / 100m), cancellationToken) ?? 0m;
        var totalWon = await opps
            .Where(o => o.Status == OpportunityStatus.Won)
            .SumAsync(o => (decimal?)(o.ActualRevenue ?? o.EstimatedRevenue), cancellationToken) ?? 0m;

        var decided = wonCount + lostCount;
        var winRate = decided == 0 ? 0m : Math.Round(wonCount * 100m / decided, 1);

        var byStageRaw = await opps.GroupBy(o => o.SalesStage)
            .Select(g => new { g.Key, Count = g.Count(), Value = g.Sum(x => x.EstimatedRevenue) })
            .ToListAsync(cancellationToken);
        var byStage = Enum.GetValues<OpportunityStage>()
            .Select(s =>
            {
                var m = byStageRaw.FirstOrDefault(x => x.Key == s);
                return new ChartCategoryPointDto(s.ToString(), m?.Count ?? 0, m?.Value ?? 0m);
            }).ToList();

        var wonVsLost = new List<ChartCategoryPointDto>
        {
            new("Won", wonCount, totalWon),
            new("Lost", lostCount, await opps.Where(o => o.Status == OpportunityStatus.Lost).SumAsync(o => (decimal?)o.EstimatedRevenue, cancellationToken) ?? 0m)
        };

        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;
        var rawRows = await opps
            .OrderByDescending(o => o.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(o => new
            {
                o.OpportunityId,
                o.Name,
                AccountName = o.Account != null ? o.Account.AccountName : string.Empty,
                PrimaryContactName = o.PrimaryContact != null ? o.PrimaryContact.FirstName + " " + o.PrimaryContact.LastName : null,
                o.SalesStage,
                o.Status,
                o.EstimatedRevenue,
                o.ActualRevenue,
                o.Probability,
                o.ExpectedCloseDate,
                o.CreatedAt
            })
            .ToListAsync(cancellationToken);

        var rows = rawRows.Select(o => new OpportunityReportRowDto(
            o.OpportunityId,
            o.Name,
            o.AccountName,
            o.PrimaryContactName,
            o.SalesStage,
            o.Status,
            o.EstimatedRevenue,
            o.ActualRevenue,
            o.Probability,
            Math.Round(o.EstimatedRevenue * o.Probability / 100m, 2, MidpointRounding.AwayFromZero),
            o.ExpectedCloseDate,
            o.CreatedAt)).ToList();

        return new OpportunityReportDto(
            total,
            openCount,
            wonCount,
            lostCount,
            totalValue,
            Math.Round(weightedPipeline, 2),
            totalWon,
            winRate,
            byStage,
            wonVsLost,
            new PagedResultDto<OpportunityReportRowDto>(rows, page, pageSize, total));
    }

    public async Task<SalesRevenueReportDto> GetSalesRevenueReportAsync(
        ReportFilterQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var utcNow = DateTime.UtcNow;
        var fromUtc = query.UtcFrom;
        var toExcl = query.UtcToExclusive;

        var wonRev = await ApplyDateFilter(
                _dbContext.Opportunities.AsNoTracking().Where(o => o.Status == OpportunityStatus.Won),
                o => o.ActualCloseDate ?? o.ModifiedAt, fromUtc, toExcl)
            .SumAsync(o => (decimal?)(o.ActualRevenue ?? o.EstimatedRevenue), cancellationToken) ?? 0m;

        var orderedRev = await ApplyDateFilter(
                _dbContext.SalesOrders.AsNoTracking().Where(o => o.Status != SalesOrderStatus.Cancelled),
                o => o.OrderDate, fromUtc, toExcl)
            .SumAsync(o => (decimal?)o.TotalAmount, cancellationToken) ?? 0m;

        var billedInvQuery = ApplyDateFilter(
            _dbContext.Invoices.AsNoTracking().Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled),
            i => i.InvoiceDate, fromUtc, toExcl);

        var invoicedRev = await billedInvQuery.SumAsync(i => (decimal?)i.TotalAmount, cancellationToken) ?? 0m;

        var cashCollected = await ApplyDateFilter(
                _dbContext.InvoicePayments.AsNoTracking(),
                p => p.PaymentDate, fromUtc, toExcl)
            .SumAsync(p => (decimal?)p.Amount, cancellationToken) ?? 0m;

        var outstandingBalance = await billedInvQuery.SumAsync(i => (decimal?)i.BalanceDue, cancellationToken) ?? 0m;

        var (curStart, curEndExcl, prevStart, prevEndExcl) = ResolveGrowthWindows(fromUtc, toExcl, utcNow);
        var curWon = await _dbContext.Opportunities.AsNoTracking()
            .Where(o => o.Status == OpportunityStatus.Won &&
                        (o.ActualCloseDate ?? o.ModifiedAt) >= curStart &&
                        (o.ActualCloseDate ?? o.ModifiedAt) < curEndExcl)
            .SumAsync(o => (decimal?)(o.ActualRevenue ?? o.EstimatedRevenue), cancellationToken) ?? 0m;

        var prevWon = await _dbContext.Opportunities.AsNoTracking()
            .Where(o => o.Status == OpportunityStatus.Won &&
                        (o.ActualCloseDate ?? o.ModifiedAt) >= prevStart &&
                        (o.ActualCloseDate ?? o.ModifiedAt) < prevEndExcl)
            .SumAsync(o => (decimal?)(o.ActualRevenue ?? o.EstimatedRevenue), cancellationToken) ?? 0m;

        decimal? growth = prevWon > 0m ? Math.Round((curWon - prevWon) * 100m / prevWon, 1) : null;

        var buckets = BuildMonthBuckets(fromUtc, toExcl, utcNow);
        var monthly = await BuildMonthlyRevenueSeriesAsync(buckets, cancellationToken);

        var accountRowsAll = await BuildAccountSalesRevenueRowsAsync(fromUtc, toExcl, cancellationToken);
        var totalAccounts = accountRowsAll.Count;
        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;
        var pagedAccounts = accountRowsAll.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return new SalesRevenueReportDto(
            wonRev,
            orderedRev,
            invoicedRev,
            cashCollected,
            outstandingBalance,
            curWon,
            prevWon,
            growth,
            monthly,
            new PagedResultDto<AccountSalesRevenueRowDto>(pagedAccounts, page, pageSize, totalAccounts));
    }

    public async Task<QuoteReportDto> GetQuoteReportAsync(
        ReportFilterQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var quotes = BuildFilteredQuotesQuery(query);

        var total = await quotes.CountAsync(cancellationToken);
        var draft = await quotes.CountAsync(q => q.Status == QuoteStatus.Draft, cancellationToken);
        var active = await quotes.CountAsync(q => q.Status == QuoteStatus.Active, cancellationToken);
        var accepted = await quotes.CountAsync(q => q.Status == QuoteStatus.Accepted, cancellationToken);
        var rejectedOrExpired = await quotes.CountAsync(q =>
            q.Status == QuoteStatus.Rejected || q.Status == QuoteStatus.Expired || q.Status == QuoteStatus.Cancelled,
            cancellationToken);
        var acceptedValue = await quotes.Where(q => q.Status == QuoteStatus.Accepted)
            .SumAsync(q => (decimal?)q.TotalAmount, cancellationToken) ?? 0m;

        var decided = accepted + rejectedOrExpired;
        var acceptanceRate = decided == 0 ? 0m : Math.Round(accepted * 100m / decided, 1);

        var byStatusRaw = await quotes.GroupBy(q => q.Status)
            .Select(g => new { g.Key, Count = g.Count(), Value = g.Sum(x => x.TotalAmount) })
            .ToListAsync(cancellationToken);
        var byStatus = Enum.GetValues<QuoteStatus>()
            .Select(s =>
            {
                var m = byStatusRaw.FirstOrDefault(x => x.Key == s);
                return new ChartCategoryPointDto(s.ToString(), m?.Count ?? 0, m?.Value ?? 0m);
            }).ToList();

        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;
        var rows = await quotes
            .OrderByDescending(q => q.QuoteDate)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(q => new QuoteReportRowDto(
                q.QuoteId,
                q.QuoteNumber,
                q.Account != null ? q.Account.AccountName : string.Empty,
                q.Opportunity != null ? q.Opportunity.Name : string.Empty,
                q.Status,
                q.PriceList != null ? q.PriceList.Currency : "USD",
                q.Subtotal,
                q.Discount,
                q.Tax,
                q.TotalAmount,
                q.QuoteDate,
                q.ExpiryDate))
            .ToListAsync(cancellationToken);

        return new QuoteReportDto(
            total,
            draft,
            active,
            accepted,
            rejectedOrExpired,
            acceptedValue,
            acceptanceRate,
            byStatus,
            new PagedResultDto<QuoteReportRowDto>(rows, page, pageSize, total));
    }

    public async Task<InvoiceReportDto> GetInvoiceReportAsync(
        ReportFilterQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var utcNow = DateTime.UtcNow;
        var invoices = BuildFilteredInvoicesQuery(query);

        var total = await invoices.CountAsync(cancellationToken);
        var paid = await invoices.CountAsync(i => i.Status == InvoiceStatus.Paid, cancellationToken);
        var overdue = await invoices.CountAsync(i =>
            i.Status == InvoiceStatus.Overdue ||
            (i.BalanceDue > 0 && i.DueDate.HasValue && i.DueDate.Value < utcNow &&
             (i.Status == InvoiceStatus.Issued || i.Status == InvoiceStatus.PartiallyPaid)),
            cancellationToken);

        var billedQuery = invoices.Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled);
        var totalInvoiced = await billedQuery.SumAsync(i => (decimal?)i.TotalAmount, cancellationToken) ?? 0m;
        var totalCollected = await billedQuery.SumAsync(i => (decimal?)i.AmountPaid, cancellationToken) ?? 0m;
        var totalOutstanding = await billedQuery.SumAsync(i => (decimal?)i.BalanceDue, cancellationToken) ?? 0m;

        var byStatusRaw = await invoices.GroupBy(i => i.Status)
            .Select(g => new { g.Key, Count = g.Count(), Value = g.Sum(x => x.TotalAmount) })
            .ToListAsync(cancellationToken);
        var byStatus = Enum.GetValues<InvoiceStatus>()
            .Select(s =>
            {
                var m = byStatusRaw.FirstOrDefault(x => x.Key == s);
                return new ChartCategoryPointDto(s.ToString(), m?.Count ?? 0, m?.Value ?? 0m);
            }).ToList();

        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;
        var rowsRaw = await invoices
            .OrderByDescending(i => i.InvoiceDate)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(i => new
            {
                i.InvoiceId,
                i.InvoiceNumber,
                OrderNumber = i.SalesOrder != null ? i.SalesOrder.OrderNumber : string.Empty,
                AccountName = i.Account != null ? i.Account.AccountName : string.Empty,
                i.Status,
                i.Currency,
                i.InvoiceDate,
                i.DueDate,
                i.TotalAmount,
                i.AmountPaid,
                i.BalanceDue
            })
            .ToListAsync(cancellationToken);

        var rows = rowsRaw.Select(i => new InvoiceReportRowDto(
            i.InvoiceId,
            i.InvoiceNumber,
            i.OrderNumber,
            i.AccountName,
            i.Status,
            i.Currency,
            i.InvoiceDate,
            i.DueDate,
            i.TotalAmount,
            i.AmountPaid,
            i.BalanceDue,
            i.Status == InvoiceStatus.Overdue ||
            (i.BalanceDue > 0 && i.DueDate.HasValue && i.DueDate.Value < utcNow &&
             (i.Status == InvoiceStatus.Issued || i.Status == InvoiceStatus.PartiallyPaid)))).ToList();

        return new InvoiceReportDto(
            total,
            paid,
            overdue,
            totalInvoiced,
            totalCollected,
            totalOutstanding,
            byStatus,
            new PagedResultDto<InvoiceReportRowDto>(rows, page, pageSize, total));
    }

    public async Task<ActivityReportDto> GetActivityReportAsync(
        ReportFilterQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var utcNow = DateTime.UtcNow;
        var activities = BuildFilteredActivitiesQuery(query);

        var total = await activities.CountAsync(cancellationToken);
        var open = await activities.CountAsync(a => a.Status == ActivityStatus.Open, cancellationToken);
        var inProgress = await activities.CountAsync(a => a.Status == ActivityStatus.InProgress, cancellationToken);
        var completed = await activities.CountAsync(a => a.Status == ActivityStatus.Completed, cancellationToken);
        var overdue = await activities.CountAsync(a =>
            a.DueDate.HasValue && a.DueDate.Value < utcNow &&
            (a.Status == ActivityStatus.Open || a.Status == ActivityStatus.InProgress),
            cancellationToken);
        var completionRate = total == 0 ? 0m : Math.Round(completed * 100m / total, 1);

        var byTypeRaw = await activities.GroupBy(a => a.ActivityType)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToListAsync(cancellationToken);
        var byType = Enum.GetValues<ActivityType>()
            .Select(t => new ChartCategoryPointDto(t.ToString(), byTypeRaw.FirstOrDefault(x => x.Key == t)?.Count ?? 0, 0m))
            .ToList();

        var byStatusRaw = await activities.GroupBy(a => a.Status)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToListAsync(cancellationToken);
        var byStatus = Enum.GetValues<ActivityStatus>()
            .Select(s => new ChartCategoryPointDto(s.ToString(), byStatusRaw.FirstOrDefault(x => x.Key == s)?.Count ?? 0, 0m))
            .ToList();

        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;
        var rowsRaw = await activities
            .OrderByDescending(a => a.CreatedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(a => new
            {
                a.ActivityId,
                a.Subject,
                a.ActivityType,
                a.Priority,
                a.Status,
                a.RegardingEntityType,
                a.RegardingEntityId,
                a.DueDate,
                a.CompletedAt,
                a.CreatedAt
            })
            .ToListAsync(cancellationToken);

        var rows = rowsRaw.Select(a => new ActivityReportRowDto(
            a.ActivityId,
            a.Subject,
            a.ActivityType,
            a.Priority,
            a.Status,
            a.RegardingEntityType,
            a.RegardingEntityId,
            a.DueDate,
            a.CompletedAt,
            a.DueDate.HasValue && a.DueDate.Value < utcNow &&
            (a.Status == ActivityStatus.Open || a.Status == ActivityStatus.InProgress),
            a.CreatedAt)).ToList();

        return new ActivityReportDto(
            total,
            open,
            inProgress,
            completed,
            overdue,
            completionRate,
            byType,
            byStatus,
            new PagedResultDto<ActivityReportRowDto>(rows, page, pageSize, total));
    }

    public async Task<(byte[] Content, string FileName)> ExportCsvAsync(
        string reportType,
        ReportFilterQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var csv = new StringBuilder();
        var key = reportType.Trim().ToLowerInvariant();
        var stamp = DateTime.UtcNow.ToString("yyyyMMdd");

        switch (key)
        {
            case "leads":
            {
                var rows = await BuildFilteredLeadsQuery(query).OrderByDescending(l => l.CreatedAt)
                    .Select(l => new
                    {
                        Name = (l.FirstName + " " + l.LastName).Trim(),
                        l.CompanyName,
                        l.Email,
                        l.LeadSource,
                        l.Rating,
                        l.Status,
                        l.EstimatedBudget,
                        l.CreatedAt
                    })
                    .ToListAsync(cancellationToken);
                csv.AppendLine("Name,Company,Email,Source,Rating,Status,EstimatedBudget,CreatedAtUtc");
                foreach (var r in rows)
                    AppendCsvRow(csv, r.Name, r.CompanyName, r.Email, r.LeadSource, r.Rating, r.Status, r.EstimatedBudget, r.CreatedAt.ToString("O"));
                return (Encoding.UTF8.GetBytes(csv.ToString()), $"smartsales-leads-report-{stamp}.csv");
            }
            case "accounts":
            {
                var rows = await BuildFilteredAccountsQuery(query).OrderBy(a => a.AccountName)
                    .Select(a => new
                    {
                        a.AccountName,
                        a.Industry,
                        a.IsActive,
                        Contacts = a.Contacts.Count(),
                        Opportunities = a.Opportunities.Count(),
                        Invoiced = a.Invoices.Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled).Sum(i => (decimal?)i.TotalAmount) ?? 0m,
                        Collected = a.Invoices.Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled).Sum(i => (decimal?)i.AmountPaid) ?? 0m,
                        Outstanding = a.Invoices.Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled).Sum(i => (decimal?)i.BalanceDue) ?? 0m
                    })
                    .ToListAsync(cancellationToken);
                csv.AppendLine("AccountName,Industry,IsActive,Contacts,Opportunities,InvoicedRevenue,CashCollected,OutstandingBalance");
                foreach (var r in rows)
                    AppendCsvRow(csv, r.AccountName, r.Industry, r.IsActive, r.Contacts, r.Opportunities, r.Invoiced, r.Collected, r.Outstanding);
                return (Encoding.UTF8.GetBytes(csv.ToString()), $"smartsales-accounts-report-{stamp}.csv");
            }
            case "contacts":
            {
                var rows = await BuildFilteredContactsQuery(query).OrderBy(c => c.LastName).ThenBy(c => c.FirstName)
                    .Select(c => new
                    {
                        Name = (c.FirstName + " " + c.LastName).Trim(),
                        c.Email,
                        c.Phone,
                        c.JobTitle,
                        Account = c.Account != null ? c.Account.AccountName : string.Empty,
                        c.IsActive
                    })
                    .ToListAsync(cancellationToken);
                csv.AppendLine("FullName,Email,Phone,JobTitle,Account,IsActive");
                foreach (var r in rows)
                    AppendCsvRow(csv, r.Name, r.Email, r.Phone, r.JobTitle, r.Account, r.IsActive);
                return (Encoding.UTF8.GetBytes(csv.ToString()), $"smartsales-contacts-report-{stamp}.csv");
            }
            case "opportunities":
            {
                var rows = await BuildFilteredOpportunitiesQuery(query).OrderByDescending(o => o.CreatedAt)
                    .Select(o => new
                    {
                        o.Name,
                        Account = o.Account != null ? o.Account.AccountName : string.Empty,
                        o.SalesStage,
                        o.Status,
                        o.EstimatedRevenue,
                        o.ActualRevenue,
                        o.Probability,
                        o.ExpectedCloseDate
                    })
                    .ToListAsync(cancellationToken);
                csv.AppendLine("Opportunity,Account,SalesStage,Status,EstimatedRevenue,ActualRevenue,Probability,WeightedRevenue,ExpectedCloseDate");
                foreach (var r in rows)
                {
                    var weighted = Math.Round(r.EstimatedRevenue * r.Probability / 100m, 2);
                    AppendCsvRow(csv, r.Name, r.Account, r.SalesStage, r.Status, r.EstimatedRevenue, r.ActualRevenue, r.Probability, weighted, r.ExpectedCloseDate?.ToString("yyyy-MM-dd"));
                }
                return (Encoding.UTF8.GetBytes(csv.ToString()), $"smartsales-opportunities-report-{stamp}.csv");
            }
            case "sales-revenue":
            {
                var rows = await BuildAccountSalesRevenueRowsAsync(query.UtcFrom, query.UtcToExclusive, cancellationToken);
                csv.AppendLine("Account,WonRevenue,OrderedRevenue,InvoicedRevenue,CashCollected,OutstandingBalance");
                foreach (var r in rows)
                    AppendCsvRow(csv, r.AccountName, r.WonRevenue, r.OrderedRevenue, r.InvoicedRevenue, r.CashCollected, r.OutstandingBalance);
                return (Encoding.UTF8.GetBytes(csv.ToString()), $"smartsales-sales-revenue-report-{stamp}.csv");
            }
            case "quotes":
            {
                var rows = await BuildFilteredQuotesQuery(query).OrderByDescending(q => q.QuoteDate)
                    .Select(q => new
                    {
                        q.QuoteNumber,
                        Account = q.Account != null ? q.Account.AccountName : string.Empty,
                        Opportunity = q.Opportunity != null ? q.Opportunity.Name : string.Empty,
                        q.Status,
                        Currency = q.PriceList != null ? q.PriceList.Currency : "USD",
                        q.Subtotal,
                        q.Discount,
                        q.Tax,
                        q.TotalAmount,
                        q.QuoteDate
                    })
                    .ToListAsync(cancellationToken);
                csv.AppendLine("QuoteNumber,Account,Opportunity,Status,Currency,Subtotal,Discount,Tax,TotalAmount,QuoteDateUtc");
                foreach (var r in rows)
                    AppendCsvRow(csv, r.QuoteNumber, r.Account, r.Opportunity, r.Status, r.Currency, r.Subtotal, r.Discount, r.Tax, r.TotalAmount, r.QuoteDate.ToString("yyyy-MM-dd"));
                return (Encoding.UTF8.GetBytes(csv.ToString()), $"smartsales-quotes-report-{stamp}.csv");
            }
            case "invoices":
            {
                var rows = await BuildFilteredInvoicesQuery(query).OrderByDescending(i => i.InvoiceDate)
                    .Select(i => new
                    {
                        i.InvoiceNumber,
                        Order = i.SalesOrder != null ? i.SalesOrder.OrderNumber : string.Empty,
                        Account = i.Account != null ? i.Account.AccountName : string.Empty,
                        i.Status,
                        i.Currency,
                        i.TotalAmount,
                        i.AmountPaid,
                        i.BalanceDue,
                        i.InvoiceDate,
                        i.DueDate
                    })
                    .ToListAsync(cancellationToken);
                csv.AppendLine("InvoiceNumber,OrderNumber,Account,Status,Currency,TotalAmount,AmountPaid,BalanceDue,InvoiceDate,DueDate");
                foreach (var r in rows)
                    AppendCsvRow(csv, r.InvoiceNumber, r.Order, r.Account, r.Status, r.Currency, r.TotalAmount, r.AmountPaid, r.BalanceDue, r.InvoiceDate.ToString("yyyy-MM-dd"), r.DueDate?.ToString("yyyy-MM-dd"));
                return (Encoding.UTF8.GetBytes(csv.ToString()), $"smartsales-invoices-report-{stamp}.csv");
            }
            case "activities":
            {
                var rows = await BuildFilteredActivitiesQuery(query).OrderByDescending(a => a.CreatedAt)
                    .Select(a => new
                    {
                        a.Subject,
                        a.ActivityType,
                        a.Priority,
                        a.Status,
                        a.RegardingEntityType,
                        a.DueDate,
                        a.CompletedAt,
                        a.CreatedAt
                    })
                    .ToListAsync(cancellationToken);
                csv.AppendLine("Subject,ActivityType,Priority,Status,RegardingType,DueDateUtc,CompletedAtUtc,CreatedAtUtc");
                foreach (var r in rows)
                    AppendCsvRow(csv, r.Subject, r.ActivityType, r.Priority, r.Status, r.RegardingEntityType, r.DueDate?.ToString("O"), r.CompletedAt?.ToString("O"), r.CreatedAt.ToString("O"));
                return (Encoding.UTF8.GetBytes(csv.ToString()), $"smartsales-activities-report-{stamp}.csv");
            }
            default:
                throw new BusinessRuleException($"Unknown report type '{reportType}'.");
        }
    }

    private IQueryable<Lead> BuildFilteredLeadsQuery(ReportFilterQueryDto query)
    {
        var q = ApplyDateFilter(_dbContext.Leads.AsNoTracking(), l => l.CreatedAt, query.UtcFrom, query.UtcToExclusive);
        if (query.LeadSource.HasValue) q = q.Where(l => l.LeadSource == query.LeadSource.Value);
        if (!string.IsNullOrWhiteSpace(query.Status) && Enum.TryParse<LeadStatus>(query.Status, true, out var parsed))
            q = q.Where(l => l.Status == parsed);
        return q;
    }

    private IQueryable<Account> BuildFilteredAccountsQuery(ReportFilterQueryDto query)
    {
        var q = ApplyDateFilter(_dbContext.Accounts.AsNoTracking(), a => a.CreatedAt, query.UtcFrom, query.UtcToExclusive);
        if (string.Equals(query.Status, "Active", StringComparison.OrdinalIgnoreCase)) q = q.Where(a => a.IsActive);
        else if (string.Equals(query.Status, "Inactive", StringComparison.OrdinalIgnoreCase)) q = q.Where(a => !a.IsActive);
        return q;
    }

    private IQueryable<Contact> BuildFilteredContactsQuery(ReportFilterQueryDto query)
    {
        var q = ApplyDateFilter(_dbContext.Contacts.AsNoTracking(), c => c.CreatedAt, query.UtcFrom, query.UtcToExclusive);
        if (string.Equals(query.Status, "Active", StringComparison.OrdinalIgnoreCase)) q = q.Where(c => c.IsActive);
        else if (string.Equals(query.Status, "Inactive", StringComparison.OrdinalIgnoreCase)) q = q.Where(c => !c.IsActive);
        return q;
    }

    private IQueryable<Opportunity> BuildFilteredOpportunitiesQuery(ReportFilterQueryDto query)
    {
        var q = ApplyDateFilter(_dbContext.Opportunities.AsNoTracking(), o => o.CreatedAt, query.UtcFrom, query.UtcToExclusive);
        if (query.SalesStage.HasValue) q = q.Where(o => o.SalesStage == query.SalesStage.Value);
        if (!string.IsNullOrWhiteSpace(query.Status) && Enum.TryParse<OpportunityStatus>(query.Status, true, out var parsed))
            q = q.Where(o => o.Status == parsed);
        return q;
    }

    private IQueryable<Quote> BuildFilteredQuotesQuery(ReportFilterQueryDto query)
    {
        var q = ApplyDateFilter(_dbContext.Quotes.AsNoTracking(), x => x.QuoteDate, query.UtcFrom, query.UtcToExclusive);
        if (!string.IsNullOrWhiteSpace(query.Status) && Enum.TryParse<QuoteStatus>(query.Status, true, out var parsed))
            q = q.Where(x => x.Status == parsed);
        return q;
    }

    private IQueryable<Invoice> BuildFilteredInvoicesQuery(ReportFilterQueryDto query)
    {
        var q = ApplyDateFilter(_dbContext.Invoices.AsNoTracking(), i => i.InvoiceDate, query.UtcFrom, query.UtcToExclusive);
        if (!string.IsNullOrWhiteSpace(query.Status) && Enum.TryParse<InvoiceStatus>(query.Status, true, out var parsed))
            q = q.Where(i => i.Status == parsed);
        return q;
    }

    private IQueryable<Activity> BuildFilteredActivitiesQuery(ReportFilterQueryDto query)
    {
        var q = ApplyDateFilter(_dbContext.Activities.AsNoTracking(), a => a.CreatedAt, query.UtcFrom, query.UtcToExclusive);
        if (!string.IsNullOrWhiteSpace(query.Status) && Enum.TryParse<ActivityStatus>(query.Status, true, out var parsed))
            q = q.Where(a => a.Status == parsed);
        return q;
    }

    private async Task<List<AccountSalesRevenueRowDto>> BuildAccountSalesRevenueRowsAsync(
        DateTime? fromUtc,
        DateTime? toExcl,
        CancellationToken cancellationToken)
    {
        var accounts = await _dbContext.Accounts.AsNoTracking()
            .Select(a => new { a.AccountId, a.AccountName })
            .OrderBy(a => a.AccountName)
            .ToListAsync(cancellationToken);

        var wonByAcc = await ApplyDateFilter(
                _dbContext.Opportunities.AsNoTracking().Where(o => o.Status == OpportunityStatus.Won),
                o => o.ActualCloseDate ?? o.ModifiedAt, fromUtc, toExcl)
            .GroupBy(o => o.AccountId)
            .Select(g => new { AccountId = g.Key, Amount = g.Sum(x => x.ActualRevenue ?? x.EstimatedRevenue) })
            .ToDictionaryAsync(x => x.AccountId, x => x.Amount, cancellationToken);

        var ordByAcc = await ApplyDateFilter(
                _dbContext.SalesOrders.AsNoTracking().Where(o => o.Status != SalesOrderStatus.Cancelled),
                o => o.OrderDate, fromUtc, toExcl)
            .GroupBy(o => o.AccountId)
            .Select(g => new { AccountId = g.Key, Amount = g.Sum(x => x.TotalAmount) })
            .ToDictionaryAsync(x => x.AccountId, x => x.Amount, cancellationToken);

        var invByAcc = await ApplyDateFilter(
                _dbContext.Invoices.AsNoTracking().Where(i => i.Status != InvoiceStatus.Draft && i.Status != InvoiceStatus.Cancelled),
                i => i.InvoiceDate, fromUtc, toExcl)
            .GroupBy(i => i.AccountId)
            .Select(g => new { AccountId = g.Key, Billed = g.Sum(x => x.TotalAmount), Balance = g.Sum(x => x.BalanceDue) })
            .ToDictionaryAsync(x => x.AccountId, cancellationToken);

        var cashByAcc = await ApplyDateFilter(
                _dbContext.InvoicePayments.AsNoTracking().Where(p => p.Invoice != null),
                p => p.PaymentDate, fromUtc, toExcl)
            .GroupBy(p => p.Invoice!.AccountId)
            .Select(g => new { AccountId = g.Key, Cash = g.Sum(x => x.Amount) })
            .ToDictionaryAsync(x => x.AccountId, x => x.Cash, cancellationToken);

        return accounts.Select(a =>
        {
            wonByAcc.TryGetValue(a.AccountId, out var won);
            ordByAcc.TryGetValue(a.AccountId, out var ord);
            invByAcc.TryGetValue(a.AccountId, out var inv);
            cashByAcc.TryGetValue(a.AccountId, out var cash);
            return new AccountSalesRevenueRowDto(
                a.AccountId,
                a.AccountName,
                won,
                ord,
                inv?.Billed ?? 0m,
                cash,
                inv?.Balance ?? 0m);
        }).ToList();
    }

    private async Task<List<MonthlyRevenuePointDto>> BuildMonthlyRevenueSeriesAsync(
        List<(int Year, int Month, string Key, string Label)> buckets,
        CancellationToken cancellationToken)
    {
        if (buckets.Count == 0) return [];
        var minDate = new DateTime(buckets[0].Year, buckets[0].Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var last = buckets[^1];
        var maxExcl = new DateTime(last.Year, last.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(1);

        var wonMonthly = await _dbContext.Opportunities.AsNoTracking()
            .Where(o => o.Status == OpportunityStatus.Won &&
                        (o.ActualCloseDate ?? o.ModifiedAt) >= minDate &&
                        (o.ActualCloseDate ?? o.ModifiedAt) < maxExcl)
            .GroupBy(o => new { (o.ActualCloseDate ?? o.ModifiedAt).Year, (o.ActualCloseDate ?? o.ModifiedAt).Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Amount = g.Sum(x => x.ActualRevenue ?? x.EstimatedRevenue) })
            .ToListAsync(cancellationToken);

        var invMonthly = await _dbContext.Invoices.AsNoTracking()
            .Where(i => i.Status != InvoiceStatus.Draft &&
                        i.Status != InvoiceStatus.Cancelled &&
                        i.InvoiceDate >= minDate &&
                        i.InvoiceDate < maxExcl)
            .GroupBy(i => new { i.InvoiceDate.Year, i.InvoiceDate.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Amount = g.Sum(x => x.TotalAmount) })
            .ToListAsync(cancellationToken);

        var cashMonthly = await _dbContext.InvoicePayments.AsNoTracking()
            .Where(p => p.PaymentDate >= minDate && p.PaymentDate < maxExcl)
            .GroupBy(p => new { p.PaymentDate.Year, p.PaymentDate.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Amount = g.Sum(x => x.Amount) })
            .ToListAsync(cancellationToken);

        return buckets.Select(b => new MonthlyRevenuePointDto(
            b.Key,
            b.Label,
            wonMonthly.FirstOrDefault(x => x.Year == b.Year && x.Month == b.Month)?.Amount ?? 0m,
            invMonthly.FirstOrDefault(x => x.Year == b.Year && x.Month == b.Month)?.Amount ?? 0m,
            cashMonthly.FirstOrDefault(x => x.Year == b.Year && x.Month == b.Month)?.Amount ?? 0m)).ToList();
    }

    private async Task<List<MonthlyOpportunityPointDto>> BuildMonthlyOpportunitySeriesAsync(
        List<(int Year, int Month, string Key, string Label)> buckets,
        CancellationToken cancellationToken)
    {
        if (buckets.Count == 0) return [];
        var minDate = new DateTime(buckets[0].Year, buckets[0].Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var last = buckets[^1];
        var maxExcl = new DateTime(last.Year, last.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(1);

        var oppMonthly = await _dbContext.Opportunities.AsNoTracking()
            .Where(o => o.CreatedAt >= minDate && o.CreatedAt < maxExcl)
            .GroupBy(o => new { o.CreatedAt.Year, o.CreatedAt.Month })
            .Select(g => new { g.Key.Year, g.Key.Month, Count = g.Count(), Value = g.Sum(x => x.EstimatedRevenue) })
            .ToListAsync(cancellationToken);

        return buckets.Select(b =>
        {
            var hit = oppMonthly.FirstOrDefault(x => x.Year == b.Year && x.Month == b.Month);
            return new MonthlyOpportunityPointDto(b.Key, b.Label, hit?.Count ?? 0, hit?.Value ?? 0m);
        }).ToList();
    }

    private static List<(int Year, int Month, string Key, string Label)> BuildMonthBuckets(
        DateTime? fromUtc,
        DateTime? toExcl,
        DateTime utcNow)
    {
        var endMonth = toExcl.HasValue
            ? new DateTime(toExcl.Value.AddTicks(-1).Year, toExcl.Value.AddTicks(-1).Month, 1, 0, 0, 0, DateTimeKind.Utc)
            : new DateTime(utcNow.Year, utcNow.Month, 1, 0, 0, 0, DateTimeKind.Utc);

        var startMonth = fromUtc.HasValue
            ? new DateTime(fromUtc.Value.Year, fromUtc.Value.Month, 1, 0, 0, 0, DateTimeKind.Utc)
            : endMonth.AddMonths(-5);

        if (startMonth > endMonth) startMonth = endMonth;

        var list = new List<(int, int, string, string)>();
        var cursor = startMonth;
        while (cursor <= endMonth && list.Count < 24)
        {
            list.Add((cursor.Year, cursor.Month, cursor.ToString("yyyy-MM", CultureInfo.InvariantCulture),
                cursor.ToString("MMM yyyy", CultureInfo.InvariantCulture)));
            cursor = cursor.AddMonths(1);
        }
        return list;
    }

    private static (DateTime CurStart, DateTime CurEndExcl, DateTime PrevStart, DateTime PrevEndExcl) ResolveGrowthWindows(
        DateTime? fromUtc,
        DateTime? toExcl,
        DateTime utcNow)
    {
        if (fromUtc.HasValue && toExcl.HasValue && toExcl.Value > fromUtc.Value)
        {
            var span = toExcl.Value - fromUtc.Value;
            return (fromUtc.Value, toExcl.Value, fromUtc.Value - span, fromUtc.Value);
        }

        var currentMonthStart = new DateTime(utcNow.Year, utcNow.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        return (currentMonthStart, currentMonthStart.AddMonths(1), currentMonthStart.AddMonths(-1), currentMonthStart);
    }

    private static IQueryable<T> ApplyDateFilter<T>(
        IQueryable<T> source,
        System.Linq.Expressions.Expression<Func<T, DateTime>> dateSelector,
        DateTime? fromUtc,
        DateTime? toExclusiveUtc)
    {
        if (fromUtc.HasValue)
        {
            var param = dateSelector.Parameters[0];
            var body = System.Linq.Expressions.Expression.GreaterThanOrEqual(
                dateSelector.Body,
                System.Linq.Expressions.Expression.Constant(fromUtc.Value));
            source = source.Where(System.Linq.Expressions.Expression.Lambda<Func<T, bool>>(body, param));
        }
        if (toExclusiveUtc.HasValue)
        {
            var param = dateSelector.Parameters[0];
            var body = System.Linq.Expressions.Expression.LessThan(
                dateSelector.Body,
                System.Linq.Expressions.Expression.Constant(toExclusiveUtc.Value));
            source = source.Where(System.Linq.Expressions.Expression.Lambda<Func<T, bool>>(body, param));
        }
        return source;
    }

    private static void AppendCsvRow(StringBuilder sb, params object?[] values)
    {
        for (var i = 0; i < values.Length; i++)
        {
            if (i > 0) sb.Append(',');
            var raw = values[i] switch
            {
                null => string.Empty,
                decimal d => d.ToString("0.00", CultureInfo.InvariantCulture),
                _ => Convert.ToString(values[i], CultureInfo.InvariantCulture) ?? string.Empty
            };
            if (raw.Contains('"') || raw.Contains(',') || raw.Contains('\n') || raw.Contains('\r'))
                sb.Append('"').Append(raw.Replace("\"", "\"\"")).Append('"');
            else
                sb.Append(raw);
        }
        sb.AppendLine();
    }
}
