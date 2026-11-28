using Microsoft.Extensions.DependencyInjection;
using SmartSales.Core.Interfaces;
using SmartSales.Core.Services;

namespace SmartSales.Core;

public static class DependencyInjection
{
    public static IServiceCollection AddCoreServices(this IServiceCollection services)
    {
        services.AddScoped<IHealthService, HealthService>();
        return services;
    }
}
