using System.Net;
using System.Net.Http.Json;
using SmartSales.Core.DTOs;
using SmartSales.Core.Enums;
using Xunit;

namespace SmartSales.IntegrationTests;

public class FullBusinessWorkflowIntegrationTests : IClassFixture<SmartSalesWebFixture>
{
    private readonly SmartSalesWebFixture _fixture;

    public FullBusinessWorkflowIntegrationTests(SmartSalesWebFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task Complete13StepBusinessWorkflow_ExecutesEndToEnd_AndReconcilesReports()
    {
        using var authed = await _fixture.CreateAuthenticatedClientAsync();

        // 1. Create a lead
        var createLeadResp = await authed.PostAsJsonAsync("/api/leads", new SaveLeadRequestDto(
            FirstName: "Priya",
            LastName: "Kapoor",
            CompanyName: "Vanguard Logistics E2E",
            Email: "priya.e2e@vanguard.test",
            Phone: "+1-555-810-9200",
            Website: "https://vanguard.test",
            Industry: "Logistics",
            LeadSource: LeadSource.Website,
            EstimatedBudget: 25000m,
            Rating: LeadRating.Hot), SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Created, createLeadResp.StatusCode);
        var lead = await createLeadResp.Content.ReadFromJsonAsync<LeadDto>(SmartSalesWebFixture.JsonOptions);
        Assert.NotNull(lead);

        // 2. Qualify the lead -> creates Account, Contact, and Opportunity in transaction
        var qualifyResp = await authed.PostAsJsonAsync(
            $"/api/leads/{lead!.LeadId}/qualify",
            new QualifyLeadRequestDto(OpportunityName: "Vanguard Fleet Suite"),
            SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.OK, qualifyResp.StatusCode);
        var qualifyResult = await qualifyResp.Content.ReadFromJsonAsync<QualifyLeadResultDto>(SmartSalesWebFixture.JsonOptions);
        Assert.NotNull(qualifyResult);
        Assert.False(qualifyResult!.ReusedExistingAccount);
        Assert.False(qualifyResult.ReusedExistingContact);

        // Verify repeat qualification fails with 422
        var requalifyResp = await authed.PostAsJsonAsync(
            $"/api/leads/{lead.LeadId}/qualify",
            new QualifyLeadRequestDto(),
            SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, requalifyResp.StatusCode);

        // 3. Reuse Account & 4. Reuse Contact by qualifying a second lead into the same Account
        var lead2Resp = await authed.PostAsJsonAsync("/api/leads", new SaveLeadRequestDto(
            FirstName: "Priya",
            LastName: "Kapoor",
            CompanyName: "Vanguard Logistics E2E",
            Email: "priya.e2e@vanguard.test",
            Phone: "+1-555-810-9201",
            Website: null,
            Industry: "Logistics",
            LeadSource: LeadSource.Referral,
            EstimatedBudget: 10000m,
            Rating: LeadRating.Warm,
            AllowDuplicate: true), SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Created, lead2Resp.StatusCode);
        var lead2 = await lead2Resp.Content.ReadFromJsonAsync<LeadDto>(SmartSalesWebFixture.JsonOptions);

        var qualify2Resp = await authed.PostAsJsonAsync(
            $"/api/leads/{lead2!.LeadId}/qualify",
            new QualifyLeadRequestDto(ExistingAccountId: qualifyResult.AccountId),
            SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.OK, qualify2Resp.StatusCode);
        var qualify2 = await qualify2Resp.Content.ReadFromJsonAsync<QualifyLeadResultDto>(SmartSalesWebFixture.JsonOptions);
        Assert.True(qualify2!.ReusedExistingAccount);
        Assert.True(qualify2.ReusedExistingContact);
        Assert.Equal(qualifyResult.AccountId, qualify2.AccountId);
        Assert.Equal(qualifyResult.ContactId, qualify2.ContactId);

        // Verify Account and Contact detail endpoints show related records
        var accDetailResp = await authed.GetAsync($"/api/accounts/{qualifyResult.AccountId}");
        Assert.Equal(HttpStatusCode.OK, accDetailResp.StatusCode);
        var accDetail = await accDetailResp.Content.ReadFromJsonAsync<AccountDetailDto>(SmartSalesWebFixture.JsonOptions);
        Assert.Single(accDetail!.Contacts);
        Assert.Equal(2, accDetail.Opportunities.Count);

        // Deleting referenced account must fail with 422
        var delAccResp = await authed.DeleteAsync($"/api/accounts/{qualifyResult.AccountId}");
        Assert.Equal(HttpStatusCode.UnprocessableEntity, delAccResp.StatusCode);

        // 5. Log Activity on Opportunity & 6. Move Opportunity through all stages (Qualify -> Develop -> Propose -> Close)
        var activityResp = await authed.PostAsJsonAsync("/api/activities", new SaveActivityRequestDto
        {
            Subject = "Discovery Architecture Call",
            ActivityType = ActivityType.PhoneCall,
            Priority = ActivityPriority.High,
            Status = ActivityStatus.Open,
            DueDate = DateTime.UtcNow.AddDays(3),
            RegardingEntityType = RegardingEntityType.Opportunity,
            RegardingEntityId = qualifyResult.OpportunityId
        }, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Created, activityResp.StatusCode);

        foreach (var (stage, prob) in new[]
        {
            (OpportunityStage.Develop, 50),
            (OpportunityStage.Propose, 75),
            (OpportunityStage.Close, 90)
        })
        {
            var stageResp = await authed.PatchAsJsonAsync(
                $"/api/opportunities/{qualifyResult.OpportunityId}/stage",
                new ChangeOpportunityStageRequestDto { TargetStage = stage, Probability = prob },
                SmartSalesWebFixture.JsonOptions);
            Assert.Equal(HttpStatusCode.OK, stageResp.StatusCode);
        }

        // 7. Mark Opportunity Won
        var winResp = await authed.PostAsJsonAsync(
            $"/api/opportunities/{qualifyResult.OpportunityId}/win",
            new WinOpportunityRequestDto { ActualRevenue = 12000m, Notes = "PO Confirmed" },
            SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.OK, winResp.StatusCode);
        var wonOpp = await winResp.Content.ReadFromJsonAsync<OpportunityDetailDto>(SmartSalesWebFixture.JsonOptions);
        Assert.Equal(OpportunityStatus.Won, wonOpp!.Status);
        Assert.Equal(100, wonOpp.Probability);
        Assert.Equal(5, wonOpp.StageHistory.Count); // Initial Qualify + Develop + Propose + Close + Won

        // 8. Create Product, PriceList, Quote -> Activate
        var prodResp = await authed.PostAsJsonAsync("/api/products", new SaveProductRequestDto
        {
            ProductCode = "FLT-E2E-01",
            ProductName = "Fleet Tracking Core",
            Unit = "Site",
            DefaultPrice = 2000m,
            IsActive = true
        }, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Created, prodResp.StatusCode);
        var product = await prodResp.Content.ReadFromJsonAsync<ProductDetailDto>(SmartSalesWebFixture.JsonOptions);

        var plResp = await authed.PostAsJsonAsync("/api/price-lists", new SavePriceListRequestDto
        {
            Name = "E2E Standard USD",
            Currency = "USD",
            IsActive = true
        }, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Created, plResp.StatusCode);
        var priceList = await plResp.Content.ReadFromJsonAsync<PriceListDetailDto>(SmartSalesWebFixture.JsonOptions);

        var pliResp = await authed.PostAsJsonAsync($"/api/price-lists/{priceList!.PriceListId}/items", new AddPriceListItemRequestDto
        {
            ProductId = product!.ProductId,
            UnitPrice = 2500m
        }, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Created, pliResp.StatusCode);

        // Quote Math: 4 * 2500 = 10000 subtotal; line discount 500, line tax 950 -> lineTotal = 10450; quoteLevelDiscount 450 -> total = 10000
        var quoteResp = await authed.PostAsJsonAsync("/api/quotes", new SaveQuoteRequestDto
        {
            OpportunityId = qualifyResult.OpportunityId,
            AccountId = qualifyResult.AccountId,
            ContactId = qualifyResult.ContactId,
            PriceListId = priceList.PriceListId,
            QuoteLevelDiscount = 450m,
            Lines =
            [
                new SaveQuoteLineRequestDto
                {
                    ProductId = product.ProductId,
                    Quantity = 4m,
                    Discount = 500m,
                    Tax = 950m
                }
            ]
        }, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Created, quoteResp.StatusCode);
        var quote = await quoteResp.Content.ReadFromJsonAsync<QuoteDetailDto>(SmartSalesWebFixture.JsonOptions);
        Assert.Equal(10000.00m, quote!.Subtotal);
        Assert.Equal(950.00m, quote.Discount);
        Assert.Equal(950.00m, quote.Tax);
        Assert.Equal(10000.00m, quote.TotalAmount);

        var activateQuoteResp = await authed.PostAsync($"/api/quotes/{quote.QuoteId}/activate", null);
        Assert.Equal(HttpStatusCode.OK, activateQuoteResp.StatusCode);

        // 9. Accept Quote & Verify Printable PDF
        var acceptQuoteResp = await authed.PostAsync($"/api/quotes/{quote.QuoteId}/accept", null);
        Assert.Equal(HttpStatusCode.OK, acceptQuoteResp.StatusCode);

        var quotePdfResp = await authed.GetAsync($"/api/quotes/{quote.QuoteId}/pdf");
        Assert.Equal(HttpStatusCode.OK, quotePdfResp.StatusCode);
        Assert.Equal("application/pdf", quotePdfResp.Content.Headers.ContentType?.MediaType);
        var quotePdfBytes = await quotePdfResp.Content.ReadAsByteArrayAsync();
        Assert.StartsWith("%PDF-", System.Text.Encoding.ASCII.GetString(quotePdfBytes[..5]));

        // 10. Create Sales Order -> Confirm -> Fulfill & Verify Order PDF
        var orderResp = await authed.PostAsJsonAsync("/api/orders/from-quote", new CreateOrderFromQuoteRequestDto
        {
            QuoteId = quote.QuoteId
        }, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Created, orderResp.StatusCode);
        var order = await orderResp.Content.ReadFromJsonAsync<SalesOrderDetailDto>(SmartSalesWebFixture.JsonOptions);
        Assert.Equal(10000.00m, order!.TotalAmount);

        Assert.Equal(HttpStatusCode.OK, (await authed.PostAsync($"/api/orders/{order.SalesOrderId}/confirm", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await authed.PostAsync($"/api/orders/{order.SalesOrderId}/fulfill", null)).StatusCode);

        var orderPdfResp = await authed.GetAsync($"/api/orders/{order.SalesOrderId}/pdf");
        Assert.Equal(HttpStatusCode.OK, orderPdfResp.StatusCode);
        Assert.Equal("application/pdf", orderPdfResp.Content.Headers.ContentType?.MediaType);

        // 11. Generate Invoice -> Issue & Verify Invoice PDF
        var invResp = await authed.PostAsJsonAsync("/api/invoices/from-order", new CreateInvoiceFromOrderRequestDto
        {
            SalesOrderId = order.SalesOrderId
        }, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Created, invResp.StatusCode);
        var invoice = await invResp.Content.ReadFromJsonAsync<InvoiceDetailDto>(SmartSalesWebFixture.JsonOptions);
        Assert.Equal(10000.00m, invoice!.BalanceDue);

        Assert.Equal(HttpStatusCode.OK, (await authed.PostAsync($"/api/invoices/{invoice.InvoiceId}/issue", null)).StatusCode);

        var invPdfResp = await authed.GetAsync($"/api/invoices/{invoice.InvoiceId}/pdf");
        Assert.Equal(HttpStatusCode.OK, invPdfResp.StatusCode);
        Assert.Equal("application/pdf", invPdfResp.Content.Headers.ContentType?.MediaType);

        // 12. Record Payments (Partial -> Overpayment rejected -> Final Pay -> Paid)
        var partialPayResp = await authed.PostAsJsonAsync($"/api/invoices/{invoice.InvoiceId}/payments", new RecordInvoicePaymentRequestDto
        {
            Amount = 4000m,
            PaymentMethod = "Bank Transfer",
            ReferenceNumber = "WIRE-E2E-1"
        }, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.OK, partialPayResp.StatusCode);
        var partiallyPaid = await partialPayResp.Content.ReadFromJsonAsync<InvoiceDetailDto>(SmartSalesWebFixture.JsonOptions);
        Assert.Equal(InvoiceStatus.PartiallyPaid, partiallyPaid!.Status);
        Assert.Equal(6000.00m, partiallyPaid.BalanceDue);

        var overPayResp = await authed.PostAsJsonAsync($"/api/invoices/{invoice.InvoiceId}/payments", new RecordInvoicePaymentRequestDto
        {
            Amount = 7000m,
            PaymentMethod = "Bank Transfer"
        }, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, overPayResp.StatusCode);

        var finalPayResp = await authed.PostAsJsonAsync($"/api/invoices/{invoice.InvoiceId}/payments", new RecordInvoicePaymentRequestDto
        {
            Amount = 6000m,
            PaymentMethod = "ACH",
            ReferenceNumber = "ACH-E2E-2"
        }, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.OK, finalPayResp.StatusCode);
        var paidInvoice = await finalPayResp.Content.ReadFromJsonAsync<InvoiceDetailDto>(SmartSalesWebFixture.JsonOptions);
        Assert.Equal(InvoiceStatus.Paid, paidInvoice!.Status);
        Assert.Equal(10000.00m, paidInvoice.AmountPaid);
        Assert.Equal(0m, paidInvoice.BalanceDue);

        // 13. Verify Dashboard & Reports & CSV Export
        var dashResp = await authed.GetAsync("/api/reports/dashboard");
        Assert.Equal(HttpStatusCode.OK, dashResp.StatusCode);
        var dash = await dashResp.Content.ReadFromJsonAsync<DashboardMetricsDto>(SmartSalesWebFixture.JsonOptions);
        Assert.Equal(2, dash!.TotalLeads);
        Assert.Equal(2, dash.QualifiedLeads);
        Assert.Equal(100m, dash.LeadConversionRate);
        Assert.Equal(1, dash.WonOpportunities);
        Assert.Equal(12000.00m, dash.TotalWonRevenue);
        Assert.Equal(10000.00m, dash.TotalInvoicedRevenue);
        Assert.Equal(10000.00m, dash.TotalCashCollected);
        Assert.Equal(0m, dash.OutstandingInvoiceBalance);

        foreach (var rpt in new[] { "leads", "accounts", "contacts", "opportunities", "sales-revenue", "quotes", "invoices", "activities" })
        {
            var rptResp = await authed.GetAsync($"/api/reports/{rpt}");
            Assert.Equal(HttpStatusCode.OK, rptResp.StatusCode);
        }

        var csvResp = await authed.GetAsync("/api/reports/sales-revenue/export");
        Assert.Equal(HttpStatusCode.OK, csvResp.StatusCode);
        Assert.Equal("text/csv", csvResp.Content.Headers.ContentType?.MediaType);
        var csv = await csvResp.Content.ReadAsStringAsync();
        Assert.Contains("Vanguard Logistics E2E", csv);
    }
}
