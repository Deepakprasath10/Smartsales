using Microsoft.Extensions.Logging;
using SmartSales.Core.Interfaces;

namespace SmartSales.Infrastructure.Data;

public class DatabaseHealthChecker : IDatabaseHealthChecker
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly ILogger<DatabaseHealthChecker> _logger;

    public DatabaseHealthChecker(SmartSalesDbContext dbContext, ILogger<DatabaseHealthChecker> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<bool> CanConnectAsync(CancellationToken cancellationToken = default)
    {
        try
        {
            return await _dbContext.Database.CanConnectAsync(cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "PostgreSQL health check connection failed.");
            return false;
        }
    }
}
