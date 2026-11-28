using SmartSales.Core.DTOs;

namespace SmartSales.Core.Interfaces;

public interface IHealthService
{
    Task<HealthCheckResponseDto> CheckHealthAsync(string environmentName, CancellationToken cancellationToken = default);
}
