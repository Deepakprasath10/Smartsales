using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Identity;

namespace SmartSales.Infrastructure.Data;

public class SmartSalesDbSeeder
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly RoleManager<IdentityRole<Guid>> _roleManager;
    private readonly IUnitOfWork _unitOfWork;
    private readonly IConfiguration _configuration;
    private readonly ILogger<SmartSalesDbSeeder> _logger;

    public SmartSalesDbSeeder(
        SmartSalesDbContext dbContext,
        UserManager<ApplicationUser> userManager,
        RoleManager<IdentityRole<Guid>> roleManager,
        IUnitOfWork unitOfWork,
        IConfiguration configuration,
        ILogger<SmartSalesDbSeeder> logger)
    {
        _dbContext = dbContext;
        _userManager = userManager;
        _roleManager = roleManager;
        _unitOfWork = unitOfWork;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task SeedAsync(CancellationToken cancellationToken = default)
    {
        await SeedInitialAdminAsync();
        await SeedDemoDataAsync(cancellationToken);
    }

    private async Task SeedInitialAdminAsync()
    {
        const string adminRole = "Admin";
        if (!await _roleManager.RoleExistsAsync(adminRole))
        {
            await _roleManager.CreateAsync(new IdentityRole<Guid>(adminRole));
        }

        if (await _userManager.Users.AnyAsync())
        {
            return;
        }

        var adminEmail = _configuration["AdminSeed:Email"];
        var adminPassword = _configuration["AdminSeed:Password"];
        var adminFullName = _configuration["AdminSeed:FullName"] ?? "SmartSales Administrator";

        if (string.IsNullOrWhiteSpace(adminEmail) || string.IsNullOrWhiteSpace(adminPassword))
        {
            _logger.LogInformation(
                "Initial administrator seed skipped because AdminSeed:Email / AdminSeed:Password are not configured.");
            return;
        }

        var adminUser = new ApplicationUser
        {
            Id = Guid.NewGuid(),
            UserName = adminEmail.Trim().ToLowerInvariant(),
            Email = adminEmail.Trim().ToLowerInvariant(),
            FullName = adminFullName.Trim(),
            EmailConfirmed = true
        };

        var createResult = await _userManager.CreateAsync(adminUser, adminPassword);
        if (!createResult.Succeeded)
        {
            var errors = string.Join("; ", createResult.Errors.Select(e => e.Description));
            throw new InvalidOperationException($"Failed to seed initial administrator account: {errors}");
        }

        await _userManager.AddToRoleAsync(adminUser, adminRole);
        _logger.LogInformation("Initial administrator account seeded for {Email}.", adminUser.Email);
    }

    private async Task SeedDemoDataAsync(CancellationToken cancellationToken)
    {
        if (await _dbContext.Products.IgnoreQueryFilters().AnyAsync(cancellationToken) ||
            await _dbContext.Accounts.IgnoreQueryFilters().AnyAsync(cancellationToken))
        {
            return;
        }

        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var now = DateTime.UtcNow;

            var prodCore = new Product
            {
                ProductId = Guid.Parse("10000000-0000-0000-0000-000000000001"),
                ProductName = "SmartSales Core CRM License",
                ProductCode = "CRM-CORE-1Y",
                Description = "Annual per-seat license for core lead, contact, and pipeline management.",
                Unit = "Seat/Year",
                DefaultPrice = 499.00m,
                IsActive = true
            };

            var prodEnterprise = new Product
            {
                ProductId = Guid.Parse("10000000-0000-0000-0000-000000000002"),
                ProductName = "SmartSales Enterprise Suite",
                ProductCode = "CRM-ENT-1Y",
                Description = "Full quote-to-invoice commercial suite with multi-price-list support.",
                Unit = "Seat/Year",
                DefaultPrice = 999.00m,
                IsActive = true
            };

            var prodOnboarding = new Product
            {
                ProductId = Guid.Parse("10000000-0000-0000-0000-000000000003"),
                ProductName = "CRM Onboarding & Data Migration",
                ProductCode = "SVC-ONBOARD",
                Description = "Fixed-scope implementation and legacy CSV import package.",
                Unit = "Package",
                DefaultPrice = 2500.00m,
                IsActive = true
            };

            var prodSupport = new Product
            {
                ProductId = Guid.Parse("10000000-0000-0000-0000-000000000004"),
                ProductName = "Priority SLA Support",
                ProductCode = "SUP-SLA-1Y",
                Description = "24x5 priority ticket and phone support add-on.",
                Unit = "Year",
                DefaultPrice = 1200.00m,
                IsActive = true
            };

            _dbContext.Products.AddRange(prodCore, prodEnterprise, prodOnboarding, prodSupport);

            var standardPriceList = new PriceList
            {
                PriceListId = Guid.Parse("20000000-0000-0000-0000-000000000001"),
                Name = "Standard USD 2026",
                Currency = "USD",
                IsActive = true
            };
            _dbContext.PriceLists.Add(standardPriceList);

            _dbContext.PriceListItems.AddRange(
                new PriceListItem { PriceListId = standardPriceList.PriceListId, ProductId = prodCore.ProductId, UnitPrice = 499.00m },
                new PriceListItem { PriceListId = standardPriceList.PriceListId, ProductId = prodEnterprise.ProductId, UnitPrice = 949.00m },
                new PriceListItem { PriceListId = standardPriceList.PriceListId, ProductId = prodOnboarding.ProductId, UnitPrice = 2500.00m },
                new PriceListItem { PriceListId = standardPriceList.PriceListId, ProductId = prodSupport.ProductId, UnitPrice = 1100.00m }
            );

            var accountNorthwind = new Account
            {
                AccountId = Guid.Parse("30000000-0000-0000-0000-000000000001"),
                AccountName = "Northwind Logistics Ltd.",
                Industry = "Supply Chain & Logistics",
                Website = "https://northwind-logistics.example.com",
                Phone = "+1-555-0140",
                Email = "procurement@northwind-logistics.example.com",
                Address = "450 Harbor Blvd, Seattle, WA 98101"
            };

            var accountContoso = new Account
            {
                AccountId = Guid.Parse("30000000-0000-0000-0000-000000000002"),
                AccountName = "Contoso Manufacturing Inc.",
                Industry = "Industrial Manufacturing",
                Website = "https://contoso-mfg.example.com",
                Phone = "+1-555-0188",
                Email = "it@contoso-mfg.example.com",
                Address = "1200 Industrial Pkwy, Austin, TX 78701"
            };

            _dbContext.Accounts.AddRange(accountNorthwind, accountContoso);

            var contactElena = new Contact
            {
                ContactId = Guid.Parse("40000000-0000-0000-0000-000000000001"),
                FirstName = "Elena",
                LastName = "Rostova",
                Email = "elena.rostova@northwind-logistics.example.com",
                Phone = "+1-555-0141",
                JobTitle = "VP of Commercial Operations",
                AccountId = accountNorthwind.AccountId
            };

            var contactMarcus = new Contact
            {
                ContactId = Guid.Parse("40000000-0000-0000-0000-000000000002"),
                FirstName = "Marcus",
                LastName = "Vance",
                Email = "m.vance@contoso-mfg.example.com",
                Phone = "+1-555-0189",
                JobTitle = "IT Director",
                AccountId = accountContoso.AccountId
            };

            _dbContext.Contacts.AddRange(contactElena, contactMarcus);

            var lead1 = new Lead
            {
                LeadId = Guid.Parse("50000000-0000-0000-0000-000000000001"),
                FirstName = "Priya",
                LastName = "Nair",
                CompanyName = "Apex Retail Group",
                Email = "priya.nair@apexretail.example.com",
                Phone = "+1-555-0192",
                Website = "https://apexretail.example.com",
                Industry = "Retail",
                LeadSource = LeadSource.Website,
                EstimatedBudget = 12000.00m,
                Rating = LeadRating.Hot,
                Status = LeadStatus.New
            };

            var lead2 = new Lead
            {
                LeadId = Guid.Parse("50000000-0000-0000-0000-000000000002"),
                FirstName = "David",
                LastName = "Kim",
                CompanyName = "BluePeak Healthcare",
                Email = "dkim@bluepeak.example.com",
                Phone = "+1-555-0175",
                Industry = "Healthcare",
                LeadSource = LeadSource.Referral,
                EstimatedBudget = 8500.00m,
                Rating = LeadRating.Warm,
                Status = LeadStatus.Contacted
            };

            _dbContext.Leads.AddRange(lead1, lead2);

            var opportunity = new Opportunity
            {
                OpportunityId = Guid.Parse("60000000-0000-0000-0000-000000000001"),
                Name = "Northwind 10-Seat Enterprise Rollout",
                AccountId = accountNorthwind.AccountId,
                PrimaryContactId = contactElena.ContactId,
                EstimatedRevenue = 11990.00m,
                Probability = 75,
                ExpectedCloseDate = now.AddDays(21),
                SalesStage = OpportunityStage.Propose,
                Status = OpportunityStatus.Open,
                Description = "Multi-department rollout including onboarding and 10 enterprise seats."
            };
            _dbContext.Opportunities.Add(opportunity);

            _dbContext.OpportunityStageHistories.AddRange(
                new OpportunityStageHistory
                {
                    OpportunityId = opportunity.OpportunityId,
                    FromStage = null,
                    ToStage = OpportunityStage.Qualify,
                    FromStatus = null,
                    ToStatus = OpportunityStatus.Open,
                    Probability = 25,
                    EstimatedRevenue = opportunity.EstimatedRevenue,
                    Reason = "Initial enterprise inquiry",
                    ChangedAt = now.AddDays(-12)
                },
                new OpportunityStageHistory
                {
                    OpportunityId = opportunity.OpportunityId,
                    FromStage = OpportunityStage.Qualify,
                    ToStage = OpportunityStage.Develop,
                    FromStatus = OpportunityStatus.Open,
                    ToStatus = OpportunityStatus.Open,
                    Probability = 50,
                    EstimatedRevenue = opportunity.EstimatedRevenue,
                    Reason = "Confirmed multi-department technical scope",
                    ChangedAt = now.AddDays(-8)
                },
                new OpportunityStageHistory
                {
                    OpportunityId = opportunity.OpportunityId,
                    FromStage = OpportunityStage.Develop,
                    ToStage = OpportunityStage.Propose,
                    FromStatus = OpportunityStatus.Open,
                    ToStatus = OpportunityStatus.Open,
                    Probability = 75,
                    EstimatedRevenue = opportunity.EstimatedRevenue,
                    Reason = "Delivered QUO-2026-0001 proposal",
                    ChangedAt = now.AddDays(-5)
                });

            var quote = new Quote
            {
                QuoteId = Guid.Parse("70000000-0000-0000-0000-000000000001"),
                QuoteNumber = "QUO-2026-0001",
                OpportunityId = opportunity.OpportunityId,
                AccountId = accountNorthwind.AccountId,
                ContactId = contactElena.ContactId,
                PriceListId = standardPriceList.PriceListId,
                QuoteDate = now.AddDays(-5),
                ExpiryDate = now.AddDays(25),
                Status = QuoteStatus.Active,
                Subtotal = 11990.00m,
                QuoteLevelDiscount = 0m,
                Discount = 500.00m,
                Tax = 1149.00m,
                TotalAmount = 12639.00m,
                Notes = "Includes onboarding migration and 10 Enterprise Suite annual seats."
            };
            _dbContext.Quotes.Add(quote);

            _dbContext.QuoteDetails.AddRange(
                new QuoteDetail
                {
                    QuoteId = quote.QuoteId,
                    ProductId = prodEnterprise.ProductId,
                    ProductNameSnapshot = prodEnterprise.ProductName,
                    ProductCodeSnapshot = prodEnterprise.ProductCode,
                    UnitSnapshot = prodEnterprise.Unit,
                    Quantity = 10m,
                    UnitPrice = 949.00m,
                    Discount = 500.00m,
                    Tax = 899.00m,
                    LineTotal = 9889.00m
                },
                new QuoteDetail
                {
                    QuoteId = quote.QuoteId,
                    ProductId = prodOnboarding.ProductId,
                    ProductNameSnapshot = prodOnboarding.ProductName,
                    ProductCodeSnapshot = prodOnboarding.ProductCode,
                    UnitSnapshot = prodOnboarding.Unit,
                    Quantity = 1m,
                    UnitPrice = 2500.00m,
                    Discount = 0m,
                    Tax = 250.00m,
                    LineTotal = 2750.00m
                }
            );

            var salesOrder = new SalesOrder
            {
                SalesOrderId = Guid.Parse("80000000-0000-0000-0000-000000000001"),
                OrderNumber = "ORD-2026-0001",
                QuoteId = null,
                AccountId = accountContoso.AccountId,
                ContactId = contactMarcus.ContactId,
                Currency = "USD",
                OrderDate = now.AddDays(-10),
                Status = SalesOrderStatus.Fulfilled,
                Subtotal = 5194.00m,
                Discount = 200.00m,
                Tax = 495.00m,
                TotalAmount = 5489.00m
            };
            _dbContext.SalesOrders.Add(salesOrder);

            _dbContext.SalesOrderDetails.AddRange(
                new SalesOrderDetail
                {
                    SalesOrderId = salesOrder.SalesOrderId,
                    ProductId = prodCore.ProductId,
                    ProductNameSnapshot = prodCore.ProductName,
                    ProductCodeSnapshot = prodCore.ProductCode,
                    UnitSnapshot = prodCore.Unit,
                    Quantity = 6m,
                    UnitPrice = 499.00m,
                    Discount = 0m,
                    Tax = 299.40m,
                    LineTotal = 3293.40m
                },
                new SalesOrderDetail
                {
                    SalesOrderId = salesOrder.SalesOrderId,
                    ProductId = prodSupport.ProductId,
                    ProductNameSnapshot = prodSupport.ProductName,
                    ProductCodeSnapshot = prodSupport.ProductCode,
                    UnitSnapshot = prodSupport.Unit,
                    Quantity = 2m,
                    UnitPrice = 1100.00m,
                    Discount = 200.00m,
                    Tax = 195.60m,
                    LineTotal = 2195.60m
                }
            );

            var invoice = new Invoice
            {
                InvoiceId = Guid.Parse("90000000-0000-0000-0000-000000000001"),
                InvoiceNumber = "INV-2026-0001",
                SalesOrderId = salesOrder.SalesOrderId,
                AccountId = accountContoso.AccountId,
                ContactId = contactMarcus.ContactId,
                Currency = "USD",
                InvoiceDate = now.AddDays(-7),
                DueDate = now.AddDays(23),
                Status = InvoiceStatus.PartiallyPaid,
                Subtotal = 5194.00m,
                Discount = 200.00m,
                Tax = 495.00m,
                TotalAmount = 5489.00m,
                AmountPaid = 2500.00m,
                BalanceDue = 2989.00m
            };
            _dbContext.Invoices.Add(invoice);

            _dbContext.InvoiceDetails.AddRange(
                new InvoiceDetail
                {
                    InvoiceId = invoice.InvoiceId,
                    ProductId = prodCore.ProductId,
                    ProductNameSnapshot = prodCore.ProductName,
                    ProductCodeSnapshot = prodCore.ProductCode,
                    UnitSnapshot = prodCore.Unit,
                    Quantity = 6m,
                    UnitPrice = 499.00m,
                    Discount = 0m,
                    Tax = 299.40m,
                    LineTotal = 3293.40m
                },
                new InvoiceDetail
                {
                    InvoiceId = invoice.InvoiceId,
                    ProductId = prodSupport.ProductId,
                    ProductNameSnapshot = prodSupport.ProductName,
                    ProductCodeSnapshot = prodSupport.ProductCode,
                    UnitSnapshot = prodSupport.Unit,
                    Quantity = 2m,
                    UnitPrice = 1100.00m,
                    Discount = 200.00m,
                    Tax = 195.60m,
                    LineTotal = 2195.60m
                }
            );

            _dbContext.InvoicePayments.Add(new InvoicePayment
            {
                InvoiceId = invoice.InvoiceId,
                Amount = 2500.00m,
                PaymentDate = now.AddDays(-4),
                PaymentMethod = "ACH Bank Transfer",
                ReferenceNumber = "ACH-CONTOSO-8841",
                Notes = "Initial deposit payment"
            });

            _dbContext.Activities.AddRange(
                new Activity
                {
                    Subject = "Review Quote QUO-2026-0001 with Elena Rostova",
                    ActivityType = ActivityType.Appointment,
                    Description = "Walk through enterprise seat pricing and onboarding schedule.",
                    DueDate = now.AddDays(2),
                    Priority = ActivityPriority.High,
                    Status = ActivityStatus.Open,
                    RegardingEntityType = RegardingEntityType.Opportunity,
                    RegardingEntityId = opportunity.OpportunityId
                },
                new Activity
                {
                    Subject = "Discovery call with Priya Nair",
                    ActivityType = ActivityType.PhoneCall,
                    Description = "Confirm team size and migration requirements.",
                    DueDate = now.AddDays(1),
                    Priority = ActivityPriority.Normal,
                    Status = ActivityStatus.Open,
                    RegardingEntityType = RegardingEntityType.Lead,
                    RegardingEntityId = lead1.LeadId
                }
            );

            await _dbContext.SaveChangesAsync(ct);
            _logger.LogInformation("SmartSales demonstration catalog and CRM records seeded.");
        }, cancellationToken);
    }
}
