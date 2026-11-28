using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;

namespace SmartSales.Infrastructure.Data;

public record DemoSeedReport(
    int LeadsInserted,
    int AccountsInserted,
    int ContactsInserted,
    int OpportunitiesInserted,
    int ActivitiesInserted,
    int ProductsInserted,
    int PriceListsInserted,
    int PriceListItemsInserted,
    int QuotesInserted,
    int QuoteDetailsInserted,
    int SalesOrdersInserted,
    int SalesOrderDetailsInserted,
    int InvoicesInserted,
    int InvoiceDetailsInserted,
    int PaymentsInserted,
    int TotalLeads,
    int TotalAccounts,
    int TotalContacts,
    int TotalOpportunities,
    int TotalActivities,
    int TotalProducts,
    int TotalPriceLists,
    int TotalPriceListItems,
    int TotalQuotes,
    int TotalQuoteDetails,
    int TotalSalesOrders,
    int TotalSalesOrderDetails,
    int TotalInvoices,
    int TotalInvoiceDetails
);

/// <summary>
/// Idempotent development/demo dataset generator producing 50 interconnected records per primary CRM module
/// using deterministic UUIDs and DEMO reference prefixes without overwriting or deleting existing records.
/// </summary>
public class DemoDataSeeder
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<DemoDataSeeder> _logger;

    private static readonly string[] Industries =
    [
        "Manufacturing",
        "IT Services",
        "Healthcare",
        "Retail",
        "Logistics",
        "Education",
        "Banking",
        "Construction",
        "Telecommunications"
    ];

    private static readonly string[] CompanyPrefixes =
    [
        "Apex", "BlueRidge", "Cascade", "Crestline", "Evergreen", "Frontier",
        "Harborview", "Horizon", "Keystone", "Meridian", "Monarch", "Nexus",
        "Northstar", "Oakridge", "Pacific", "Pinnacle", "Redwood", "Silverline",
        "Solstice", "Summit", "Trident", "Vanguard", "Vertex", "Westgate"
    ];

    private static readonly string[] CompanySuffixes =
    [
        "Technologies", "Systems", "Industries", "Logistics", "Health", "Retail Group",
        "Financial", "Networks", "Engineering", "Solutions", "Dynamics", "Holdings"
    ];

    private static readonly string[] FirstNames =
    [
        "Aarav", "Sophia", "Liam", "Maya", "Noah", "Olivia", "Ethan", "Nadia",
        "Lucas", "Chloe", "Mason", "Hannah", "Arjun", "Grace", "Daniel", "Zoe",
        "Caleb", "Amara", "Henry", "Elena", "Julian", "Clara", "Nolan", "Rachel", "Owen"
    ];

    private static readonly string[] LastNames =
    [
        "Patel", "Reynolds", "Mercer", "Kowalski", "Bennett", "al-Mansoor", "Chen", "Morales",
        "Sullivan", "Takahashi", "Haddad", "Lindqvist", "Brooks", "Ferreira", "Okafor",
        "Campbell", "Vargas", "Donovan", "Kulkarni", "Fischer", "Wallace", "Nguyen", "Foster", "Bates"
    ];

    private static readonly string[] JobTitles =
    [
        "VP of Operations", "Chief Information Officer", "Procurement Director", "Head of Finance",
        "IT Infrastructure Lead", "Director of Sales Ops", "Supply Chain Manager", "Engineering Manager",
        "Commercial Controller", "Regional General Manager"
    ];

    private static readonly (string Name, string CodePrefix, string Unit, decimal BasePrice)[] CatalogTemplates =
    [
        ("Enterprise Revenue Analytics Suite", "DEMO-ANL", "Seat/Year", 640m),
        ("Cloud Data Sync Connector", "DEMO-CON", "Module", 1800m),
        ("Field Sales Mobile App", "DEMO-MOB", "Seat/Year", 240m),
        ("Automated Quote Engine", "DEMO-QUO", "Seat/Year", 360m),
        ("ERP Ledger Integration Pack", "DEMO-ERP", "Package", 4200m),
        ("Customer Portal Add-On", "DEMO-PRT", "License", 2900m),
        ("Territory & Quota Planner", "DEMO-TER", "Seat/Year", 420m),
        ("AI Forecasting Copilot", "DEMO-AIF", "Seat/Month", 65m),
        ("Dedicated Onboarding Workshop", "DEMO-WRK", "Day", 1600m),
        ("Custom API Implementation", "DEMO-API", "Hour", 195m),
        ("Compliance Audit Trail Module", "DEMO-CMP", "License", 3100m),
        ("Single Sign-On Enterprise Pack", "DEMO-SSO", "Package", 1450m),
        ("Multi-Currency Billing Engine", "DEMO-CUR", "Module", 2750m),
        ("Partner Channel Portal", "DEMO-CHN", "License", 3600m),
        ("Legacy CRM Migration Service", "DEMO-MIG", "Package", 5500m),
        ("24x7 Premier Technical Support", "DEMO-SUP", "Year", 4800m),
        ("Administrator Certification Bundle", "DEMO-TRN", "Package", 1250m),
        ("High-Volume Email Relay", "DEMO-EML", "Unit", 490m),
        ("BI Warehouse Export Pipeline", "DEMO-BIW", "Module", 2200m),
        ("Contract Redline Workflow", "DEMO-CTR", "Seat/Year", 310m),
        ("Automated Renewal Alerts", "DEMO-RNW", "Seat/Month", 49m),
        ("Sandbox Test Environment", "DEMO-SBX", "Year", 1900m),
        ("Executive KPI Scorecard Pack", "DEMO-KPI", "Module", 1350m)
    ];

    public DemoDataSeeder(
        SmartSalesDbContext dbContext,
        IUnitOfWork unitOfWork,
        ILogger<DemoDataSeeder> logger)
    {
        _dbContext = dbContext;
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<DemoSeedReport> SeedAsync(CancellationToken cancellationToken = default)
    {
        return await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var now = DateTime.UtcNow;

            var existingLeadIds = await _dbContext.Leads.IgnoreQueryFilters().Select(x => x.LeadId).ToHashSetAsync(ct);
            var existingLeadCount = await _dbContext.Leads.CountAsync(ct);

            var existingAccountIds = await _dbContext.Accounts.IgnoreQueryFilters().Select(x => x.AccountId).ToHashSetAsync(ct);
            var existingAccountNames = await _dbContext.Accounts.IgnoreQueryFilters().Select(x => x.AccountName.ToLower()).ToHashSetAsync(ct);
            var existingAccountCount = await _dbContext.Accounts.CountAsync(ct);

            var existingContactIds = await _dbContext.Contacts.IgnoreQueryFilters().Select(x => x.ContactId).ToHashSetAsync(ct);
            var existingContactCount = await _dbContext.Contacts.CountAsync(ct);

            var existingOppIds = await _dbContext.Opportunities.IgnoreQueryFilters().Select(x => x.OpportunityId).ToHashSetAsync(ct);
            var existingOppCount = await _dbContext.Opportunities.CountAsync(ct);

            var existingActIds = await _dbContext.Activities.IgnoreQueryFilters().Select(x => x.ActivityId).ToHashSetAsync(ct);
            var existingActCount = await _dbContext.Activities.CountAsync(ct);

            var existingProdIds = await _dbContext.Products.IgnoreQueryFilters().Select(x => x.ProductId).ToHashSetAsync(ct);
            var existingProdCodes = await _dbContext.Products.IgnoreQueryFilters().Select(x => x.ProductCode.ToLower()).ToHashSetAsync(ct);
            var existingProdCount = await _dbContext.Products.CountAsync(ct);

            var existingPlIds = await _dbContext.PriceLists.IgnoreQueryFilters().Select(x => x.PriceListId).ToHashSetAsync(ct);
            var existingPlNames = await _dbContext.PriceLists.IgnoreQueryFilters().Select(x => x.Name.ToLower()).ToHashSetAsync(ct);
            var existingPlCount = await _dbContext.PriceLists.CountAsync(ct);

            var existingQuoteIds = await _dbContext.Quotes.IgnoreQueryFilters().Select(x => x.QuoteId).ToHashSetAsync(ct);
            var existingQuoteNumbers = await _dbContext.Quotes.IgnoreQueryFilters().Select(x => x.QuoteNumber.ToLower()).ToHashSetAsync(ct);
            var existingQuoteCount = await _dbContext.Quotes.CountAsync(ct);

            var existingOrderIds = await _dbContext.SalesOrders.IgnoreQueryFilters().Select(x => x.SalesOrderId).ToHashSetAsync(ct);
            var existingOrderNumbers = await _dbContext.SalesOrders.IgnoreQueryFilters().Select(x => x.OrderNumber.ToLower()).ToHashSetAsync(ct);
            var existingOrderCount = await _dbContext.SalesOrders.CountAsync(ct);

            var existingInvIds = await _dbContext.Invoices.IgnoreQueryFilters().Select(x => x.InvoiceId).ToHashSetAsync(ct);
            var existingInvNumbers = await _dbContext.Invoices.IgnoreQueryFilters().Select(x => x.InvoiceNumber.ToLower()).ToHashSetAsync(ct);
            var existingInvCount = await _dbContext.Invoices.CountAsync(ct);

            // 1. ACCOUNTS (target 50)
            var accountsToAdd = Math.Max(0, 50 - existingAccountCount);
            var addedAccounts = new List<Account>();
            for (var i = 1; i <= 50 && addedAccounts.Count < accountsToAdd; i++)
            {
                var id = DemoGuid(2, i);
                if (existingAccountIds.Contains(id)) continue;

                var prefix = CompanyPrefixes[(i - 1) % CompanyPrefixes.Length];
                var suffix = CompanySuffixes[((i - 1) / CompanyPrefixes.Length * 5 + i) % CompanySuffixes.Length];
                var name = $"{prefix} {suffix} #{i:D2}";
                if (existingAccountNames.Contains(name.ToLowerInvariant()))
                    name = $"{name} Demo";

                var slug = $"{prefix.ToLowerInvariant()}-{i:D2}";
                var industry = Industries[(i - 1) % Industries.Length];
                var created = now.AddDays(-175 + i * 3);

                var acc = new Account
                {
                    AccountId = id,
                    AccountName = name,
                    Industry = industry,
                    Website = $"https://{slug}.example.com",
                    Phone = $"+1-555-02{i:D2}",
                    Email = $"procurement@{slug}.example.com",
                    Address = $"{100 + i * 12} Commerce Pkwy, Suite {200 + i}, Chicago, IL 606{(i % 80):D2}",
                    IsActive = i <= 45,
                    CreatedAt = created,
                    ModifiedAt = created
                };
                addedAccounts.Add(acc);
            }
            if (addedAccounts.Count > 0)
            {
                _dbContext.Accounts.AddRange(addedAccounts);
                await _dbContext.SaveChangesAsync(ct);
            }

            var activeAccountList = await _dbContext.Accounts
                .AsNoTracking()
                .OrderBy(a => a.CreatedAt)
                .ToListAsync(ct);
            var demoAccountsPool = activeAccountList.Where(a => a.IsActive).ToList();
            if (demoAccountsPool.Count == 0) demoAccountsPool = activeAccountList;

            // 2. CONTACTS (target 50)
            var contactsToAdd = Math.Max(0, 50 - existingContactCount);
            var addedContacts = new List<Contact>();
            for (var i = 1; i <= 50 && addedContacts.Count < contactsToAdd; i++)
            {
                var id = DemoGuid(3, i);
                if (existingContactIds.Contains(id)) continue;

                var acc = demoAccountsPool[(i - 1) % demoAccountsPool.Count];
                var first = FirstNames[(i - 1) % FirstNames.Length];
                var last = LastNames[(i * 3 - 1) % LastNames.Length];
                var created = now.AddDays(-165 + i * 3);

                addedContacts.Add(new Contact
                {
                    ContactId = id,
                    FirstName = first,
                    LastName = last,
                    Email = $"{first.ToLowerInvariant()}.{last.ToLowerInvariant().Replace("-", "")}.{i:D2}@example.com",
                    Phone = $"+1-555-03{i:D2}",
                    JobTitle = JobTitles[(i - 1) % JobTitles.Length],
                    AccountId = acc.AccountId,
                    IsActive = i <= 44,
                    CreatedAt = created,
                    ModifiedAt = created
                });
            }
            if (addedContacts.Count > 0)
            {
                _dbContext.Contacts.AddRange(addedContacts);
                await _dbContext.SaveChangesAsync(ct);
            }

            var allContacts = await _dbContext.Contacts.AsNoTracking().ToListAsync(ct);
            var contactsByAccount = allContacts
                .GroupBy(c => c.AccountId)
                .ToDictionary(g => g.Key, g => g.ToList());

            // 3. PRODUCTS (target 50)
            var productsToAdd = Math.Max(0, 50 - existingProdCount);
            var addedProducts = new List<Product>();
            for (var i = 1; i <= 50 && addedProducts.Count < productsToAdd; i++)
            {
                var id = DemoGuid(6, i);
                if (existingProdIds.Contains(id)) continue;

                var tpl = CatalogTemplates[(i - 1) % CatalogTemplates.Length];
                var edition = i <= CatalogTemplates.Length ? "Standard" : "Enterprise";
                var code = $"{tpl.CodePrefix}-{i:D3}";
                while (existingProdCodes.Contains(code.ToLowerInvariant()))
                    code = $"{code}D";

                var priceMultiplier = i <= CatalogTemplates.Length ? 1m : 1.35m;
                var price = Math.Round(tpl.BasePrice * priceMultiplier + (i % 5) * 25m, 2);

                addedProducts.Add(new Product
                {
                    ProductId = id,
                    ProductCode = code,
                    ProductName = $"{tpl.Name} ({edition} v{(i % 3) + 1})",
                    Description = $"Commercial CRM SKU {code} billed per {tpl.Unit.ToLowerInvariant()}.",
                    Unit = tpl.Unit,
                    DefaultPrice = price,
                    IsActive = i <= 43
                });
            }
            if (addedProducts.Count > 0)
            {
                _dbContext.Products.AddRange(addedProducts);
                await _dbContext.SaveChangesAsync(ct);
            }

            var activeProducts = await _dbContext.Products
                .AsNoTracking()
                .Where(p => p.IsActive)
                .OrderBy(p => p.ProductCode)
                .ToListAsync(ct);

            // 4. PRICE LISTS (prefer 5-10 realistic price lists -> target 8) & PRICE LIST ITEMS (>= 100)
            var plConfigs = new (int Idx, string Name, string Currency, bool IsActive, decimal Factor)[]
            {
                (1, "Enterprise Volume USD 2026", "USD", true, 0.92m),
                (2, "SMB Commercial USD 2026", "USD", true, 1.00m),
                (3, "EMEA Enterprise EUR 2026", "EUR", true, 0.94m),
                (4, "UK Commercial GBP 2026", "GBP", true, 0.80m),
                (5, "APAC Growth SGD 2026", "SGD", true, 1.32m),
                (6, "India Partner INR 2026", "INR", true, 82.00m),
                (7, "Legacy 2025 USD Archive", "USD", false, 0.88m)
            };

            var targetPriceLists = Math.Max(0, 8 - existingPlCount);
            var addedPriceLists = new List<PriceList>();
            foreach (var cfg in plConfigs)
            {
                if (addedPriceLists.Count >= targetPriceLists) break;
                var plId = DemoGuid(7, cfg.Idx);
                if (existingPlIds.Contains(plId) || existingPlNames.Contains(cfg.Name.ToLowerInvariant()))
                    continue;

                addedPriceLists.Add(new PriceList
                {
                    PriceListId = plId,
                    Name = cfg.Name,
                    Currency = cfg.Currency,
                    IsActive = cfg.IsActive
                });
            }
            if (addedPriceLists.Count > 0)
            {
                _dbContext.PriceLists.AddRange(addedPriceLists);
                await _dbContext.SaveChangesAsync(ct);
            }

            var allPriceLists = await _dbContext.PriceLists.AsNoTracking().ToListAsync(ct);
            var existingPairs = await _dbContext.PriceListItems
                .AsNoTracking()
                .Select(i => new { i.PriceListId, i.ProductId })
                .ToListAsync(ct);
            var existingPairSet = existingPairs.Select(x => (x.PriceListId, x.ProductId)).ToHashSet();

            var addedPriceListItems = new List<PriceListItem>();
            if (existingPairSet.Count < 120 && activeProducts.Count > 0)
            {
                var neededItems = 130 - existingPairSet.Count;
                for (var plIdx = 0; plIdx < allPriceLists.Count && addedPriceListItems.Count < neededItems; plIdx++)
                {
                    var pl = allPriceLists[plIdx];
                    var factor = plConfigs.FirstOrDefault(c => c.Name == pl.Name).Factor;
                    if (factor == 0m) factor = 1.00m;

                    for (var pIdx = 0; pIdx < activeProducts.Count && addedPriceListItems.Count < neededItems; pIdx++)
                    {
                        var prod = activeProducts[pIdx];
                        if (existingPairSet.Contains((pl.PriceListId, prod.ProductId)))
                            continue;

                        existingPairSet.Add((pl.PriceListId, prod.ProductId));
                        addedPriceListItems.Add(new PriceListItem
                        {
                            PriceListItemId = Guid.NewGuid(),
                            PriceListId = pl.PriceListId,
                            ProductId = prod.ProductId,
                            UnitPrice = Math.Round(prod.DefaultPrice * factor, 2, MidpointRounding.AwayFromZero)
                        });
                    }
                }
            }
            if (addedPriceListItems.Count > 0)
            {
                _dbContext.PriceListItems.AddRange(addedPriceListItems);
                await _dbContext.SaveChangesAsync(ct);
            }

            // 5. OPPORTUNITIES (target 50) + Stage History
            var oppsToAdd = Math.Max(0, 50 - existingOppCount);
            var addedOpps = new List<Opportunity>();
            var addedStageHistories = new List<OpportunityStageHistory>();

            for (var i = 1; i <= 50 && addedOpps.Count < oppsToAdd; i++)
            {
                var oppId = DemoGuid(4, i);
                if (existingOppIds.Contains(oppId)) continue;

                var acc = demoAccountsPool[(i - 1) % demoAccountsPool.Count];
                contactsByAccount.TryGetValue(acc.AccountId, out var accContacts);
                var contact = accContacts?.FirstOrDefault();

                var monthOffset = -((i - 1) % 6); // spread across last 6 months (June..Nov 2026)
                var created = now.AddMonths(monthOffset).AddDays(-(i % 20));
                if (created > now) created = now.AddDays(-2);

                OpportunityStage stage;
                OpportunityStatus status;
                int prob;
                decimal estRev = Math.Round(4500m + (i * 1375m) % 42000m, 2);
                decimal? actRev = null;
                DateTime? actClose = null;
                string? closeReason = null;

                if (i <= 9) { stage = OpportunityStage.Qualify; status = OpportunityStatus.Open; prob = 25; }
                else if (i <= 21) { stage = OpportunityStage.Develop; status = OpportunityStatus.Open; prob = 50; }
                else if (i <= 30) { stage = OpportunityStage.Propose; status = OpportunityStatus.Open; prob = 75; }
                else if (i <= 37) { stage = OpportunityStage.Close; status = OpportunityStatus.Open; prob = 90; }
                else if (i <= 45)
                {
                    stage = OpportunityStage.Close;
                    status = OpportunityStatus.Won;
                    prob = 100;
                    actRev = estRev;
                    actClose = created.AddDays(12);
                    if (actClose > now) actClose = now.AddDays(-1);
                    closeReason = "Signed master services & annual subscription agreement";
                }
                else
                {
                    stage = (i % 2 == 0) ? OpportunityStage.Propose : OpportunityStage.Develop;
                    status = OpportunityStatus.Lost;
                    prob = 0;
                    actRev = 0m;
                    actClose = created.AddDays(14);
                    if (actClose > now) actClose = now.AddDays(-1);
                    closeReason = i % 2 == 0 ? "Deferred to next budget cycle" : "Selected incumbent vendor renewal";
                }

                var opp = new Opportunity
                {
                    OpportunityId = oppId,
                    Name = $"{acc.AccountName.Split('#')[0].Trim()} Q{((created.Month - 1) / 3) + 1} Expansion #{i:D2}",
                    AccountId = acc.AccountId,
                    PrimaryContactId = contact?.ContactId,
                    EstimatedRevenue = estRev,
                    ActualRevenue = actRev,
                    Probability = prob,
                    ExpectedCloseDate = created.AddDays(30),
                    ActualCloseDate = actClose,
                    SalesStage = stage,
                    Status = status,
                    CloseReason = closeReason,
                    Description = $"Enterprise software and services expansion opportunity for {acc.AccountName}.",
                    CreatedAt = created,
                    ModifiedAt = actClose ?? created
                };
                addedOpps.Add(opp);

                addedStageHistories.Add(new OpportunityStageHistory
                {
                    OpportunityStageHistoryId = Guid.NewGuid(),
                    OpportunityId = opp.OpportunityId,
                    FromStage = null,
                    ToStage = OpportunityStage.Qualify,
                    FromStatus = null,
                    ToStatus = OpportunityStatus.Open,
                    Probability = 25,
                    EstimatedRevenue = estRev,
                    Reason = "Opportunity created",
                    ChangedAt = created
                });

                if (stage >= OpportunityStage.Develop)
                {
                    addedStageHistories.Add(new OpportunityStageHistory
                    {
                        OpportunityStageHistoryId = Guid.NewGuid(),
                        OpportunityId = opp.OpportunityId,
                        FromStage = OpportunityStage.Qualify,
                        ToStage = OpportunityStage.Develop,
                        FromStatus = OpportunityStatus.Open,
                        ToStatus = OpportunityStatus.Open,
                        Probability = 50,
                        EstimatedRevenue = estRev,
                        Reason = "Technical discovery validated",
                        ChangedAt = created.AddDays(4)
                    });
                }
                if (stage >= OpportunityStage.Propose)
                {
                    addedStageHistories.Add(new OpportunityStageHistory
                    {
                        OpportunityStageHistoryId = Guid.NewGuid(),
                        OpportunityId = opp.OpportunityId,
                        FromStage = OpportunityStage.Develop,
                        ToStage = OpportunityStage.Propose,
                        FromStatus = OpportunityStatus.Open,
                        ToStatus = OpportunityStatus.Open,
                        Probability = 75,
                        EstimatedRevenue = estRev,
                        Reason = "Commercial quote presented",
                        ChangedAt = created.AddDays(8)
                    });
                }
                if (status != OpportunityStatus.Open)
                {
                    addedStageHistories.Add(new OpportunityStageHistory
                    {
                        OpportunityStageHistoryId = Guid.NewGuid(),
                        OpportunityId = opp.OpportunityId,
                        FromStage = stage,
                        ToStage = stage,
                        FromStatus = OpportunityStatus.Open,
                        ToStatus = status,
                        Probability = prob,
                        EstimatedRevenue = actRev ?? estRev,
                        Reason = closeReason,
                        ChangedAt = actClose ?? created.AddDays(12)
                    });
                }
            }
            if (addedOpps.Count > 0)
            {
                _dbContext.Opportunities.AddRange(addedOpps);
                _dbContext.OpportunityStageHistories.AddRange(addedStageHistories);
                await _dbContext.SaveChangesAsync(ct);
            }

            var allOpportunities = await _dbContext.Opportunities.AsNoTracking().ToListAsync(ct);

            // 6. LEADS (target 50) -> Qualified leads linked cleanly to existing/demo Account + Contact + Opportunity
            var leadsToAdd = Math.Max(0, 50 - existingLeadCount);
            var addedLeads = new List<Lead>();
            var leadSources = Enum.GetValues<LeadSource>();
            var leadRatings = Enum.GetValues<LeadRating>();

            for (var i = 1; i <= 50 && addedLeads.Count < leadsToAdd; i++)
            {
                var leadId = DemoGuid(1, i);
                if (existingLeadIds.Contains(leadId)) continue;

                var first = FirstNames[(i + 4) % FirstNames.Length];
                var last = LastNames[(i * 2 + 1) % LastNames.Length];
                var created = now.AddDays(-140 + i * 2);

                LeadStatus status;
                if (i <= 14) status = LeadStatus.New;
                else if (i <= 26) status = LeadStatus.Contacted;
                else if (i <= 43) status = LeadStatus.Qualified;
                else status = LeadStatus.Disqualified;

                Guid? qualAccId = null;
                Guid? qualContactId = null;
                Guid? qualOppId = null;
                DateTime? qualAt = null;
                string? disqReason = null;
                string companyName = $"{CompanyPrefixes[(i + 3) % CompanyPrefixes.Length]} {Industries[i % Industries.Length]}";

                if (status == LeadStatus.Qualified && allOpportunities.Count > 0)
                {
                    var linkedOpp = allOpportunities[(i - 1) % allOpportunities.Count];
                    qualOppId = linkedOpp.OpportunityId;
                    qualAccId = linkedOpp.AccountId;
                    qualContactId = linkedOpp.PrimaryContactId;
                    qualAt = created.AddDays(5);
                    var linkedAcc = activeAccountList.FirstOrDefault(a => a.AccountId == linkedOpp.AccountId);
                    if (linkedAcc is not null) companyName = linkedAcc.AccountName;
                }
                else if (status == LeadStatus.Disqualified)
                {
                    disqReason = i % 2 == 0 ? "No allocated IT budget in FY2026" : "Duplicate inquiry / outside service region";
                }

                addedLeads.Add(new Lead
                {
                    LeadId = leadId,
                    FirstName = first,
                    LastName = last,
                    CompanyName = companyName,
                    Email = $"lead.{first.ToLowerInvariant()}.{last.ToLowerInvariant().Replace("-", "")}.{i:D2}@example.com",
                    Phone = $"+1-555-01{i:D2}",
                    Website = $"https://lead-{i:D2}.example.com",
                    Industry = Industries[i % Industries.Length],
                    LeadSource = leadSources[(i - 1) % leadSources.Length],
                    EstimatedBudget = Math.Round(3500m + (i * 950m) % 28000m, 2),
                    Rating = leadRatings[(i - 1) % leadRatings.Length],
                    Status = status,
                    DisqualificationReason = disqReason,
                    QualifiedAt = qualAt,
                    QualifiedAccountId = qualAccId,
                    QualifiedContactId = qualContactId,
                    QualifiedOpportunityId = qualOppId,
                    CreatedAt = created,
                    ModifiedAt = qualAt ?? created
                });
            }
            if (addedLeads.Count > 0)
            {
                _dbContext.Leads.AddRange(addedLeads);
                await _dbContext.SaveChangesAsync(ct);
            }

            var allLeads = await _dbContext.Leads.AsNoTracking().ToListAsync(ct);

            // 7. ACTIVITIES (target 50)
            var actsToAdd = Math.Max(0, 50 - existingActCount);
            var addedActivities = new List<Activity>();
            var actTypes = Enum.GetValues<ActivityType>();
            var actPriorities = Enum.GetValues<ActivityPriority>();
            var actSubjects = new[]
            {
                "Discovery qualification call",
                "Send updated commercial pricing schedule",
                "Schedule technical architecture walkthrough",
                "Follow up on contract security review",
                "Quarterly executive business check-in",
                "Confirm onboarding kickoff milestones",
                "Verify procurement PO approval status"
            };

            for (var i = 1; i <= 50 && addedActivities.Count < actsToAdd; i++)
            {
                var actId = DemoGuid(5, i);
                if (existingActIds.Contains(actId)) continue;

                ActivityStatus status;
                DateTime? dueDate;
                DateTime? completedAt = null;

                if (i <= 8)
                {
                    // Overdue
                    status = i % 2 == 0 ? ActivityStatus.InProgress : ActivityStatus.Open;
                    dueDate = now.AddDays(-i).AddHours(-3);
                }
                else if (i <= 20)
                {
                    // Upcoming
                    status = i % 3 == 0 ? ActivityStatus.InProgress : ActivityStatus.Open;
                    dueDate = now.AddDays(i - 7).AddHours(2);
                }
                else if (i <= 27)
                {
                    status = ActivityStatus.Open;
                    dueDate = null;
                }
                else if (i <= 43)
                {
                    status = ActivityStatus.Completed;
                    dueDate = now.AddDays(-(i - 20));
                    completedAt = dueDate.Value.AddHours(-4);
                }
                else
                {
                    status = ActivityStatus.Cancelled;
                    dueDate = now.AddDays(-3);
                }

                RegardingEntityType regType;
                Guid regId;
                switch (i % 4)
                {
                    case 0 when allLeads.Count > 0:
                        regType = RegardingEntityType.Lead;
                        regId = allLeads[i % allLeads.Count].LeadId;
                        break;
                    case 1 when activeAccountList.Count > 0:
                        regType = RegardingEntityType.Account;
                        regId = activeAccountList[i % activeAccountList.Count].AccountId;
                        break;
                    case 2 when allContacts.Count > 0:
                        regType = RegardingEntityType.Contact;
                        regId = allContacts[i % allContacts.Count].ContactId;
                        break;
                    default:
                        regType = RegardingEntityType.Opportunity;
                        regId = allOpportunities[i % allOpportunities.Count].OpportunityId;
                        break;
                }

                addedActivities.Add(new Activity
                {
                    ActivityId = actId,
                    Subject = $"{actSubjects[(i - 1) % actSubjects.Length]} #{i:D2}",
                    ActivityType = actTypes[(i - 1) % actTypes.Length],
                    Priority = actPriorities[(i - 1) % actPriorities.Length],
                    Status = status,
                    DueDate = dueDate,
                    CompletedAt = completedAt,
                    Description = $"Scheduled CRM follow-up #{i:D2} for pipeline execution.",
                    RegardingEntityType = regType,
                    RegardingEntityId = regId
                });
            }
            if (addedActivities.Count > 0)
            {
                _dbContext.Activities.AddRange(addedActivities);
                await _dbContext.SaveChangesAsync(ct);
            }

            // 8. QUOTES (target 50) + QUOTE DETAILS (>= 100)
            var activePriceLists = allPriceLists.Where(p => p.IsActive && p.Currency == "USD").ToList();
            if (activePriceLists.Count == 0) activePriceLists = allPriceLists.Where(p => p.IsActive).ToList();
            var priceListItemsLookup = await _dbContext.PriceListItems
                .AsNoTracking()
                .ToListAsync(ct);
            var plPriceDict = priceListItemsLookup
                .ToDictionary(x => (x.PriceListId, x.ProductId), x => x.UnitPrice);

            var quotesToAdd = Math.Max(0, 50 - existingQuoteCount);
            var addedQuotes = new List<Quote>();
            var addedQuoteDetails = new List<QuoteDetail>();

            for (var i = 1; i <= 50 && addedQuotes.Count < quotesToAdd; i++)
            {
                var qId = DemoGuid(8, i);
                if (existingQuoteIds.Contains(qId)) continue;

                var qNumber = $"QUO-DEMO-{i:D4}";
                if (existingQuoteNumbers.Contains(qNumber.ToLowerInvariant())) continue;

                var opp = allOpportunities[(i - 1) % allOpportunities.Count];
                var pl = activePriceLists.Count > 0 ? activePriceLists[(i - 1) % activePriceLists.Count] : null;
                var quoteDate = now.AddMonths(-((i - 1) % 5)).AddDays(-(i % 15));
                if (quoteDate > now) quoteDate = now.AddDays(-2);

                QuoteStatus qStatus;
                DateTime? expiryDate = quoteDate.AddDays(30);
                string? rejReason = null;
                if (i <= 37) qStatus = QuoteStatus.Accepted;
                else if (i <= 41) qStatus = QuoteStatus.Active;
                else if (i <= 44) qStatus = QuoteStatus.Draft;
                else if (i == 45) { qStatus = QuoteStatus.Rejected; rejReason = "Customer requested revised seat tier"; }
                else if (i == 46) { qStatus = QuoteStatus.Expired; expiryDate = now.AddDays(-12); }
                else { qStatus = QuoteStatus.Cancelled; rejReason = "Superseded by revised proposal"; }

                var lineCount = 3; // guarantees >= 140 QuoteDetails across demo quotes!
                var quoteLines = new List<QuoteDetail>();
                for (var l = 0; l < lineCount; l++)
                {
                    var prod = activeProducts[(i * 3 + l) % activeProducts.Count];
                    decimal qty = (l == 0) ? ((i % 5) + 2) : (l == 1 ? 1m : ((i % 3) + 1));
                    decimal unitPrice = (pl is not null && plPriceDict.TryGetValue((pl.PriceListId, prod.ProductId), out var plPrice))
                        ? plPrice
                        : prod.DefaultPrice;

                    var lineSub = Math.Round(qty * unitPrice, 2, MidpointRounding.AwayFromZero);
                    var lineDisc = (l == 0 && lineSub >= 200m) ? 50.00m : 0m;
                    var lineTax = Math.Round((lineSub - lineDisc) * 0.10m, 2, MidpointRounding.AwayFromZero);
                    var lineTotal = Math.Round(lineSub - lineDisc + lineTax, 2, MidpointRounding.AwayFromZero);

                    quoteLines.Add(new QuoteDetail
                    {
                        QuoteDetailId = Guid.NewGuid(),
                        QuoteId = qId,
                        ProductId = prod.ProductId,
                        ProductNameSnapshot = prod.ProductName,
                        ProductCodeSnapshot = prod.ProductCode,
                        UnitSnapshot = prod.Unit,
                        Quantity = qty,
                        UnitPrice = unitPrice,
                        Discount = lineDisc,
                        Tax = lineTax,
                        LineTotal = lineTotal
                    });
                }

                var subtotal = Math.Round(quoteLines.Sum(x => Math.Round(x.Quantity * x.UnitPrice, 2)), 2);
                var lineDiscounts = Math.Round(quoteLines.Sum(x => x.Discount), 2);
                var lineTaxes = Math.Round(quoteLines.Sum(x => x.Tax), 2);
                var lineTotalsSum = Math.Round(quoteLines.Sum(x => x.LineTotal), 2);
                var headerDiscount = (subtotal - lineDiscounts >= 100m && i % 2 == 0) ? 100.00m : 0m;
                var totalDiscount = Math.Round(lineDiscounts + headerDiscount, 2);
                var totalAmount = Math.Round(lineTotalsSum - headerDiscount, 2);

                addedQuotes.Add(new Quote
                {
                    QuoteId = qId,
                    QuoteNumber = qNumber,
                    OpportunityId = opp.OpportunityId,
                    AccountId = opp.AccountId,
                    ContactId = opp.PrimaryContactId,
                    PriceListId = pl?.PriceListId,
                    QuoteDate = quoteDate,
                    ExpiryDate = expiryDate,
                    Status = qStatus,
                    Subtotal = subtotal,
                    QuoteLevelDiscount = headerDiscount,
                    Discount = totalDiscount,
                    Tax = lineTaxes,
                    TotalAmount = totalAmount,
                    Notes = $"Commercial quote for {opp.Name}",
                    RejectionReason = rejReason,
                    CreatedAt = quoteDate,
                    ModifiedAt = quoteDate
                });
                addedQuoteDetails.AddRange(quoteLines);
            }
            if (addedQuotes.Count > 0)
            {
                _dbContext.Quotes.AddRange(addedQuotes);
                _dbContext.QuoteDetails.AddRange(addedQuoteDetails);
                await _dbContext.SaveChangesAsync(ct);
            }

            // 9. SALES ORDERS (target 50) from Accepted Quotes + SALES ORDER DETAILS (>= 100)
            var acceptedQuotes = await _dbContext.Quotes
                .AsNoTracking()
                .Include(q => q.PriceList)
                .Include(q => q.QuoteDetails)
                .Where(q => q.Status == QuoteStatus.Accepted && q.QuoteDetails.Any())
                .OrderBy(q => q.QuoteDate)
                .ToListAsync(ct);

            var ordersToAdd = Math.Max(0, 50 - existingOrderCount);
            var addedOrders = new List<SalesOrder>();
            var addedOrderDetails = new List<SalesOrderDetail>();

            for (var i = 1; i <= 50 && addedOrders.Count < ordersToAdd && acceptedQuotes.Count > 0; i++)
            {
                var ordId = DemoGuid(9, i);
                if (existingOrderIds.Contains(ordId)) continue;

                var ordNumber = $"ORD-DEMO-{i:D4}";
                if (existingOrderNumbers.Contains(ordNumber.ToLowerInvariant())) continue;

                var srcQuote = acceptedQuotes[(i - 1) % acceptedQuotes.Count];
                var orderDate = srcQuote.QuoteDate.AddDays(3);
                if (orderDate > now) orderDate = now.AddDays(-1);

                SalesOrderStatus ordStatus;
                if (i <= 26) ordStatus = SalesOrderStatus.Fulfilled;
                else if (i <= 45) ordStatus = SalesOrderStatus.Confirmed;
                else if (i <= 47) ordStatus = SalesOrderStatus.Draft;
                else ordStatus = SalesOrderStatus.Cancelled;

                var ord = new SalesOrder
                {
                    SalesOrderId = ordId,
                    OrderNumber = ordNumber,
                    QuoteId = srcQuote.QuoteId,
                    AccountId = srcQuote.AccountId,
                    ContactId = srcQuote.ContactId,
                    Currency = srcQuote.PriceList?.Currency ?? "USD",
                    OrderDate = orderDate,
                    Status = ordStatus,
                    Subtotal = srcQuote.Subtotal,
                    Discount = srcQuote.Discount,
                    Tax = srcQuote.Tax,
                    TotalAmount = srcQuote.TotalAmount,
                    Notes = $"Order generated from {srcQuote.QuoteNumber}",
                    CreatedAt = orderDate,
                    ModifiedAt = orderDate
                };
                addedOrders.Add(ord);

                foreach (var ql in srcQuote.QuoteDetails)
                {
                    addedOrderDetails.Add(new SalesOrderDetail
                    {
                        SalesOrderDetailId = Guid.NewGuid(),
                        SalesOrderId = ord.SalesOrderId,
                        ProductId = ql.ProductId,
                        ProductNameSnapshot = ql.ProductNameSnapshot,
                        ProductCodeSnapshot = ql.ProductCodeSnapshot,
                        UnitSnapshot = ql.UnitSnapshot,
                        Quantity = ql.Quantity,
                        UnitPrice = ql.UnitPrice,
                        Discount = ql.Discount,
                        Tax = ql.Tax,
                        LineTotal = ql.LineTotal
                    });
                }
            }
            if (addedOrders.Count > 0)
            {
                _dbContext.SalesOrders.AddRange(addedOrders);
                _dbContext.SalesOrderDetails.AddRange(addedOrderDetails);
                await _dbContext.SaveChangesAsync(ct);
            }

            // 10. INVOICES (target 50) from Confirmed/Fulfilled Orders + INVOICE DETAILS (>= 100) + INVOICE PAYMENTS
            var validOrders = await _dbContext.SalesOrders
                .AsNoTracking()
                .Include(o => o.SalesOrderDetails)
                .Include(o => o.Invoices)
                .Where(o => (o.Status == SalesOrderStatus.Confirmed || o.Status == SalesOrderStatus.Fulfilled) &&
                            o.SalesOrderDetails.Any())
                .OrderBy(o => o.OrderDate)
                .ToListAsync(ct);

            var unbilledValidOrders = validOrders
                .Where(o => !o.Invoices.Any(i => i.Status != InvoiceStatus.Cancelled))
                .ToList();

            var invoicesToAdd = Math.Max(0, 50 - existingInvCount);
            var addedInvoices = new List<Invoice>();
            var addedInvoiceDetails = new List<InvoiceDetail>();
            var addedPayments = new List<InvoicePayment>();
            var paymentMethods = new[] { "Bank Transfer", "ACH", "Wire Transfer", "Check" };

            for (var i = 1; i <= 50 && addedInvoices.Count < invoicesToAdd && validOrders.Count > 0; i++)
            {
                var invId = DemoGuid(10, i);
                if (existingInvIds.Contains(invId)) continue;

                var invNumber = $"INV-DEMO-{i:D4}";
                if (existingInvNumbers.Contains(invNumber.ToLowerInvariant())) continue;

                SalesOrder srcOrder;
                InvoiceStatus invStatus;
                if (i <= unbilledValidOrders.Count && i <= 45)
                {
                    srcOrder = unbilledValidOrders[i - 1];
                    if (i <= 18) invStatus = InvoiceStatus.Paid;
                    else if (i <= 28) invStatus = InvoiceStatus.PartiallyPaid;
                    else if (i <= 36) invStatus = InvoiceStatus.Issued;
                    else if (i <= 41) invStatus = InvoiceStatus.Overdue;
                    else invStatus = InvoiceStatus.Draft;
                }
                else
                {
                    // Cancelled historical invoice cleanly tied to a valid Confirmed/Fulfilled order
                    srcOrder = validOrders[(i - 1) % validOrders.Count];
                    invStatus = InvoiceStatus.Cancelled;
                }

                var invDate = srcOrder.OrderDate.AddDays(2);
                if (invDate > now) invDate = now.AddDays(-1);
                var dueDate = invStatus == InvoiceStatus.Overdue
                    ? now.AddDays(-(5 + (i % 20)))
                    : invDate.AddDays(30);

                decimal amountPaid = 0m;
                if (invStatus == InvoiceStatus.Paid)
                {
                    amountPaid = srcOrder.TotalAmount;
                }
                else if (invStatus == InvoiceStatus.PartiallyPaid)
                {
                    amountPaid = Math.Round(srcOrder.TotalAmount * 0.45m, 2, MidpointRounding.AwayFromZero);
                    if (amountPaid <= 0m && srcOrder.TotalAmount > 1m) amountPaid = 1m;
                }

                var balanceDue = Math.Round(srcOrder.TotalAmount - amountPaid, 2, MidpointRounding.AwayFromZero);

                var inv = new Invoice
                {
                    InvoiceId = invId,
                    InvoiceNumber = invNumber,
                    SalesOrderId = srcOrder.SalesOrderId,
                    AccountId = srcOrder.AccountId,
                    ContactId = srcOrder.ContactId,
                    Currency = srcOrder.Currency,
                    InvoiceDate = invDate,
                    DueDate = dueDate,
                    Status = invStatus,
                    Subtotal = srcOrder.Subtotal,
                    Discount = srcOrder.Discount,
                    Tax = srcOrder.Tax,
                    TotalAmount = srcOrder.TotalAmount,
                    AmountPaid = amountPaid,
                    BalanceDue = balanceDue,
                    Notes = $"Invoice for {srcOrder.OrderNumber}",
                    CreatedAt = invDate,
                    ModifiedAt = invDate
                };
                addedInvoices.Add(inv);

                foreach (var ol in srcOrder.SalesOrderDetails)
                {
                    addedInvoiceDetails.Add(new InvoiceDetail
                    {
                        InvoiceDetailId = Guid.NewGuid(),
                        InvoiceId = inv.InvoiceId,
                        ProductId = ol.ProductId,
                        ProductNameSnapshot = ol.ProductNameSnapshot,
                        ProductCodeSnapshot = ol.ProductCodeSnapshot,
                        UnitSnapshot = ol.UnitSnapshot,
                        Quantity = ol.Quantity,
                        UnitPrice = ol.UnitPrice,
                        Discount = ol.Discount,
                        Tax = ol.Tax,
                        LineTotal = ol.LineTotal
                    });
                }

                if (amountPaid > 0m)
                {
                    var payDate = invDate.AddDays(4);
                    if (payDate > now) payDate = now;
                    addedPayments.Add(new InvoicePayment
                    {
                        InvoicePaymentId = Guid.NewGuid(),
                        InvoiceId = inv.InvoiceId,
                        Amount = amountPaid,
                        PaymentDate = payDate,
                        PaymentMethod = paymentMethods[(i - 1) % paymentMethods.Length],
                        ReferenceNumber = $"DEMO-PAY-{i:D4}",
                        Notes = invStatus == InvoiceStatus.Paid ? "Full settlement" : "Partial milestone payment"
                    });
                }
            }
            if (addedInvoices.Count > 0)
            {
                _dbContext.Invoices.AddRange(addedInvoices);
                _dbContext.InvoiceDetails.AddRange(addedInvoiceDetails);
                _dbContext.InvoicePayments.AddRange(addedPayments);
                await _dbContext.SaveChangesAsync(ct);
            }

            var report = new DemoSeedReport(
                LeadsInserted: addedLeads.Count,
                AccountsInserted: addedAccounts.Count,
                ContactsInserted: addedContacts.Count,
                OpportunitiesInserted: addedOpps.Count,
                ActivitiesInserted: addedActivities.Count,
                ProductsInserted: addedProducts.Count,
                PriceListsInserted: addedPriceLists.Count,
                PriceListItemsInserted: addedPriceListItems.Count,
                QuotesInserted: addedQuotes.Count,
                QuoteDetailsInserted: addedQuoteDetails.Count,
                SalesOrdersInserted: addedOrders.Count,
                SalesOrderDetailsInserted: addedOrderDetails.Count,
                InvoicesInserted: addedInvoices.Count,
                InvoiceDetailsInserted: addedInvoiceDetails.Count,
                PaymentsInserted: addedPayments.Count,
                TotalLeads: await _dbContext.Leads.CountAsync(ct),
                TotalAccounts: await _dbContext.Accounts.CountAsync(ct),
                TotalContacts: await _dbContext.Contacts.CountAsync(ct),
                TotalOpportunities: await _dbContext.Opportunities.CountAsync(ct),
                TotalActivities: await _dbContext.Activities.CountAsync(ct),
                TotalProducts: await _dbContext.Products.CountAsync(ct),
                TotalPriceLists: await _dbContext.PriceLists.CountAsync(ct),
                TotalPriceListItems: await _dbContext.PriceListItems.CountAsync(ct),
                TotalQuotes: await _dbContext.Quotes.CountAsync(ct),
                TotalQuoteDetails: await _dbContext.QuoteDetails.CountAsync(ct),
                TotalSalesOrders: await _dbContext.SalesOrders.CountAsync(ct),
                TotalSalesOrderDetails: await _dbContext.SalesOrderDetails.CountAsync(ct),
                TotalInvoices: await _dbContext.Invoices.CountAsync(ct),
                TotalInvoiceDetails: await _dbContext.InvoiceDetails.CountAsync(ct));

            _logger.LogInformation(
                "DemoDataSeeder completed cleanly. Totals => Leads:{Leads}, Accounts:{Accounts}, Contacts:{Contacts}, Opps:{Opps}, Activities:{Acts}, Products:{Prods}, PriceLists:{PLs}, PriceListItems:{PLIs}, Quotes:{Quotes}, QuoteDetails:{QDs}, Orders:{Orders}, OrderDetails:{ODs}, Invoices:{Invoices}, InvoiceDetails:{IDs}",
                report.TotalLeads, report.TotalAccounts, report.TotalContacts, report.TotalOpportunities,
                report.TotalActivities, report.TotalProducts, report.TotalPriceLists, report.TotalPriceListItems,
                report.TotalQuotes, report.TotalQuoteDetails, report.TotalSalesOrders, report.TotalSalesOrderDetails,
                report.TotalInvoices, report.TotalInvoiceDetails);

            return report;
        }, cancellationToken);
    }

    private static Guid DemoGuid(int entityCode, int index)
    {
        var hex = $"d{entityCode:D3}0000-0000-4000-8000-{index.ToString("D12", CultureInfo.InvariantCulture)}";
        return Guid.Parse(hex);
    }
}
