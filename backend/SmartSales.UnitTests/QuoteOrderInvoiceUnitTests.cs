using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Enums;
using Xunit;

namespace SmartSales.UnitTests;

public class QuoteOrderInvoiceUnitTests
{
    [Fact]
    public async Task QuoteCalculations_PriceListSnapshots_AndStatusTransitions_EnforcedCorrectly()
    {
        using var scope = new SqliteTestScope();
        var accountService = scope.CreateAccountService();
        var oppService = scope.CreateOpportunityService();
        var productService = scope.CreateProductService();
        var priceListService = scope.CreatePriceListService();
        var quoteService = scope.CreateQuoteService();

        var account = await accountService.CreateAsync(new SaveAccountRequestDto("Crestline Corp", "IT Services", null, null, null, null));
        var opp = await oppService.CreateAsync(new SaveOpportunityRequestDto
        {
            Name = "Crestline Rollout",
            AccountId = account.AccountId,
            EstimatedRevenue = 10000m,
            Probability = 50,
            SalesStage = OpportunityStage.Develop
        });

        var activeProd = await productService.CreateAsync(new SaveProductRequestDto
        {
            ProductCode = "SKU-100",
            ProductName = "Enterprise License",
            Unit = "Seat",
            DefaultPrice = 100m,
            IsActive = true
        });
        var inactiveProd = await productService.CreateAsync(new SaveProductRequestDto
        {
            ProductCode = "SKU-OLD",
            ProductName = "Legacy License",
            Unit = "Seat",
            DefaultPrice = 50m,
            IsActive = false
        });

        var priceList = await priceListService.CreateAsync(new SavePriceListRequestDto
        {
            Name = "USD Partner List",
            Currency = "USD",
            IsActive = true
        });

        await priceListService.AddItemAsync(priceList.PriceListId, new AddPriceListItemRequestDto
        {
            ProductId = activeProd.ProductId,
            UnitPrice = 120m
        });

        // Duplicate product in same price list must conflict (409)
        await Assert.ThrowsAsync<ConflictException>(() =>
            priceListService.AddItemAsync(priceList.PriceListId, new AddPriceListItemRequestDto
            {
                ProductId = activeProd.ProductId,
                UnitPrice = 125m
            }));

        // Inactive product cannot be added to a quote
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            quoteService.CreateAsync(new SaveQuoteRequestDto
            {
                OpportunityId = opp.OpportunityId,
                AccountId = account.AccountId,
                PriceListId = priceList.PriceListId,
                Lines = [new SaveQuoteLineRequestDto { ProductId = inactiveProd.ProductId, Quantity = 1m }]
            }));

        // Line math: 5 * 120.00 = 600.00; Line Discount = 50.00; Line Tax = 55.00 => LineTotal = 605.00
        // QuoteLevelDiscount = 30.00 => Subtotal = 600.00, Discount = 80.00, Tax = 55.00, TotalAmount = 575.00
        var quote = await quoteService.CreateAsync(new SaveQuoteRequestDto
        {
            OpportunityId = opp.OpportunityId,
            AccountId = account.AccountId,
            PriceListId = priceList.PriceListId,
            QuoteLevelDiscount = 30m,
            Lines =
            [
                new SaveQuoteLineRequestDto
                {
                    ProductId = activeProd.ProductId,
                    Quantity = 5m,
                    UnitPrice = null, // resolved from PriceListItem (120.00)
                    Discount = 50m,
                    Tax = 55m
                }
            ]
        });

        Assert.Equal(QuoteStatus.Draft, quote.Status);
        Assert.Equal(120.00m, quote.Lines[0].UnitPrice);
        Assert.Equal(600.00m, quote.Subtotal);
        Assert.Equal(80.00m, quote.Discount);
        Assert.Equal(55.00m, quote.Tax);
        Assert.Equal(575.00m, quote.TotalAmount);

        // Cannot accept Draft quote directly without activating first
        await Assert.ThrowsAsync<BusinessRuleException>(() => quoteService.AcceptAsync(quote.QuoteId));

        var activated = await quoteService.ActivateAsync(quote.QuoteId);
        Assert.Equal(QuoteStatus.Active, activated.Status);

