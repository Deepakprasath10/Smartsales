using Microsoft.Extensions.Logging;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.Core.Services;

public class HealthService : IHealthService
{
    private readonly IDatabaseHealthChecker _databaseHealthChecker;
    private readonly ILogger<HealthService> _logger;

    public HealthService(IDatabaseHealthChecker databaseHealthChecker, ILogger<HealthService> logger)
    {
        _databaseHealthChecker = databaseHealthChecker;
        _logger = logger;
    }

    public async Task<HealthCheckResponseDto> CheckHealthAsync(string environmentName, CancellationToken cancellationToken = default)
    {
        var canConnect = await _databaseHealthChecker.CanConnectAsync(cancellationToken);
        var status = canConnect ? "Healthy" : "Degraded";
        var dbStatus = canConnect ? "Connected" : "Unreachable";

        _logger.LogInformation("Health check evaluated with Status={Status}, Database={DatabaseStatus}", status, dbStatus);

        return new HealthCheckResponseDto(
            Status: status,
            DatabaseStatus: dbStatus,
            Environment: environmentName,
            Version: "1.0.0",
            TimestampUtc: DateTime.UtcNow
        );
    }
}
