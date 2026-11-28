using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Data;

namespace SmartSales.Infrastructure.Services;

/// <summary>
/// Manages commercial quotes using a single consistent calculation method:
/// LineSubtotal = Round2(Quantity * UnitPrice);
/// LineTotal = Round2(LineSubtotal - LineDiscount + LineTax);
/// QuoteSubtotal = Sum(LineSubtotal);
/// QuoteTax = Sum(LineTax) (taxes calculated strictly at line level to prevent double-counting);
/// QuoteDiscount = Sum(LineDiscount) + QuoteLevelDiscount (aggregate total discount);
/// QuoteTotal = Round2(Sum(LineTotal) - QuoteLevelDiscount) == Round2(QuoteSubtotal - QuoteDiscount + QuoteTax).
/// </summary>
public class QuoteService : IQuoteService
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<QuoteService> _logger;

    public QuoteService(
        SmartSalesDbContext dbContext,
        IUnitOfWork unitOfWork,
        ILogger<QuoteService> logger)
    {
        _dbContext = dbContext;
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<PagedResultDto<QuoteSummaryDto>> GetPagedAsync(
        QuoteListQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var quotes = _dbContext.Quotes.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLower();
            quotes = quotes.Where(q =>
                q.QuoteNumber.ToLower().Contains(term) ||
                (q.Account != null && q.Account.AccountName.ToLower().Contains(term)) ||
                (q.Opportunity != null && q.Opportunity.Name.ToLower().Contains(term)) ||
                (q.Contact != null &&
                 (q.Contact.FirstName.ToLower() + " " + q.Contact.LastName.ToLower()).Contains(term)));
        }

        if (query.Status.HasValue)
            quotes = quotes.Where(q => q.Status == query.Status.Value);

        if (query.OpportunityId.HasValue)
            quotes = quotes.Where(q => q.OpportunityId == query.OpportunityId.Value);

        if (query.AccountId.HasValue)
            quotes = quotes.Where(q => q.AccountId == query.AccountId.Value);

        if (query.PriceListId.HasValue)
            quotes = quotes.Where(q => q.PriceListId == query.PriceListId.Value);

        var desc = string.Equals(query.SortDirection, "desc", StringComparison.OrdinalIgnoreCase);
        quotes = (query.SortBy?.ToLowerInvariant()) switch
        {
            "quotenumber" or "number" => desc
                ? quotes.OrderByDescending(q => q.QuoteNumber)
                : quotes.OrderBy(q => q.QuoteNumber),
            "account" => desc
                ? quotes.OrderByDescending(q => q.Account != null ? q.Account.AccountName : string.Empty)
                : quotes.OrderBy(q => q.Account != null ? q.Account.AccountName : string.Empty),
            "total" or "totalamount" => desc
                ? quotes.OrderByDescending(q => q.TotalAmount)
                : quotes.OrderBy(q => q.TotalAmount),
            "status" => desc ? quotes.OrderByDescending(q => q.Status) : quotes.OrderBy(q => q.Status),
            "expirydate" => desc ? quotes.OrderByDescending(q => q.ExpiryDate) : quotes.OrderBy(q => q.ExpiryDate),
            "quotedate" => desc ? quotes.OrderByDescending(q => q.QuoteDate) : quotes.OrderBy(q => q.QuoteDate),
            _ => desc ? quotes.OrderByDescending(q => q.CreatedAt) : quotes.OrderBy(q => q.CreatedAt)
        };

        var totalCount = await quotes.CountAsync(cancellationToken);
        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;

        var rows = await quotes
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(q => new
            {
                q.QuoteId,
                q.QuoteNumber,
                q.OpportunityId,
                OpportunityName = q.Opportunity != null ? q.Opportunity.Name : string.Empty,
                q.AccountId,
                AccountName = q.Account != null ? q.Account.AccountName : string.Empty,
                q.ContactId,
                ContactName = q.Contact != null ? q.Contact.FirstName + " " + q.Contact.LastName : null,
                q.PriceListId,
                PriceListName = q.PriceList != null ? q.PriceList.Name : null,
                Currency = q.PriceList != null ? q.PriceList.Currency : "USD",
                q.QuoteDate,
                q.ExpiryDate,
                q.Status,
                q.Subtotal,
                q.QuoteLevelDiscount,
                LineDiscountsTotal = q.QuoteDetails.Sum(d => d.Discount),
                q.Discount,
                q.Tax,
                q.TotalAmount,
                LineCount = q.QuoteDetails.Count(),
                q.CreatedAt,
                q.ModifiedAt
            })
            .ToListAsync(cancellationToken);

        var items = rows.Select(q => new QuoteSummaryDto(
            q.QuoteId,
            q.QuoteNumber,
            q.OpportunityId,
            q.OpportunityName,
            q.AccountId,
            q.AccountName,
            q.ContactId,
            q.ContactName,
            q.PriceListId,
            q.PriceListName,
            q.Currency,
            q.QuoteDate,
            q.ExpiryDate,
            q.Status,
            q.Subtotal,
            q.QuoteLevelDiscount,
            q.LineDiscountsTotal,
            q.Discount,
            q.Tax,
            q.TotalAmount,
            q.LineCount,
            q.CreatedAt,
            q.ModifiedAt)).ToList();

        return new PagedResultDto<QuoteSummaryDto>(items, page, pageSize, totalCount);
    }

    public async Task<QuoteStatsDto> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var items = await _dbContext.Quotes
            .AsNoTracking()
            .Select(q => new { q.Status, q.TotalAmount })
            .ToListAsync(cancellationToken);

        return new QuoteStatsDto(
            TotalQuotes: items.Count,
            DraftCount: items.Count(x => x.Status == QuoteStatus.Draft),
            ActiveCount: items.Count(x => x.Status == QuoteStatus.Active),
            AcceptedCount: items.Count(x => x.Status == QuoteStatus.Accepted),
            RejectedOrExpiredCount: items.Count(x =>
                x.Status == QuoteStatus.Rejected ||
                x.Status == QuoteStatus.Expired ||
                x.Status == QuoteStatus.Cancelled),
            TotalActiveValue: items.Where(x => x.Status == QuoteStatus.Active).Sum(x => x.TotalAmount),
            TotalAcceptedValue: items.Where(x => x.Status == QuoteStatus.Accepted).Sum(x => x.TotalAmount));
    }

    public async Task<QuoteDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var quote = await _dbContext.Quotes
            .AsNoTracking()
            .Include(q => q.Opportunity)
            .Include(q => q.Account)
            .Include(q => q.Contact)
            .Include(q => q.PriceList)
            .Include(q => q.QuoteDetails)
            .FirstOrDefaultAsync(q => q.QuoteId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Quote), id);

        var lines = quote.QuoteDetails
            .OrderBy(d => d.CreatedAt)
            .Select(d =>
            {
                var lineSubtotal = RoundMoney(d.Quantity * d.UnitPrice);
                return new QuoteDetailLineDto(
                    d.QuoteDetailId,
                    d.ProductId,
                    d.ProductCodeSnapshot,
                    d.ProductNameSnapshot,
                    d.UnitSnapshot,
                    d.Quantity,
                    d.UnitPrice,
                    lineSubtotal,
                    d.Discount,
                    d.Tax,
                    d.LineTotal);
            })
            .ToList();

        var lineDiscountsTotal = RoundMoney(lines.Sum(l => l.Discount));
        var lineTotalsSum = RoundMoney(lines.Sum(l => l.LineTotal));

        return new QuoteDetailDto(
            quote.QuoteId,
            quote.QuoteNumber,
            quote.OpportunityId,
            quote.Opportunity?.Name ?? string.Empty,
            quote.AccountId,
            quote.Account?.AccountName ?? string.Empty,
            quote.ContactId,
            quote.Contact is null ? null : $"{quote.Contact.FirstName} {quote.Contact.LastName}".Trim(),
            quote.Contact?.Email,
            quote.PriceListId,
            quote.PriceList?.Name,
            quote.PriceList?.Currency ?? "USD",
            quote.QuoteDate,
            quote.ExpiryDate,
            quote.Status,
            quote.Subtotal,
            lineDiscountsTotal,
            quote.QuoteLevelDiscount,
            quote.Discount,
            quote.Tax,
            lineTotalsSum,
            quote.TotalAmount,
            quote.Notes,
            quote.RejectionReason,
            quote.CreatedAt,
            quote.ModifiedAt,
            lines);
    }

    public async Task<QuoteDetailDto> CreateAsync(
        SaveQuoteRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var createdId = await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            await ValidateHeaderReferencesAsync(
                request.OpportunityId,
                request.AccountId,
                request.ContactId,
                request.PriceListId,
                requireActivePriceList: true,
                ct);

            var quoteNumber = await GenerateNextQuoteNumberAsync(ct);

            var quote = new Quote
            {
                QuoteNumber = quoteNumber,
                OpportunityId = request.OpportunityId,
                AccountId = request.AccountId,
                ContactId = request.ContactId,
                PriceListId = request.PriceListId,
                QuoteDate = (request.QuoteDate ?? DateTime.UtcNow).ToUniversalTime(),
                ExpiryDate = request.ExpiryDate?.ToUniversalTime(),
                Status = QuoteStatus.Draft,
                QuoteLevelDiscount = RoundMoney(request.QuoteLevelDiscount),
                Notes = NullIfWhiteSpace(request.Notes)
            };

            if (quote.QuoteLevelDiscount < 0)
                throw new BusinessRuleException("Quote-level discount cannot be negative.");

            if (request.Lines is { Count: > 0 })
            {
                var lines = await BuildQuoteLinesAsync(quote.QuoteId, quote.PriceListId, request.Lines, ct);
                foreach (var line in lines)
                {
                    quote.QuoteDetails.Add(line);
                }
            }

            RecalculateQuoteTotals(quote);

            _dbContext.Quotes.Add(quote);
            foreach (var line in quote.QuoteDetails)
            {
                _dbContext.QuoteDetails.Add(line);
            }

            await _dbContext.SaveChangesAsync(ct);

            _logger.LogInformation("Quote {QuoteId} ({QuoteNumber}) created", quote.QuoteId, quote.QuoteNumber);
            return quote.QuoteId;
        }, cancellationToken);

        return await GetByIdAsync(createdId, cancellationToken);
    }

    public async Task<QuoteDetailDto> UpdateAsync(
        Guid id,
        SaveQuoteRequestDto request,
        CancellationToken cancellationToken = default)
    {
        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var quote = await _dbContext.Quotes
                .Include(q => q.QuoteDetails)
                .FirstOrDefaultAsync(q => q.QuoteId == id, ct)
                ?? throw new NotFoundException(nameof(Quote), id);

            if (quote.Status != QuoteStatus.Draft)
            {
                throw new BusinessRuleException(
                    $"Quote '{quote.QuoteNumber}' has status '{quote.Status}'. Only Draft quotes can be edited.");
            }

            await ValidateHeaderReferencesAsync(
                request.OpportunityId,
                request.AccountId,
                request.ContactId,
                request.PriceListId,
                requireActivePriceList: request.PriceListId != quote.PriceListId || request.PriceListId.HasValue,
                ct);

            quote.OpportunityId = request.OpportunityId;
            quote.AccountId = request.AccountId;
            quote.ContactId = request.ContactId;
            quote.PriceListId = request.PriceListId;
            quote.QuoteDate = (request.QuoteDate ?? quote.QuoteDate).ToUniversalTime();
            quote.ExpiryDate = request.ExpiryDate?.ToUniversalTime();
            quote.QuoteLevelDiscount = RoundMoney(request.QuoteLevelDiscount);
            quote.Notes = NullIfWhiteSpace(request.Notes);

            if (quote.QuoteLevelDiscount < 0)
                throw new BusinessRuleException("Quote-level discount cannot be negative.");

            if (request.Lines is not null)
            {
                _dbContext.QuoteDetails.RemoveRange(quote.QuoteDetails);
                quote.QuoteDetails.Clear();

                if (request.Lines.Count > 0)
                {
                    var rebuilt = await BuildQuoteLinesAsync(quote.QuoteId, quote.PriceListId, request.Lines, ct);
                    foreach (var line in rebuilt)
                    {
                        quote.QuoteDetails.Add(line);
                        _dbContext.QuoteDetails.Add(line);
                    }
                }
            }

            RecalculateQuoteTotals(quote);
            await _dbContext.SaveChangesAsync(ct);

            _logger.LogInformation("Quote {QuoteId} ({QuoteNumber}) updated", quote.QuoteId, quote.QuoteNumber);
        }, cancellationToken);

        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<QuoteDetailDto> AddDetailAsync(
        Guid quoteId,
        SaveQuoteLineRequestDto request,
        CancellationToken cancellationToken = default)
    {
        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var quote = await _dbContext.Quotes
                .Include(q => q.QuoteDetails)
                .FirstOrDefaultAsync(q => q.QuoteId == quoteId, ct)
                ?? throw new NotFoundException(nameof(Quote), quoteId);

            if (quote.Status != QuoteStatus.Draft)
                throw new BusinessRuleException("Only Draft quotes can add line items.");

            var lines = await BuildQuoteLinesAsync(quote.QuoteId, quote.PriceListId, [request], ct);
            var line = lines[0];
            quote.QuoteDetails.Add(line);
            _dbContext.QuoteDetails.Add(line);

            RecalculateQuoteTotals(quote);
            await _dbContext.SaveChangesAsync(ct);
        }, cancellationToken);

        return await GetByIdAsync(quoteId, cancellationToken);
    }

    public async Task<QuoteDetailDto> UpdateDetailAsync(
        Guid quoteId,
        Guid detailId,
        SaveQuoteLineRequestDto request,
        CancellationToken cancellationToken = default)
    {
        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var quote = await _dbContext.Quotes
                .Include(q => q.QuoteDetails)
                .FirstOrDefaultAsync(q => q.QuoteId == quoteId, ct)
                ?? throw new NotFoundException(nameof(Quote), quoteId);

            if (quote.Status != QuoteStatus.Draft)
                throw new BusinessRuleException("Only Draft quotes can edit line items.");

            var detail = quote.QuoteDetails.FirstOrDefault(d => d.QuoteDetailId == detailId)
                ?? throw new NotFoundException(nameof(QuoteDetail), detailId);

            var built = (await BuildQuoteLinesAsync(quote.QuoteId, quote.PriceListId, [request], ct))[0];
            detail.ProductId = built.ProductId;
            detail.ProductNameSnapshot = built.ProductNameSnapshot;
            detail.ProductCodeSnapshot = built.ProductCodeSnapshot;
            detail.UnitSnapshot = built.UnitSnapshot;
            detail.Quantity = built.Quantity;
            detail.UnitPrice = built.UnitPrice;
            detail.Discount = built.Discount;
            detail.Tax = built.Tax;
            detail.LineTotal = built.LineTotal;

            RecalculateQuoteTotals(quote);
            await _dbContext.SaveChangesAsync(ct);
        }, cancellationToken);

        return await GetByIdAsync(quoteId, cancellationToken);
    }

    public async Task<QuoteDetailDto> DeleteDetailAsync(
        Guid quoteId,
        Guid detailId,
        CancellationToken cancellationToken = default)
    {
        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var quote = await _dbContext.Quotes
                .Include(q => q.QuoteDetails)
                .FirstOrDefaultAsync(q => q.QuoteId == quoteId, ct)
                ?? throw new NotFoundException(nameof(Quote), quoteId);

            if (quote.Status != QuoteStatus.Draft)
                throw new BusinessRuleException("Only Draft quotes can remove line items.");

            var detail = quote.QuoteDetails.FirstOrDefault(d => d.QuoteDetailId == detailId)
                ?? throw new NotFoundException(nameof(QuoteDetail), detailId);

            quote.QuoteDetails.Remove(detail);
            _dbContext.QuoteDetails.Remove(detail);

            RecalculateQuoteTotals(quote);
            await _dbContext.SaveChangesAsync(ct);
        }, cancellationToken);

        return await GetByIdAsync(quoteId, cancellationToken);
    }

    public async Task<QuoteDetailDto> ActivateAsync(Guid id, CancellationToken cancellationToken = default)
    {
        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var quote = await _dbContext.Quotes
                .Include(q => q.QuoteDetails)
                .FirstOrDefaultAsync(q => q.QuoteId == id, ct)
                ?? throw new NotFoundException(nameof(Quote), id);

            if (quote.Status != QuoteStatus.Draft)
            {
                throw new BusinessRuleException(
                    $"Cannot activate quote '{quote.QuoteNumber}' from status '{quote.Status}'. Only Draft quotes can be activated.");
            }

            if (quote.QuoteDetails.Count == 0)
            {
                throw new BusinessRuleException(
                    "Cannot activate an empty quote. Add at least one product line item first.");
            }

            if (quote.ExpiryDate.HasValue && quote.ExpiryDate.Value.Date < DateTime.UtcNow.Date)
            {
                throw new BusinessRuleException(
                    "Cannot activate a quote whose expiry date is in the past. Extend the expiry date first.");
            }

            quote.Status = QuoteStatus.Active;
            await _dbContext.SaveChangesAsync(ct);
            _logger.LogInformation("Quote {QuoteId} ({QuoteNumber}) activated", quote.QuoteId, quote.QuoteNumber);
        }, cancellationToken);

        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<QuoteDetailDto> AcceptAsync(Guid id, CancellationToken cancellationToken = default)
    {
        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var quote = await _dbContext.Quotes
                .FirstOrDefaultAsync(q => q.QuoteId == id, ct)
                ?? throw new NotFoundException(nameof(Quote), id);

            if (quote.Status != QuoteStatus.Active)
            {
                throw new BusinessRuleException(
                    $"Cannot accept quote '{quote.QuoteNumber}' from status '{quote.Status}'. Only Active quotes can be accepted.");
            }

            if (quote.ExpiryDate.HasValue && quote.ExpiryDate.Value.Date < DateTime.UtcNow.Date)
            {
                throw new BusinessRuleException(
                    $"Quote '{quote.QuoteNumber}' expired on {quote.ExpiryDate.Value:yyyy-MM-dd} and cannot be accepted.");
            }

            quote.Status = QuoteStatus.Accepted;
            await _dbContext.SaveChangesAsync(ct);
            _logger.LogInformation("Quote {QuoteId} ({QuoteNumber}) accepted", quote.QuoteId, quote.QuoteNumber);
        }, cancellationToken);

        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<QuoteDetailDto> RejectAsync(
        Guid id,
        QuoteStatusReasonRequestDto request,
        CancellationToken cancellationToken = default)
    {
        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var quote = await _dbContext.Quotes
                .FirstOrDefaultAsync(q => q.QuoteId == id, ct)
                ?? throw new NotFoundException(nameof(Quote), id);

            if (quote.Status != QuoteStatus.Active)
            {
                throw new BusinessRuleException(
                    $"Cannot reject quote '{quote.QuoteNumber}' from status '{quote.Status}'. Only Active quotes can be rejected.");
            }

            quote.Status = QuoteStatus.Rejected;
            quote.RejectionReason = NullIfWhiteSpace(request.Reason) ?? "Rejected by customer";
            await _dbContext.SaveChangesAsync(ct);
            _logger.LogInformation("Quote {QuoteId} ({QuoteNumber}) rejected", quote.QuoteId, quote.QuoteNumber);
        }, cancellationToken);

        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<QuoteDetailDto> ExpireAsync(Guid id, CancellationToken cancellationToken = default)
    {
        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var quote = await _dbContext.Quotes
                .FirstOrDefaultAsync(q => q.QuoteId == id, ct)
                ?? throw new NotFoundException(nameof(Quote), id);

            if (quote.Status is not (QuoteStatus.Draft or QuoteStatus.Active))
            {
                throw new BusinessRuleException(
                    $"Cannot mark quote '{quote.QuoteNumber}' as Expired from status '{quote.Status}'.");
            }

            quote.Status = QuoteStatus.Expired;
            await _dbContext.SaveChangesAsync(ct);
            _logger.LogInformation("Quote {QuoteId} ({QuoteNumber}) marked Expired", quote.QuoteId, quote.QuoteNumber);
        }, cancellationToken);

        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<QuoteDetailDto> CancelAsync(
        Guid id,
        QuoteStatusReasonRequestDto request,
        CancellationToken cancellationToken = default)
    {
        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var quote = await _dbContext.Quotes
                .FirstOrDefaultAsync(q => q.QuoteId == id, ct)
                ?? throw new NotFoundException(nameof(Quote), id);

            if (quote.Status is not (QuoteStatus.Draft or QuoteStatus.Active))
            {
                throw new BusinessRuleException(
                    $"Cannot cancel quote '{quote.QuoteNumber}' from status '{quote.Status}'.");
            }

            quote.Status = QuoteStatus.Cancelled;
            quote.RejectionReason = NullIfWhiteSpace(request.Reason) ?? "Cancelled";
            await _dbContext.SaveChangesAsync(ct);
            _logger.LogInformation("Quote {QuoteId} ({QuoteNumber}) cancelled", quote.QuoteId, quote.QuoteNumber);
        }, cancellationToken);

        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var quote = await _dbContext.Quotes
            .FirstOrDefaultAsync(q => q.QuoteId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Quote), id);

        if (quote.Status == QuoteStatus.Accepted)
        {
            throw new BusinessRuleException(
                $"Cannot delete accepted quote '{quote.QuoteNumber}'.");
        }

        var orderCount = await _dbContext.SalesOrders.CountAsync(o => o.QuoteId == id, cancellationToken);
        if (orderCount > 0)
        {
            throw new BusinessRuleException(
                $"Cannot delete quote '{quote.QuoteNumber}' because it is linked to {orderCount} sales order(s).");
        }

        _dbContext.Quotes.Remove(quote);
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Quote {QuoteId} ({QuoteNumber}) soft-deleted", quote.QuoteId, quote.QuoteNumber);
    }

    public async Task<(byte[] Content, string FileName)> GeneratePdfAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var detail = await GetByIdAsync(id, cancellationToken);
        var bytes = QuotePdfGenerator.BuildQuotePdf(detail);
        return (bytes, $"{detail.QuoteNumber}.pdf");
    }

    private async Task ValidateHeaderReferencesAsync(
        Guid opportunityId,
        Guid accountId,
        Guid? contactId,
        Guid? priceListId,
        bool requireActivePriceList,
        CancellationToken cancellationToken)
    {
        var opp = await _dbContext.Opportunities
            .AsNoTracking()
            .FirstOrDefaultAsync(o => o.OpportunityId == opportunityId, cancellationToken)
            ?? throw new NotFoundException(nameof(Opportunity), opportunityId);

        if (!await _dbContext.Accounts.AnyAsync(a => a.AccountId == accountId, cancellationToken))
            throw new NotFoundException(nameof(Account), accountId);

        if (opp.AccountId != accountId)
        {
            throw new BusinessRuleException(
                "The selected account must match the opportunity's account.");
        }

        if (contactId.HasValue)
        {
            var contact = await _dbContext.Contacts
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.ContactId == contactId.Value, cancellationToken)
                ?? throw new NotFoundException(nameof(Contact), contactId.Value);

            if (contact.AccountId != accountId)
            {
                throw new BusinessRuleException(
                    "The selected contact does not belong to the selected account.");
            }
        }

        if (priceListId.HasValue)
        {
            var priceList = await _dbContext.PriceLists
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.PriceListId == priceListId.Value, cancellationToken)
                ?? throw new NotFoundException(nameof(PriceList), priceListId.Value);

            if (requireActivePriceList && !priceList.IsActive)
            {
                throw new BusinessRuleException(
                    $"Price list '{priceList.Name}' is inactive and cannot be selected for quotes.");
            }
        }
    }

    private async Task<List<QuoteDetail>> BuildQuoteLinesAsync(
        Guid quoteId,
        Guid? priceListId,
        IEnumerable<SaveQuoteLineRequestDto> requests,
        CancellationToken cancellationToken)
    {
        var reqList = requests.ToList();
        var productIds = reqList.Select(r => r.ProductId).Distinct().ToList();

        var products = await _dbContext.Products
            .AsNoTracking()
            .Where(p => productIds.Contains(p.ProductId))
            .ToDictionaryAsync(p => p.ProductId, cancellationToken);

        Dictionary<Guid, decimal> priceListPrices = new();
        if (priceListId.HasValue && productIds.Count > 0)
        {
            priceListPrices = await _dbContext.PriceListItems
                .AsNoTracking()
                .Where(i => i.PriceListId == priceListId.Value && productIds.Contains(i.ProductId))
                .ToDictionaryAsync(i => i.ProductId, i => i.UnitPrice, cancellationToken);
        }

        var result = new List<QuoteDetail>(reqList.Count);
        foreach (var lineReq in reqList)
        {
            if (!products.TryGetValue(lineReq.ProductId, out var product))
                throw new NotFoundException(nameof(Product), lineReq.ProductId);

            if (!product.IsActive)
            {
                throw new BusinessRuleException(
                    $"Product '{product.ProductName}' ({product.ProductCode}) is inactive and cannot be added to quotes.");
            }

            if (lineReq.Quantity <= 0)
                throw new BusinessRuleException($"Quantity for '{product.ProductName}' must be greater than zero.");

            var resolvedUnitPrice = lineReq.UnitPrice
                ?? (priceListPrices.TryGetValue(product.ProductId, out var plPrice) ? plPrice : product.DefaultPrice);

            resolvedUnitPrice = RoundMoney(resolvedUnitPrice);
            if (resolvedUnitPrice < 0)
                throw new BusinessRuleException($"Unit price for '{product.ProductName}' cannot be negative.");

            var lineSubtotal = RoundMoney(lineReq.Quantity * resolvedUnitPrice);
            var lineDiscount = RoundMoney(lineReq.Discount);
            var lineTax = RoundMoney(lineReq.Tax);

            if (lineDiscount < 0)
                throw new BusinessRuleException($"Line discount for '{product.ProductName}' cannot be negative.");

            if (lineDiscount > lineSubtotal)
            {
                throw new BusinessRuleException(
                    $"Line discount ({lineDiscount:F2}) cannot exceed line subtotal ({lineSubtotal:F2}) for '{product.ProductName}'.");
            }

            if (lineTax < 0)
                throw new BusinessRuleException($"Line tax for '{product.ProductName}' cannot be negative.");

            var lineTotal = RoundMoney(lineSubtotal - lineDiscount + lineTax);

            result.Add(new QuoteDetail
            {
                QuoteId = quoteId,
                ProductId = product.ProductId,
                ProductNameSnapshot = product.ProductName,
                ProductCodeSnapshot = product.ProductCode,
                UnitSnapshot = product.Unit,
                Quantity = lineReq.Quantity,
                UnitPrice = resolvedUnitPrice,
                Discount = lineDiscount,
                Tax = lineTax,
                LineTotal = lineTotal
            });
        }

        return result;
    }

    private static void RecalculateQuoteTotals(Quote quote)
    {
        var subtotal = RoundMoney(quote.QuoteDetails.Sum(d => RoundMoney(d.Quantity * d.UnitPrice)));
        var lineDiscounts = RoundMoney(quote.QuoteDetails.Sum(d => d.Discount));
        var lineTaxes = RoundMoney(quote.QuoteDetails.Sum(d => d.Tax));
        var sumLineTotals = RoundMoney(quote.QuoteDetails.Sum(d => d.LineTotal));

        var maxHeaderDiscount = RoundMoney(subtotal - lineDiscounts);
        if (quote.QuoteLevelDiscount > maxHeaderDiscount)
        {
            throw new BusinessRuleException(
                $"Quote-level discount ({quote.QuoteLevelDiscount:F2}) cannot exceed net pre-tax subtotal ({maxHeaderDiscount:F2}).");
        }

        quote.Subtotal = subtotal;
        quote.Tax = lineTaxes;
        quote.Discount = RoundMoney(lineDiscounts + quote.QuoteLevelDiscount);
        quote.TotalAmount = RoundMoney(sumLineTotals - quote.QuoteLevelDiscount);
    }

    private async Task<string> GenerateNextQuoteNumberAsync(CancellationToken cancellationToken)
    {
        var year = DateTime.UtcNow.Year;
        var prefix = $"QUO-{year}-";

        var existingNumbers = await _dbContext.Quotes
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Where(q => q.QuoteNumber.StartsWith(prefix))
            .Select(q => q.QuoteNumber)
            .ToListAsync(cancellationToken);

        var maxSeq = 0;
        foreach (var number in existingNumbers)
        {
            var suffix = number[prefix.Length..];
            if (int.TryParse(suffix, out var parsed) && parsed > maxSeq)
                maxSeq = parsed;
        }

        return $"{prefix}{maxSeq + 1:D4}";
    }

    private static decimal RoundMoney(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);

    private static string? NullIfWhiteSpace(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
