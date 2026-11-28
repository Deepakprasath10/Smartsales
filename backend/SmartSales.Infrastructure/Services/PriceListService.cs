using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Entities;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Data;

namespace SmartSales.Infrastructure.Services;

public class PriceListService : IPriceListService
{
    private static readonly CurrencyOptionDto[] SupportedCurrencies =
    [
        new("USD", "USD — US Dollar"),
        new("EUR", "EUR — Euro"),
        new("GBP", "GBP — British Pound"),
        new("INR", "INR — Indian Rupee"),
        new("CAD", "CAD — Canadian Dollar"),
        new("AUD", "AUD — Australian Dollar"),
        new("SGD", "SGD — Singapore Dollar"),
        new("JPY", "JPY — Japanese Yen"),
        new("CHF", "CHF — Swiss Franc"),
        new("AED", "AED — UAE Dirham")
    ];

    private static readonly HashSet<string> SupportedCurrencyCodes =
        SupportedCurrencies.Select(c => c.Code).ToHashSet(StringComparer.OrdinalIgnoreCase);

    private readonly SmartSalesDbContext _dbContext;
    private readonly ILogger<PriceListService> _logger;

    public PriceListService(SmartSalesDbContext dbContext, ILogger<PriceListService> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<PagedResultDto<PriceListSummaryDto>> GetPagedAsync(
        PriceListListQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var lists = _dbContext.PriceLists.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLower();
            lists = lists.Where(p =>
                p.Name.ToLower().Contains(term) ||
                p.Currency.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(query.Currency))
        {
            var curr = query.Currency.Trim().ToUpperInvariant();
            lists = lists.Where(p => p.Currency == curr);
        }

        if (query.IsActive.HasValue)
            lists = lists.Where(p => p.IsActive == query.IsActive.Value);

        var desc = string.Equals(query.SortDirection, "desc", StringComparison.OrdinalIgnoreCase);
        lists = (query.SortBy?.ToLowerInvariant()) switch
        {
            "currency" => desc ? lists.OrderByDescending(p => p.Currency) : lists.OrderBy(p => p.Currency),
            "status" or "isactive" => desc
                ? lists.OrderByDescending(p => p.IsActive)
                : lists.OrderBy(p => p.IsActive),
            "itemcount" => desc
                ? lists.OrderByDescending(p => p.Items.Count())
                : lists.OrderBy(p => p.Items.Count()),
            "createdat" => desc
                ? lists.OrderByDescending(p => p.CreatedAt)
                : lists.OrderBy(p => p.CreatedAt),
            _ => desc ? lists.OrderByDescending(p => p.Name) : lists.OrderBy(p => p.Name)
        };

        var totalCount = await lists.CountAsync(cancellationToken);
        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;

        var items = await lists
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(p => new PriceListSummaryDto(
                p.PriceListId,
                p.Name,
                p.Currency,
                p.IsActive,
                p.Items.Count(),
                p.Items.Count(i => i.Product != null && i.Product.IsActive),
                p.CreatedAt,
                p.ModifiedAt))
            .ToListAsync(cancellationToken);

        return new PagedResultDto<PriceListSummaryDto>(items, page, pageSize, totalCount);
    }

    public async Task<PriceListStatsDto> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var total = await _dbContext.PriceLists.CountAsync(cancellationToken);
        var active = await _dbContext.PriceLists.CountAsync(p => p.IsActive, cancellationToken);
        var currencies = await _dbContext.PriceLists
            .Select(p => p.Currency)
            .Distinct()
            .CountAsync(cancellationToken);

        return new PriceListStatsDto(
            TotalPriceLists: total,
            ActivePriceLists: active,
            InactivePriceLists: total - active,
            CurrencyCount: currencies);
    }

    public IReadOnlyList<CurrencyOptionDto> GetSupportedCurrencies() => SupportedCurrencies;

