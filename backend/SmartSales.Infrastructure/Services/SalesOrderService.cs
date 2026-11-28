using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Data;

namespace SmartSales.Infrastructure.Services;

public class SalesOrderService : ISalesOrderService
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<SalesOrderService> _logger;

    public SalesOrderService(
        SmartSalesDbContext dbContext,
        IUnitOfWork unitOfWork,
        ILogger<SalesOrderService> logger)
    {
        _dbContext = dbContext;
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<PagedResultDto<SalesOrderSummaryDto>> GetPagedAsync(
        SalesOrderListQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var orders = _dbContext.SalesOrders.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLower();
            orders = orders.Where(o =>
                o.OrderNumber.ToLower().Contains(term) ||
                (o.Quote != null && o.Quote.QuoteNumber.ToLower().Contains(term)) ||
                (o.Account != null && o.Account.AccountName.ToLower().Contains(term)) ||
                (o.Contact != null && (o.Contact.FirstName.ToLower() + " " + o.Contact.LastName.ToLower()).Contains(term)));
        }

        if (query.Status.HasValue)
            orders = orders.Where(o => o.Status == query.Status.Value);

        if (query.AccountId.HasValue)
            orders = orders.Where(o => o.AccountId == query.AccountId.Value);

        if (query.QuoteId.HasValue)
            orders = orders.Where(o => o.QuoteId == query.QuoteId.Value);

        var desc = string.Equals(query.SortDirection, "desc", StringComparison.OrdinalIgnoreCase);
        orders = (query.SortBy?.ToLowerInvariant()) switch
        {
            "ordernumber" or "number" => desc
                ? orders.OrderByDescending(o => o.OrderNumber)
                : orders.OrderBy(o => o.OrderNumber),
            "account" => desc
                ? orders.OrderByDescending(o => o.Account != null ? o.Account.AccountName : string.Empty)
                : orders.OrderBy(o => o.Account != null ? o.Account.AccountName : string.Empty),
            "total" or "totalamount" => desc
                ? orders.OrderByDescending(o => o.TotalAmount)
                : orders.OrderBy(o => o.TotalAmount),
            "status" => desc ? orders.OrderByDescending(o => o.Status) : orders.OrderBy(o => o.Status),
            "orderdate" => desc ? orders.OrderByDescending(o => o.OrderDate) : orders.OrderBy(o => o.OrderDate),
            _ => desc ? orders.OrderByDescending(o => o.CreatedAt) : orders.OrderBy(o => o.CreatedAt)
        };

        var totalCount = await orders.CountAsync(cancellationToken);
        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;

        var items = await orders
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(o => new SalesOrderSummaryDto(
                o.SalesOrderId,
                o.OrderNumber,
                o.QuoteId,
                o.Quote != null ? o.Quote.QuoteNumber : null,
                o.AccountId,
                o.Account != null ? o.Account.AccountName : string.Empty,
                o.ContactId,
                o.Contact != null ? o.Contact.FirstName + " " + o.Contact.LastName : null,
                o.Currency,
                o.OrderDate,
                o.Status,
                o.Subtotal,
                o.Discount,
                o.Tax,
                o.TotalAmount,
                o.SalesOrderDetails.Count(),
                o.Invoices.Count(),
                o.CreatedAt,
                o.ModifiedAt))
            .ToListAsync(cancellationToken);

        return new PagedResultDto<SalesOrderSummaryDto>(items, page, pageSize, totalCount);
    }

    public async Task<SalesOrderStatsDto> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var rows = await _dbContext.SalesOrders
            .AsNoTracking()
            .Select(o => new { o.Status, o.TotalAmount })
            .ToListAsync(cancellationToken);

        return new SalesOrderStatsDto(
            TotalOrders: rows.Count,
            DraftCount: rows.Count(r => r.Status == SalesOrderStatus.Draft),
            ConfirmedCount: rows.Count(r => r.Status == SalesOrderStatus.Confirmed),
            FulfilledCount: rows.Count(r => r.Status == SalesOrderStatus.Fulfilled),
            CancelledCount: rows.Count(r => r.Status == SalesOrderStatus.Cancelled),
            TotalActiveOrderValue: rows.Where(r => r.Status != SalesOrderStatus.Cancelled).Sum(r => r.TotalAmount),
            TotalFulfilledValue: rows.Where(r => r.Status == SalesOrderStatus.Fulfilled).Sum(r => r.TotalAmount));
    }

    public async Task<IReadOnlyList<EligibleQuoteForOrderDto>> GetAcceptedQuotesForOrderAsync(
        CancellationToken cancellationToken = default)
    {
        var quotes = await _dbContext.Quotes
            .AsNoTracking()
            .Include(q => q.Account)
            .Include(q => q.Contact)
            .Include(q => q.PriceList)
            .Include(q => q.SalesOrders)
            .Where(q => q.Status == QuoteStatus.Accepted)
            .OrderByDescending(q => q.ModifiedAt)
            .ToListAsync(cancellationToken);

        return quotes.Select(q =>
        {
            var existingOrder = q.SalesOrders.FirstOrDefault(o => o.Status != SalesOrderStatus.Cancelled);
            return new EligibleQuoteForOrderDto(
                q.QuoteId,
                q.QuoteNumber,
                q.Account?.AccountName ?? string.Empty,
                q.Contact is null ? null : $"{q.Contact.FirstName} {q.Contact.LastName}".Trim(),
                q.PriceList?.Currency ?? "USD",
                q.TotalAmount,
                existingOrder is not null,
                existingOrder?.OrderNumber);
        }).ToList();
    }

    public async Task<SalesOrderDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var order = await _dbContext.SalesOrders
            .AsNoTracking()
            .Include(o => o.Quote)
            .Include(o => o.Account)
            .Include(o => o.Contact)
            .Include(o => o.SalesOrderDetails)
            .Include(o => o.Invoices)
            .FirstOrDefaultAsync(o => o.SalesOrderId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(SalesOrder), id);

        var lines = order.SalesOrderDetails
            .OrderBy(d => d.CreatedAt)
            .Select(d => new SalesOrderLineDto(
                d.SalesOrderDetailId,
                d.ProductId,
                d.ProductCodeSnapshot,
                d.ProductNameSnapshot,
                d.UnitSnapshot,
                d.Quantity,
                d.UnitPrice,
                Math.Round(d.Quantity * d.UnitPrice, 2, MidpointRounding.AwayFromZero),
                d.Discount,
                d.Tax,
                d.LineTotal))
            .ToList();

        var invoices = order.Invoices
            .OrderByDescending(i => i.InvoiceDate)
            .Select(i => new RelatedInvoiceItemDto(
                i.InvoiceId,
                i.InvoiceNumber,
                i.InvoiceDate,
                i.DueDate,
                i.Status,
                i.TotalAmount,
                i.AmountPaid,
                i.BalanceDue))
            .ToList();

        return new SalesOrderDetailDto(
            order.SalesOrderId,
            order.OrderNumber,
            order.QuoteId,
            order.Quote?.QuoteNumber,
            order.AccountId,
            order.Account?.AccountName ?? string.Empty,
            order.ContactId,
            order.Contact is null ? null : $"{order.Contact.FirstName} {order.Contact.LastName}".Trim(),
            order.Contact?.Email,
            order.Currency,
            order.OrderDate,
            order.Status,
            order.Subtotal,
            order.Discount,
            order.Tax,
            order.TotalAmount,
            order.Notes,
            order.CreatedAt,
            order.ModifiedAt,
            lines,
            invoices);
    }

    public async Task<SalesOrderDetailDto> CreateFromQuoteAsync(
        CreateOrderFromQuoteRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var orderId = await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var quote = await _dbContext.Quotes
                .Include(q => q.PriceList)
                .Include(q => q.QuoteDetails)
                .FirstOrDefaultAsync(q => q.QuoteId == request.QuoteId, ct)
                ?? throw new NotFoundException(nameof(Quote), request.QuoteId);

            if (quote.Status != QuoteStatus.Accepted)
            {
                throw new BusinessRuleException(
                    $"Only Accepted quotes can generate sales orders. Quote '{quote.QuoteNumber}' has status '{quote.Status}'.");
            }

            if (quote.QuoteDetails.Count == 0)
            {
                throw new BusinessRuleException(
                    $"Quote '{quote.QuoteNumber}' has no line items and cannot generate an order.");
            }

            var existingActiveOrder = await _dbContext.SalesOrders
                .AsNoTracking()
                .FirstOrDefaultAsync(o => o.QuoteId == quote.QuoteId && o.Status != SalesOrderStatus.Cancelled, ct);

            if (existingActiveOrder is not null && !request.AllowDuplicate)
            {
                throw new ConflictException(
                    $"Sales order '{existingActiveOrder.OrderNumber}' already exists for quote '{quote.QuoteNumber}'.");
            }

            var orderNumber = await GenerateNextOrderNumberAsync(ct);

            var order = new SalesOrder
            {
                OrderNumber = orderNumber,
                QuoteId = quote.QuoteId,
                AccountId = quote.AccountId,
                ContactId = quote.ContactId,
                Currency = quote.PriceList?.Currency ?? "USD",
                OrderDate = (request.OrderDate ?? DateTime.UtcNow).ToUniversalTime(),
                Status = SalesOrderStatus.Draft,
                Subtotal = quote.Subtotal,
                Discount = quote.Discount,
                Tax = quote.Tax,
                TotalAmount = quote.TotalAmount,
                Notes = string.IsNullOrWhiteSpace(request.Notes) ? quote.Notes : request.Notes.Trim()
            };

            _dbContext.SalesOrders.Add(order);

            foreach (var qLine in quote.QuoteDetails)
            {
                _dbContext.SalesOrderDetails.Add(new SalesOrderDetail
                {
                    SalesOrderId = order.SalesOrderId,
                    ProductId = qLine.ProductId,
                    ProductNameSnapshot = qLine.ProductNameSnapshot,
                    ProductCodeSnapshot = qLine.ProductCodeSnapshot,
                    UnitSnapshot = qLine.UnitSnapshot,
                    Quantity = qLine.Quantity,
                    UnitPrice = qLine.UnitPrice,
                    Discount = qLine.Discount,
                    Tax = qLine.Tax,
                    LineTotal = qLine.LineTotal
                });
            }

            await _dbContext.SaveChangesAsync(ct);
            _logger.LogInformation("SalesOrder {OrderId} ({OrderNumber}) created from Quote {QuoteNumber}",
                order.SalesOrderId, order.OrderNumber, quote.QuoteNumber);
            return order.SalesOrderId;
        }, cancellationToken);

        return await GetByIdAsync(orderId, cancellationToken);
    }

    public async Task<SalesOrderDetailDto> ConfirmAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var order = await _dbContext.SalesOrders
            .FirstOrDefaultAsync(o => o.SalesOrderId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(SalesOrder), id);

        if (order.Status != SalesOrderStatus.Draft)
        {
            throw new BusinessRuleException(
                $"Cannot confirm order '{order.OrderNumber}' from status '{order.Status}'. Only Draft orders can be confirmed.");
        }

        order.Status = SalesOrderStatus.Confirmed;
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("SalesOrder {OrderId} confirmed", id);
        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<SalesOrderDetailDto> FulfillAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var order = await _dbContext.SalesOrders
            .FirstOrDefaultAsync(o => o.SalesOrderId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(SalesOrder), id);

        if (order.Status != SalesOrderStatus.Confirmed)
        {
            throw new BusinessRuleException(
                $"Cannot fulfill order '{order.OrderNumber}' from status '{order.Status}'. Only Confirmed orders can be fulfilled.");
        }

        order.Status = SalesOrderStatus.Fulfilled;
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("SalesOrder {OrderId} fulfilled", id);
        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<SalesOrderDetailDto> CancelAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var order = await _dbContext.SalesOrders
            .FirstOrDefaultAsync(o => o.SalesOrderId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(SalesOrder), id);

        if (order.Status is not (SalesOrderStatus.Draft or SalesOrderStatus.Confirmed))
        {
            throw new BusinessRuleException(
                $"Cannot cancel order '{order.OrderNumber}' from status '{order.Status}'.");
        }

        if (await _dbContext.Invoices.AnyAsync(i => i.SalesOrderId == id && i.Status != InvoiceStatus.Cancelled, cancellationToken))
        {
            throw new BusinessRuleException(
                $"Cannot cancel order '{order.OrderNumber}' because it has active invoices. Cancel the invoice first.");
        }

        order.Status = SalesOrderStatus.Cancelled;
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("SalesOrder {OrderId} cancelled", id);
        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var order = await _dbContext.SalesOrders
            .FirstOrDefaultAsync(o => o.SalesOrderId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(SalesOrder), id);

        if (order.Status is SalesOrderStatus.Confirmed or SalesOrderStatus.Fulfilled)
        {
            throw new BusinessRuleException(
                $"Cannot delete {order.Status.ToString().ToLowerInvariant()} order '{order.OrderNumber}'.");
        }

        var invoiceCount = await _dbContext.Invoices.CountAsync(i => i.SalesOrderId == id, cancellationToken);
        if (invoiceCount > 0)
        {
            throw new BusinessRuleException(
                $"Cannot delete order '{order.OrderNumber}' because it is referenced by {invoiceCount} invoice(s).");
        }

        _dbContext.SalesOrders.Remove(order);
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("SalesOrder {OrderId} soft-deleted", id);
    }

    public async Task<(byte[] Content, string FileName)> GeneratePdfAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var detail = await GetByIdAsync(id, cancellationToken);
        return (CommercialPdfGenerator.BuildSalesOrderPdf(detail), $"{detail.OrderNumber}.pdf");
    }

    private async Task<string> GenerateNextOrderNumberAsync(CancellationToken cancellationToken)
    {
        var year = DateTime.UtcNow.Year;
        var prefix = $"ORD-{year}-";

        var existing = await _dbContext.SalesOrders
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Where(o => o.OrderNumber.StartsWith(prefix))
            .Select(o => o.OrderNumber)
            .ToListAsync(cancellationToken);

        var maxSeq = 0;
        foreach (var number in existing)
        {
            if (int.TryParse(number[prefix.Length..], out var parsed) && parsed > maxSeq)
                maxSeq = parsed;
        }

        return $"{prefix}{maxSeq + 1:D4}";
    }
}
