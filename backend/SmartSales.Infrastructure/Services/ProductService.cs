using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Entities;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Data;

namespace SmartSales.Infrastructure.Services;

public class ProductService : IProductService
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly ILogger<ProductService> _logger;

    public ProductService(SmartSalesDbContext dbContext, ILogger<ProductService> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<PagedResultDto<ProductSummaryDto>> GetPagedAsync(
        ProductListQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var products = _dbContext.Products.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLower();
            products = products.Where(p =>
                p.ProductCode.ToLower().Contains(term) ||
                p.ProductName.ToLower().Contains(term) ||
                (p.Description != null && p.Description.ToLower().Contains(term)));
        }

        if (!string.IsNullOrWhiteSpace(query.Unit))
        {
            var unit = query.Unit.Trim().ToLower();
            products = products.Where(p => p.Unit.ToLower() == unit);
        }

        if (query.IsActive.HasValue)
            products = products.Where(p => p.IsActive == query.IsActive.Value);

        if (query.MinPrice.HasValue)
            products = products.Where(p => p.DefaultPrice >= query.MinPrice.Value);

        if (query.MaxPrice.HasValue)
            products = products.Where(p => p.DefaultPrice <= query.MaxPrice.Value);

        var desc = string.Equals(query.SortDirection, "desc", StringComparison.OrdinalIgnoreCase);
        products = (query.SortBy?.ToLowerInvariant()) switch
        {
            "code" or "productcode" => desc
                ? products.OrderByDescending(p => p.ProductCode)
                : products.OrderBy(p => p.ProductCode),
            "unit" => desc ? products.OrderByDescending(p => p.Unit) : products.OrderBy(p => p.Unit),
            "price" or "defaultprice" => desc
                ? products.OrderByDescending(p => p.DefaultPrice)
                : products.OrderBy(p => p.DefaultPrice),
            "status" or "isactive" => desc
                ? products.OrderByDescending(p => p.IsActive)
                : products.OrderBy(p => p.IsActive),
            "createdat" => desc
                ? products.OrderByDescending(p => p.CreatedAt)
                : products.OrderBy(p => p.CreatedAt),
            _ => desc
                ? products.OrderByDescending(p => p.ProductName)
                : products.OrderBy(p => p.ProductName)
        };

        var totalCount = await products.CountAsync(cancellationToken);
        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;

        var items = await products
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(p => new ProductSummaryDto(
                p.ProductId,
                p.ProductCode,
                p.ProductName,
                p.Description,
                p.Unit,
                p.DefaultPrice,
                p.IsActive,
                p.PriceListItems.Count(),
                p.CreatedAt,
                p.ModifiedAt))
            .ToListAsync(cancellationToken);

        return new PagedResultDto<ProductSummaryDto>(items, page, pageSize, totalCount);
    }

    public async Task<ProductStatsDto> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var total = await _dbContext.Products.CountAsync(cancellationToken);
        var active = await _dbContext.Products.CountAsync(p => p.IsActive, cancellationToken);
        var pricedEntries = await _dbContext.PriceListItems.CountAsync(cancellationToken);

        return new ProductStatsDto(
            TotalProducts: total,
            ActiveProducts: active,
            InactiveProducts: total - active,
            PricedEntriesCount: pricedEntries);
    }

    public async Task<IReadOnlyList<string>> GetUnitsAsync(CancellationToken cancellationToken = default) =>
        await _dbContext.Products
            .AsNoTracking()
            .Select(p => p.Unit)
            .Distinct()
            .OrderBy(u => u)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<ProductOptionDto>> GetActiveOptionsAsync(CancellationToken cancellationToken = default) =>
        await _dbContext.Products
            .AsNoTracking()
            .Where(p => p.IsActive)
            .OrderBy(p => p.ProductName)
            .Select(p => new ProductOptionDto(
                p.ProductId,
                p.ProductCode,
                p.ProductName,
                p.Unit,
                p.DefaultPrice))
            .ToListAsync(cancellationToken);

    public async Task<ProductDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var product = await _dbContext.Products
            .AsNoTracking()
            .Include(p => p.PriceListItems)
                .ThenInclude(i => i.PriceList)
            .FirstOrDefaultAsync(p => p.ProductId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Product), id);

        var priceLists = product.PriceListItems
            .Where(i => i.PriceList != null)
            .OrderBy(i => i.PriceList!.Name)
            .Select(i => new ProductPriceListEntryDto(
                i.PriceListItemId,
                i.PriceListId,
                i.PriceList!.Name,
                i.PriceList.Currency,
                i.PriceList.IsActive,
                i.UnitPrice,
                i.ModifiedAt))
            .ToList();

        return new ProductDetailDto(
            product.ProductId,
            product.ProductCode,
            product.ProductName,
            product.Description,
            product.Unit,
            product.DefaultPrice,
            product.IsActive,
            product.CreatedAt,
            product.ModifiedAt,
            priceLists);
    }

    public async Task<ProductDetailDto> CreateAsync(
        SaveProductRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var normalizedCode = NormalizeCode(request.ProductCode);
        ValidatePrice(request.DefaultPrice, "Default price");

        if (await _dbContext.Products.IgnoreQueryFilters()
                .AnyAsync(p => p.ProductCode.ToLower() == normalizedCode.ToLower(), cancellationToken))
        {
            throw new ConflictException($"A product with code '{normalizedCode}' already exists.");
        }

        var entity = new Product
        {
            ProductCode = normalizedCode,
            ProductName = request.ProductName.Trim(),
            Description = NullIfWhiteSpace(request.Description),
            Unit = request.Unit.Trim(),
            DefaultPrice = Math.Round(request.DefaultPrice, 2, MidpointRounding.AwayFromZero),
            IsActive = request.IsActive
        };

        _dbContext.Products.Add(entity);
        await _dbContext.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Product {ProductId} created ({Code})", entity.ProductId, entity.ProductCode);
        return await GetByIdAsync(entity.ProductId, cancellationToken);
    }

    public async Task<ProductDetailDto> UpdateAsync(
        Guid id,
        SaveProductRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Products
            .FirstOrDefaultAsync(p => p.ProductId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Product), id);

        var normalizedCode = NormalizeCode(request.ProductCode);
        ValidatePrice(request.DefaultPrice, "Default price");

        if (await _dbContext.Products.IgnoreQueryFilters()
                .AnyAsync(p => p.ProductId != id && p.ProductCode.ToLower() == normalizedCode.ToLower(), cancellationToken))
        {
            throw new ConflictException($"Another product already uses code '{normalizedCode}'.");
        }

        entity.ProductCode = normalizedCode;
        entity.ProductName = request.ProductName.Trim();
        entity.Description = NullIfWhiteSpace(request.Description);
        entity.Unit = request.Unit.Trim();
        entity.DefaultPrice = Math.Round(request.DefaultPrice, 2, MidpointRounding.AwayFromZero);
        entity.IsActive = request.IsActive;

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Product {ProductId} updated", entity.ProductId);
        return await GetByIdAsync(entity.ProductId, cancellationToken);
    }

    public async Task<ProductDetailDto> ToggleActiveAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Products
            .FirstOrDefaultAsync(p => p.ProductId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Product), id);

        entity.IsActive = !entity.IsActive;
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Product {ProductId} active status set to {IsActive}", entity.ProductId, entity.IsActive);
        return await GetByIdAsync(entity.ProductId, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var entity = await _dbContext.Products
            .FirstOrDefaultAsync(p => p.ProductId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Product), id);

        var blockers = new List<string>();
        var priceListItemCount = await _dbContext.PriceListItems.CountAsync(i => i.ProductId == id, cancellationToken);
        var quoteCount = await _dbContext.QuoteDetails.CountAsync(q => q.ProductId == id, cancellationToken);
        var orderCount = await _dbContext.SalesOrderDetails.CountAsync(o => o.ProductId == id, cancellationToken);
        var invoiceCount = await _dbContext.InvoiceDetails.CountAsync(i => i.ProductId == id, cancellationToken);

        if (priceListItemCount > 0) blockers.Add($"{priceListItemCount} price list item(s)");
        if (quoteCount > 0) blockers.Add($"{quoteCount} quote line(s)");
        if (orderCount > 0) blockers.Add($"{orderCount} order line(s)");
        if (invoiceCount > 0) blockers.Add($"{invoiceCount} invoice line(s)");

        if (blockers.Count > 0)
        {
            throw new BusinessRuleException(
                $"Cannot delete product '{entity.ProductName}' because it is referenced by {string.Join(", ", blockers)}. Deactivate the product instead.");
        }

        _dbContext.Products.Remove(entity);
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Product {ProductId} soft-deleted", entity.ProductId);
    }

    private static string NormalizeCode(string code) => code.Trim().ToUpperInvariant();

    private static void ValidatePrice(decimal price, string fieldName)
    {
        if (price < 0)
            throw new BusinessRuleException($"{fieldName} cannot be negative.");
    }

    private static string? NullIfWhiteSpace(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