    public async Task<IReadOnlyList<ApplicablePriceListDto>> GetApplicableForQuotesAsync(
        string? currency = null,
        CancellationToken cancellationToken = default)
    {
        var lists = _dbContext.PriceLists
            .AsNoTracking()
            .Where(p => p.IsActive);

        if (!string.IsNullOrWhiteSpace(currency))
        {
            var normalized = NormalizeCurrency(currency);
            lists = lists.Where(p => p.Currency == normalized);
        }

        return await lists
            .OrderBy(p => p.Name)
            .Select(p => new ApplicablePriceListDto(
                p.PriceListId,
                p.Name,
                p.Currency,
                p.Items.Count(i => i.Product != null && i.Product.IsActive)))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<PriceListItemDto>> GetApplicableItemsAsync(
        Guid priceListId,
        CancellationToken cancellationToken = default)
    {
        var priceList = await _dbContext.PriceLists
            .AsNoTracking()
            .Include(p => p.Items)
                .ThenInclude(i => i.Product)
            .FirstOrDefaultAsync(p => p.PriceListId == priceListId, cancellationToken)
            ?? throw new NotFoundException(nameof(PriceList), priceListId);

        if (!priceList.IsActive)
        {
            throw new BusinessRuleException(
                $"Price list '{priceList.Name}' is inactive and cannot be selected for quotes.");
        }

        return priceList.Items
            .Where(i => i.Product != null && i.Product.IsActive)
            .OrderBy(i => i.Product!.ProductName)
            .Select(MapItem)
            .ToList();
    }

    public async Task<PriceListDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var priceList = await _dbContext.PriceLists
            .AsNoTracking()
            .Include(p => p.Items)
                .ThenInclude(i => i.Product)
            .FirstOrDefaultAsync(p => p.PriceListId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(PriceList), id);

        var items = priceList.Items
            .Where(i => i.Product != null)
            .OrderBy(i => i.Product!.ProductName)
            .Select(MapItem)
            .ToList();

        return new PriceListDetailDto(
            priceList.PriceListId,
            priceList.Name,
            priceList.Currency,
            priceList.IsActive,
            priceList.CreatedAt,
            priceList.ModifiedAt,
            items);
    }

    public async Task<PriceListDetailDto> CreateAsync(
        SavePriceListRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var normalizedName = request.Name.Trim();
        var currency = NormalizeCurrency(request.Currency);

        if (await _dbContext.PriceLists.IgnoreQueryFilters()
                .AnyAsync(p => p.Name.ToLower() == normalizedName.ToLower(), cancellationToken))
        {
            throw new ConflictException($"A price list named '{normalizedName}' already exists.");
        }

        var entity = new PriceList
        {
            Name = normalizedName,
            Currency = currency,
            IsActive = request.IsActive
        };

        _dbContext.PriceLists.Add(entity);
        await _dbContext.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("PriceList {PriceListId} created ({Name}, {Currency})",
            entity.PriceListId, entity.Name, entity.Currency);
        return await GetByIdAsync(entity.PriceListId, cancellationToken);
    }

    public async Task<PriceListDetailDto> UpdateAsync(
        Guid id,
        SavePriceListRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.PriceLists
            .FirstOrDefaultAsync(p => p.PriceListId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(PriceList), id);

        var normalizedName = request.Name.Trim();
        var currency = NormalizeCurrency(request.Currency);

        if (await _dbContext.PriceLists.IgnoreQueryFilters()
                .AnyAsync(p => p.PriceListId != id && p.Name.ToLower() == normalizedName.ToLower(), cancellationToken))
        {
            throw new ConflictException($"Another price list named '{normalizedName}' already exists.");
        }

        entity.Name = normalizedName;
        entity.Currency = currency;
        entity.IsActive = request.IsActive;

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("PriceList {PriceListId} updated", entity.PriceListId);
        return await GetByIdAsync(entity.PriceListId, cancellationToken);
    }

    public async Task<PriceListDetailDto> ToggleActiveAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.PriceLists
            .FirstOrDefaultAsync(p => p.PriceListId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(PriceList), id);