        var accepted = await quoteService.AcceptAsync(quote.QuoteId);
        Assert.Equal(QuoteStatus.Accepted, accepted.Status);
    }

    [Fact]
    public async Task OrderInvoiceAndPaymentLifecycle_EnforcesAllBusinessRulesAndBalances()
    {
        using var scope = new SqliteTestScope();
        var accountService = scope.CreateAccountService();
        var oppService = scope.CreateOpportunityService();
        var productService = scope.CreateProductService();
        var quoteService = scope.CreateQuoteService();
        var orderService = scope.CreateOrderService();
        var invoiceService = scope.CreateInvoiceService();

        var account = await accountService.CreateAsync(new SaveAccountRequestDto("Silverline Retail", "Retail", null, null, null, null));
        var opp = await oppService.CreateAsync(new SaveOpportunityRequestDto
        {
            Name = "POS Rollout",
            AccountId = account.AccountId,
            EstimatedRevenue = 2000m,
            Probability = 75,
            SalesStage = OpportunityStage.Propose
        });
        var prod = await productService.CreateAsync(new SaveProductRequestDto
        {
            ProductCode = "POS-TERM",
            ProductName = "POS Terminal",
            Unit = "Unit",
            DefaultPrice = 500m,
            IsActive = true
        });

        var quote = await quoteService.CreateAsync(new SaveQuoteRequestDto
        {
            OpportunityId = opp.OpportunityId,
            AccountId = account.AccountId,
            Lines = [new SaveQuoteLineRequestDto { ProductId = prod.ProductId, Quantity = 2m, Discount = 0m, Tax = 100m }]
        });

        // Cannot create order from non-Accepted quote
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            orderService.CreateFromQuoteAsync(new CreateOrderFromQuoteRequestDto { QuoteId = quote.QuoteId }));

        await quoteService.ActivateAsync(quote.QuoteId);
        await quoteService.AcceptAsync(quote.QuoteId);

        var order = await orderService.CreateFromQuoteAsync(new CreateOrderFromQuoteRequestDto { QuoteId = quote.QuoteId });
        Assert.Equal(SalesOrderStatus.Draft, order.Status);
        Assert.Equal(1100.00m, order.TotalAmount);

        // Duplicate active order blocked unless AllowDuplicate=true
        await Assert.ThrowsAsync<ConflictException>(() =>
            orderService.CreateFromQuoteAsync(new CreateOrderFromQuoteRequestDto { QuoteId = quote.QuoteId }));

        // Cannot create invoice from Draft order
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            invoiceService.CreateFromOrderAsync(new CreateInvoiceFromOrderRequestDto { SalesOrderId = order.SalesOrderId }));

        var confirmed = await orderService.ConfirmAsync(order.SalesOrderId);
        Assert.Equal(SalesOrderStatus.Confirmed, confirmed.Status);

        var invoice = await invoiceService.CreateFromOrderAsync(new CreateInvoiceFromOrderRequestDto { SalesOrderId = order.SalesOrderId });
        Assert.Equal(InvoiceStatus.Draft, invoice.Status);
        Assert.Equal(1100.00m, invoice.BalanceDue);

        // Cannot pay Draft invoice
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            invoiceService.RecordPaymentAsync(invoice.InvoiceId, new RecordInvoicePaymentRequestDto { Amount = 100m, PaymentMethod = "ACH" }));

        var issued = await invoiceService.IssueAsync(invoice.InvoiceId);
        Assert.Equal(InvoiceStatus.Issued, issued.Status);

        // Issued invoice cannot be modified
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            invoiceService.UpdateDraftAsync(invoice.InvoiceId, new UpdateInvoiceDraftRequestDto { Notes = "Illegal edit" }));

        // Overpayment rejected
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            invoiceService.RecordPaymentAsync(invoice.InvoiceId, new RecordInvoicePaymentRequestDto { Amount = 1200m, PaymentMethod = "ACH" }));

        // Partial payment -> PartiallyPaid
        var partial = await invoiceService.RecordPaymentAsync(invoice.InvoiceId, new RecordInvoicePaymentRequestDto { Amount = 400m, PaymentMethod = "Wire", ReferenceNumber = "W-01" });
        Assert.Equal(InvoiceStatus.PartiallyPaid, partial.Status);
        Assert.Equal(400.00m, partial.AmountPaid);
        Assert.Equal(700.00m, partial.BalanceDue);

        // Final payment -> Paid
        var paid = await invoiceService.RecordPaymentAsync(invoice.InvoiceId, new RecordInvoicePaymentRequestDto { Amount = 700m, PaymentMethod = "ACH", ReferenceNumber = "ACH-02" });
        Assert.Equal(InvoiceStatus.Paid, paid.Status);
        Assert.Equal(1100.00m, paid.AmountPaid);
        Assert.Equal(0m, paid.BalanceDue);
        Assert.Equal(2, paid.Payments.Count);
    }
}
