using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using SmartSales.Infrastructure.Data;
using SmartSales.Infrastructure.Services;

namespace SmartSales.UnitTests;

public sealed class SqliteTestScope : IDisposable
{
    public SqliteConnection Connection { get; }
    public SmartSalesDbContext DbContext { get; }
    public EfUnitOfWork UnitOfWork { get; }

    public SqliteTestScope()
    {
        Connection = new SqliteConnection("DataSource=:memory:");
        Connection.Open();

        var options = new DbContextOptionsBuilder<SmartSalesDbContext>()
            .UseSqlite(Connection)
            .Options;

        DbContext = new SmartSalesDbContext(options);
        DbContext.Database.EnsureCreated();
        UnitOfWork = new EfUnitOfWork(DbContext);
    }

    public LeadService CreateLeadService() =>
        new(DbContext, UnitOfWork, NullLogger<LeadService>.Instance);

    public AccountService CreateAccountService() =>
        new(DbContext, NullLogger<AccountService>.Instance);

    public ContactService CreateContactService() =>
        new(DbContext, NullLogger<ContactService>.Instance);

    public OpportunityService CreateOpportunityService() =>
        new(DbContext, NullLogger<OpportunityService>.Instance);

    public ActivityService CreateActivityService() =>
        new(DbContext, NullLogger<ActivityService>.Instance);

    public ProductService CreateProductService() =>
        new(DbContext, NullLogger<ProductService>.Instance);

    public PriceListService CreatePriceListService() =>
        new(DbContext, NullLogger<PriceListService>.Instance);

    public QuoteService CreateQuoteService() =>
        new(DbContext, UnitOfWork, NullLogger<QuoteService>.Instance);

    public SalesOrderService CreateOrderService() =>
        new(DbContext, UnitOfWork, NullLogger<SalesOrderService>.Instance);

    public InvoiceService CreateInvoiceService() =>
        new(DbContext, UnitOfWork, NullLogger<InvoiceService>.Instance);

    public ReportService CreateReportService() =>
        new(DbContext);

    public void Dispose()
    {
        DbContext.Dispose();
        Connection.Dispose();
    }
}