        entity.IsActive = !entity.IsActive;
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("PriceList {PriceListId} active status set to {IsActive}", entity.PriceListId, entity.IsActive);
        return await GetByIdAsync(entity.PriceListId, cancellationToken);
    }

    public async Task<PriceListItemDto> AddItemAsync(
        Guid priceListId,
        AddPriceListItemRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var priceList = await _dbContext.PriceLists
            .FirstOrDefaultAsync(p => p.PriceListId == priceListId, cancellationToken)
            ?? throw new NotFoundException(nameof(PriceList), priceListId);

        var product = await _dbContext.Products
            .FirstOrDefaultAsync(p => p.ProductId == request.ProductId, cancellationToken)
            ?? throw new NotFoundException(nameof(Product), request.ProductId);

        if (!product.IsActive)
        {
            throw new BusinessRuleException(
                $"Product '{product.ProductName}' is inactive. Only active products can be added to a price list.");
        }

        if (request.UnitPrice < 0)
            throw new BusinessRuleException("Unit price cannot be negative.");

        if (await _dbContext.PriceListItems.AnyAsync(
                i => i.PriceListId == priceListId && i.ProductId == request.ProductId,
                cancellationToken))
        {
            throw new ConflictException(
                $"Product '{product.ProductName}' ({product.ProductCode}) is already in price list '{priceList.Name}'.");
        }

        var item = new PriceListItem
        {
            PriceListId = priceListId,
            ProductId = request.ProductId,
            UnitPrice = Math.Round(request.UnitPrice, 2, MidpointRounding.AwayFromZero)
        };

        _dbContext.PriceListItems.Add(item);
        await _dbContext.SaveChangesAsync(cancellationToken);

        item.Product = product;
        _logger.LogInformation("Added product {ProductId} to price list {PriceListId} at {UnitPrice}",
            product.ProductId, priceListId, item.UnitPrice);
        return MapItem(item);
    }

    public async Task<PriceListItemDto> UpdateItemPriceAsync(
        Guid priceListId,
        Guid itemId,
        UpdatePriceListItemRequestDto request,
        CancellationToken cancellationToken = default)
    {
        if (request.UnitPrice < 0)
            throw new BusinessRuleException("Unit price cannot be negative.");

        var item = await _dbContext.PriceListItems
            .Include(i => i.Product)
            .FirstOrDefaultAsync(i => i.PriceListId == priceListId && i.PriceListItemId == itemId, cancellationToken)
            ?? throw new NotFoundException(nameof(PriceListItem), itemId);

        item.UnitPrice = Math.Round(request.UnitPrice, 2, MidpointRounding.AwayFromZero);
        await _dbContext.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Updated price list item {ItemId} unit price to {UnitPrice}", itemId, item.UnitPrice);
        return MapItem(item);
    }

    public async Task RemoveItemAsync(Guid priceListId, Guid itemId, CancellationToken cancellationToken = default)
    {
        var item = await _dbContext.PriceListItems
            .FirstOrDefaultAsync(i => i.PriceListId == priceListId && i.PriceListItemId == itemId, cancellationToken)
            ?? throw new NotFoundException(nameof(PriceListItem), itemId);

        _dbContext.PriceListItems.Remove(item);
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Removed item {ItemId} from price list {PriceListId}", itemId, priceListId);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.PriceLists
            .FirstOrDefaultAsync(p => p.PriceListId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(PriceList), id);

        var quoteCount = await _dbContext.Quotes.CountAsync(q => q.PriceListId == id, cancellationToken);
        if (quoteCount > 0)
        {
            throw new BusinessRuleException(
                $"Cannot delete price list '{entity.Name}' because it is referenced by {quoteCount} quote(s). Deactivate the price list instead.");
        }

        _dbContext.PriceLists.Remove(entity);
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("PriceList {PriceListId} soft-deleted", id);
    }

    private static string NormalizeCurrency(string currency)
    {
        var normalized = currency.Trim().ToUpperInvariant();
        if (!SupportedCurrencyCodes.Contains(normalized))
        {
            throw new BusinessRuleException(
                $"Unsupported currency code '{normalized}'. Supported currencies: {string.Join(", ", SupportedCurrencyCodes.OrderBy(c => c))}.");
        }
        return normalized;
    }

    private static PriceListItemDto MapItem(PriceListItem item) => new(
        item.PriceListItemId,
        item.PriceListId,
        item.ProductId,
        item.Product!.ProductCode,
        item.Product.ProductName,
        item.Product.Unit,
        item.Product.DefaultPrice,
        item.UnitPrice,
        item.Product.IsActive,
        item.ModifiedAt);
}
