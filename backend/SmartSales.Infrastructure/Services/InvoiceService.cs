using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Data;

namespace SmartSales.Infrastructure.Services;

public class InvoiceService : IInvoiceService
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<InvoiceService> _logger;

    public InvoiceService(
        SmartSalesDbContext dbContext,
        IUnitOfWork unitOfWork,
        ILogger<InvoiceService> logger)
    {
        _dbContext = dbContext;
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<PagedResultDto<InvoiceSummaryDto>> GetPagedAsync(
        InvoiceListQueryDto query,
        CancellationToken cancellationToken = default)
    {
        var utcNow = DateTime.UtcNow;
        var invoices = _dbContext.Invoices.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLower();
            invoices = invoices.Where(i =>
                i.InvoiceNumber.ToLower().Contains(term) ||
                (i.SalesOrder != null && i.SalesOrder.OrderNumber.ToLower().Contains(term)) ||
                (i.Account != null && i.Account.AccountName.ToLower().Contains(term)));
        }

        if (query.Status.HasValue)
            invoices = invoices.Where(i => i.Status == query.Status.Value);

        if (query.AccountId.HasValue)
            invoices = invoices.Where(i => i.AccountId == query.AccountId.Value);

        if (query.SalesOrderId.HasValue)
            invoices = invoices.Where(i => i.SalesOrderId == query.SalesOrderId.Value);

        if (query.OverdueOnly == true)
        {
            invoices = invoices.Where(i =>
                i.Status == InvoiceStatus.Overdue ||
                (i.BalanceDue > 0 &&
                 i.DueDate.HasValue &&
                 i.DueDate.Value < utcNow &&
                 (i.Status == InvoiceStatus.Issued || i.Status == InvoiceStatus.PartiallyPaid)));
        }

        var desc = string.Equals(query.SortDirection, "desc", StringComparison.OrdinalIgnoreCase);
        invoices = (query.SortBy?.ToLowerInvariant()) switch
        {
            "invoicenumber" or "number" => desc
                ? invoices.OrderByDescending(i => i.InvoiceNumber)
                : invoices.OrderBy(i => i.InvoiceNumber),
            "account" => desc
                ? invoices.OrderByDescending(i => i.Account != null ? i.Account.AccountName : string.Empty)
                : invoices.OrderBy(i => i.Account != null ? i.Account.AccountName : string.Empty),
            "total" or "totalamount" => desc
                ? invoices.OrderByDescending(i => i.TotalAmount)
                : invoices.OrderBy(i => i.TotalAmount),
            "balancedue" => desc
                ? invoices.OrderByDescending(i => i.BalanceDue)
                : invoices.OrderBy(i => i.BalanceDue),
            "duedate" => desc ? invoices.OrderByDescending(i => i.DueDate) : invoices.OrderBy(i => i.DueDate),
            "status" => desc ? invoices.OrderByDescending(i => i.Status) : invoices.OrderBy(i => i.Status),
            _ => desc ? invoices.OrderByDescending(i => i.CreatedAt) : invoices.OrderBy(i => i.CreatedAt)
        };

        var totalCount = await invoices.CountAsync(cancellationToken);
        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;

        var rows = await invoices
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(i => new
            {
                i.InvoiceId,
                i.InvoiceNumber,
                i.SalesOrderId,
                OrderNumber = i.SalesOrder != null ? i.SalesOrder.OrderNumber : string.Empty,
                i.AccountId,
                AccountName = i.Account != null ? i.Account.AccountName : string.Empty,
                i.ContactId,
                ContactName = i.Contact != null ? i.Contact.FirstName + " " + i.Contact.LastName : null,
                i.Currency,
                i.InvoiceDate,
                i.DueDate,
                i.Status,
                i.Subtotal,
                i.Discount,
                i.Tax,
                i.TotalAmount,
                i.AmountPaid,
                i.BalanceDue,
                PaymentCount = i.Payments.Count(),
                i.CreatedAt,
                i.ModifiedAt
            })
            .ToListAsync(cancellationToken);

        var items = rows.Select(i => new InvoiceSummaryDto(
            i.InvoiceId,
            i.InvoiceNumber,
            i.SalesOrderId,
            i.OrderNumber,
            i.AccountId,
            i.AccountName,
            i.ContactId,
            i.ContactName,
            i.Currency,
            i.InvoiceDate,
            i.DueDate,
            i.Status,
            ComputeIsPastDue(i.Status, i.DueDate, i.BalanceDue, utcNow),
            i.Subtotal,
            i.Discount,
            i.Tax,
            i.TotalAmount,
            i.AmountPaid,
            i.BalanceDue,
            i.PaymentCount,
            i.CreatedAt,
            i.ModifiedAt)).ToList();

        return new PagedResultDto<InvoiceSummaryDto>(items, page, pageSize, totalCount);
    }

    public async Task<InvoiceStatsDto> GetStatsAsync(CancellationToken cancellationToken = default)
    {
        var utcNow = DateTime.UtcNow;
        var rows = await _dbContext.Invoices
            .AsNoTracking()
            .Select(i => new
            {
                i.Status,
                i.DueDate,
                i.TotalAmount,
                i.AmountPaid,
                i.BalanceDue
            })
            .ToListAsync(cancellationToken);

        var billedRows = rows.Where(r => r.Status != InvoiceStatus.Draft && r.Status != InvoiceStatus.Cancelled).ToList();

        return new InvoiceStatsDto(
            TotalInvoices: rows.Count,
            DraftCount: rows.Count(r => r.Status == InvoiceStatus.Draft),
            IssuedCount: rows.Count(r => r.Status == InvoiceStatus.Issued),
            PartiallyPaidCount: rows.Count(r => r.Status == InvoiceStatus.PartiallyPaid),
            PaidCount: rows.Count(r => r.Status == InvoiceStatus.Paid),
            OverdueCount: rows.Count(r => ComputeIsPastDue(r.Status, r.DueDate, r.BalanceDue, utcNow)),
            TotalBilledAmount: billedRows.Sum(r => r.TotalAmount),
            TotalCollectedAmount: billedRows.Sum(r => r.AmountPaid),
            TotalOutstandingBalance: billedRows.Sum(r => r.BalanceDue));
    }

    public async Task<IReadOnlyList<EligibleOrderForInvoiceDto>> GetEligibleOrdersAsync(
        CancellationToken cancellationToken = default)
    {
        var orders = await _dbContext.SalesOrders
            .AsNoTracking()
            .Include(o => o.Account)
            .Include(o => o.Invoices)
            .Where(o => o.Status == SalesOrderStatus.Confirmed || o.Status == SalesOrderStatus.Fulfilled)
            .OrderByDescending(o => o.OrderDate)
            .ToListAsync(cancellationToken);

        return orders.Select(o =>
        {
            var existing = o.Invoices.FirstOrDefault(i => i.Status != InvoiceStatus.Cancelled);
            return new EligibleOrderForInvoiceDto(
                o.SalesOrderId,
                o.OrderNumber,
                o.Account?.AccountName ?? string.Empty,
                o.Status,
                o.Currency,
                o.TotalAmount,
                existing is not null,
                existing?.InvoiceNumber);
        }).ToList();
    }

    public async Task<InvoiceDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var utcNow = DateTime.UtcNow;
        var invoice = await _dbContext.Invoices
            .AsNoTracking()
            .Include(i => i.SalesOrder)
            .Include(i => i.Account)
            .Include(i => i.Contact)
            .Include(i => i.InvoiceDetails)
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.InvoiceId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), id);

        var lines = invoice.InvoiceDetails
            .OrderBy(d => d.CreatedAt)
            .Select(d => new InvoiceLineDto(
                d.InvoiceDetailId,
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

        var payments = invoice.Payments
            .OrderByDescending(p => p.PaymentDate)
            .Select(p => new InvoicePaymentDto(
                p.InvoicePaymentId,
                p.Amount,
                p.PaymentDate,
                p.PaymentMethod,
                p.ReferenceNumber,
                p.Notes,
                p.CreatedAt))
            .ToList();

        return new InvoiceDetailDto(
            invoice.InvoiceId,
            invoice.InvoiceNumber,
            invoice.SalesOrderId,
            invoice.SalesOrder?.OrderNumber ?? string.Empty,
            invoice.AccountId,
            invoice.Account?.AccountName ?? string.Empty,
            invoice.ContactId,
            invoice.Contact is null ? null : $"{invoice.Contact.FirstName} {invoice.Contact.LastName}".Trim(),
            invoice.Contact?.Email,
            invoice.Currency,
            invoice.InvoiceDate,
            invoice.DueDate,
            invoice.Status,
            ComputeIsPastDue(invoice.Status, invoice.DueDate, invoice.BalanceDue, utcNow),
            invoice.Subtotal,
            invoice.Discount,
            invoice.Tax,
            invoice.TotalAmount,
            invoice.AmountPaid,
            invoice.BalanceDue,
            invoice.Notes,
            invoice.CreatedAt,
            invoice.ModifiedAt,
            lines,
            payments);
    }

    public async Task<InvoiceDetailDto> CreateFromOrderAsync(
        CreateInvoiceFromOrderRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var invoiceId = await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var order = await _dbContext.SalesOrders
                .Include(o => o.SalesOrderDetails)
                .FirstOrDefaultAsync(o => o.SalesOrderId == request.SalesOrderId, ct)
                ?? throw new NotFoundException(nameof(SalesOrder), request.SalesOrderId);

            if (order.Status is not (SalesOrderStatus.Confirmed or SalesOrderStatus.Fulfilled))
            {
                throw new BusinessRuleException(
                    $"Only Confirmed or Fulfilled sales orders can generate invoices. Order '{order.OrderNumber}' has status '{order.Status}'.");
            }

            if (order.SalesOrderDetails.Count == 0)
            {
                throw new BusinessRuleException(
                    $"Order '{order.OrderNumber}' has no line items and cannot be invoiced.");
            }

            var existingInvoice = await _dbContext.Invoices
                .AsNoTracking()
                .FirstOrDefaultAsync(i => i.SalesOrderId == order.SalesOrderId && i.Status != InvoiceStatus.Cancelled, ct);

            if (existingInvoice is not null)
            {
                throw new ConflictException(
                    $"Invoice '{existingInvoice.InvoiceNumber}' already exists for sales order '{order.OrderNumber}'.");
            }

            var invoiceDate = (request.InvoiceDate ?? DateTime.UtcNow).ToUniversalTime();
            var dueDate = (request.DueDate ?? invoiceDate.AddDays(30)).ToUniversalTime();
            if (dueDate.Date < invoiceDate.Date)
            {
                throw new BusinessRuleException("Invoice due date cannot be earlier than the invoice date.");
            }

            var invoiceNumber = await GenerateNextInvoiceNumberAsync(ct);

            var invoice = new Invoice
            {
                InvoiceNumber = invoiceNumber,
                SalesOrderId = order.SalesOrderId,
                AccountId = order.AccountId,
                ContactId = order.ContactId,
                Currency = order.Currency,
                InvoiceDate = invoiceDate,
                DueDate = dueDate,
                Status = InvoiceStatus.Draft,
                Subtotal = order.Subtotal,
                Discount = order.Discount,
                Tax = order.Tax,
                TotalAmount = order.TotalAmount,
                AmountPaid = 0m,
                BalanceDue = order.TotalAmount,
                Notes = string.IsNullOrWhiteSpace(request.Notes) ? order.Notes : request.Notes.Trim()
            };

            _dbContext.Invoices.Add(invoice);

            foreach (var oLine in order.SalesOrderDetails)
            {
                _dbContext.InvoiceDetails.Add(new InvoiceDetail
                {
                    InvoiceId = invoice.InvoiceId,
                    ProductId = oLine.ProductId,
                    ProductNameSnapshot = oLine.ProductNameSnapshot,
                    ProductCodeSnapshot = oLine.ProductCodeSnapshot,
                    UnitSnapshot = oLine.UnitSnapshot,
                    Quantity = oLine.Quantity,
                    UnitPrice = oLine.UnitPrice,
                    Discount = oLine.Discount,
                    Tax = oLine.Tax,
                    LineTotal = oLine.LineTotal
                });
            }

            await _dbContext.SaveChangesAsync(ct);
            _logger.LogInformation("Invoice {InvoiceId} ({InvoiceNumber}) created from SalesOrder {OrderNumber}",
                invoice.InvoiceId, invoice.InvoiceNumber, order.OrderNumber);
            return invoice.InvoiceId;
        }, cancellationToken);

        return await GetByIdAsync(invoiceId, cancellationToken);
    }

    public async Task<InvoiceDetailDto> UpdateDraftAsync(
        Guid id,
        UpdateInvoiceDraftRequestDto request,
        CancellationToken cancellationToken = default)
    {
        var invoice = await _dbContext.Invoices
            .FirstOrDefaultAsync(i => i.InvoiceId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), id);

        if (invoice.Status != InvoiceStatus.Draft)
        {
            throw new BusinessRuleException(
                $"Invoice '{invoice.InvoiceNumber}' has status '{invoice.Status}'. Issued or closed invoices cannot be modified.");
        }

        if (request.DueDate.HasValue && request.DueDate.Value.ToUniversalTime().Date < invoice.InvoiceDate.Date)
        {
            throw new BusinessRuleException("Due date cannot be earlier than invoice date.");
        }

        invoice.DueDate = request.DueDate?.ToUniversalTime();
        invoice.Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim();

        await _dbContext.SaveChangesAsync(cancellationToken);
        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<InvoiceDetailDto> IssueAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var invoice = await _dbContext.Invoices
            .FirstOrDefaultAsync(i => i.InvoiceId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), id);

        if (invoice.Status != InvoiceStatus.Draft)
        {
            throw new BusinessRuleException(
                $"Cannot issue invoice '{invoice.InvoiceNumber}' from status '{invoice.Status}'. Only Draft invoices can be issued.");
        }

        invoice.Status = invoice.TotalAmount == 0 ? InvoiceStatus.Paid : InvoiceStatus.Issued;
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Invoice {InvoiceId} issued", id);
        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<InvoiceDetailDto> RecordPaymentAsync(
        Guid id,
        RecordInvoicePaymentRequestDto request,
        CancellationToken cancellationToken = default)
    {
        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var invoice = await _dbContext.Invoices
                .FirstOrDefaultAsync(i => i.InvoiceId == id, ct)
                ?? throw new NotFoundException(nameof(Invoice), id);

            if (invoice.Status is InvoiceStatus.Draft or InvoiceStatus.Paid or InvoiceStatus.Cancelled)
            {
                throw new BusinessRuleException(
                    $"Cannot record payment on invoice '{invoice.InvoiceNumber}' with status '{invoice.Status}'. Issue the invoice first.");
            }

            var paymentAmount = RoundMoney(request.Amount);
            if (paymentAmount <= 0)
            {
                throw new BusinessRuleException("Payment amount must be greater than zero.");
            }

            if (paymentAmount > invoice.BalanceDue)
            {
                throw new BusinessRuleException(
                    $"Payment amount ({paymentAmount:F2}) cannot exceed the outstanding balance due ({invoice.BalanceDue:F2}).");
            }

            var payment = new InvoicePayment
            {
                InvoiceId = invoice.InvoiceId,
                Amount = paymentAmount,
                PaymentDate = (request.PaymentDate ?? DateTime.UtcNow).ToUniversalTime(),
                PaymentMethod = request.PaymentMethod.Trim(),
                ReferenceNumber = string.IsNullOrWhiteSpace(request.ReferenceNumber) ? null : request.ReferenceNumber.Trim(),
                Notes = string.IsNullOrWhiteSpace(request.Notes) ? null : request.Notes.Trim()
            };

            _dbContext.InvoicePayments.Add(payment);

            invoice.AmountPaid = RoundMoney(invoice.AmountPaid + paymentAmount);
            invoice.BalanceDue = RoundMoney(invoice.TotalAmount - invoice.AmountPaid);
            if (invoice.BalanceDue < 0) invoice.BalanceDue = 0m;

            invoice.Status = invoice.BalanceDue == 0m
                ? InvoiceStatus.Paid
                : InvoiceStatus.PartiallyPaid;

            await _dbContext.SaveChangesAsync(ct);
            _logger.LogInformation(
                "Recorded payment {Amount} on Invoice {InvoiceNumber}; New BalanceDue={BalanceDue}, Status={Status}",
                paymentAmount, invoice.InvoiceNumber, invoice.BalanceDue, invoice.Status);
        }, cancellationToken);

        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<InvoiceDetailDto> MarkOverdueAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var invoice = await _dbContext.Invoices
            .FirstOrDefaultAsync(i => i.InvoiceId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), id);

        if (invoice.Status is not (InvoiceStatus.Issued or InvoiceStatus.PartiallyPaid))
        {
            throw new BusinessRuleException(
                $"Cannot mark invoice '{invoice.InvoiceNumber}' overdue from status '{invoice.Status}'.");
        }

        if (invoice.BalanceDue <= 0)
        {
            throw new BusinessRuleException("Paid invoices cannot be marked overdue.");
        }

        invoice.Status = InvoiceStatus.Overdue;
        await _dbContext.SaveChangesAsync(cancellationToken);
        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task<InvoiceDetailDto> CancelAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var invoice = await _dbContext.Invoices
            .FirstOrDefaultAsync(i => i.InvoiceId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), id);

        if (invoice.Status is not (InvoiceStatus.Draft or InvoiceStatus.Issued))
        {
            throw new BusinessRuleException(
                $"Cannot cancel invoice '{invoice.InvoiceNumber}' with status '{invoice.Status}'.");
        }

        if (invoice.AmountPaid > 0)
        {
            throw new BusinessRuleException(
                $"Cannot cancel invoice '{invoice.InvoiceNumber}' because payments totaling {invoice.AmountPaid:F2} have already been recorded.");
        }

        invoice.Status = InvoiceStatus.Cancelled;
        await _dbContext.SaveChangesAsync(cancellationToken);
        return await GetByIdAsync(id, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var invoice = await _dbContext.Invoices
            .FirstOrDefaultAsync(i => i.InvoiceId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Invoice), id);

        if (invoice.Status is not (InvoiceStatus.Draft or InvoiceStatus.Cancelled) || invoice.AmountPaid > 0)
        {
            throw new BusinessRuleException(
                $"Cannot delete invoice '{invoice.InvoiceNumber}' with status '{invoice.Status}' and paid amount {invoice.AmountPaid:F2}.");
        }

        _dbContext.Invoices.Remove(invoice);
        await _dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task<(byte[] Content, string FileName)> GeneratePdfAsync(
        Guid id,
        CancellationToken cancellationToken = default)
    {
        var detail = await GetByIdAsync(id, cancellationToken);
        return (CommercialPdfGenerator.BuildInvoicePdf(detail), $"{detail.InvoiceNumber}.pdf");
    }

    private async Task<string> GenerateNextInvoiceNumberAsync(CancellationToken cancellationToken)
    {
        var year = DateTime.UtcNow.Year;
        var prefix = $"INV-{year}-";

        var existing = await _dbContext.Invoices
            .IgnoreQueryFilters()
            .AsNoTracking()
            .Where(i => i.InvoiceNumber.StartsWith(prefix))
            .Select(i => i.InvoiceNumber)
            .ToListAsync(cancellationToken);

        var maxSeq = 0;
        foreach (var number in existing)
        {
            if (int.TryParse(number[prefix.Length..], out var parsed) && parsed > maxSeq)
                maxSeq = parsed;
        }

        return $"{prefix}{maxSeq + 1:D4}";
    }

    private static bool ComputeIsPastDue(InvoiceStatus status, DateTime? dueDate, decimal balanceDue, DateTime utcNow) =>
        status == InvoiceStatus.Overdue ||
        (balanceDue > 0 &&
         dueDate.HasValue &&
         dueDate.Value < utcNow &&
         status is InvoiceStatus.Issued or InvoiceStatus.PartiallyPaid);

    private static decimal RoundMoney(decimal value) =>
        Math.Round(value, 2, MidpointRounding.AwayFromZero);
}
