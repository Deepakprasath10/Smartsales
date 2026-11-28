using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.Configuration;

namespace SmartSales.Infrastructure.Data;

public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<SmartSalesDbContext>
{
    public SmartSalesDbContext CreateDbContext(string[] args)
    {
        var envName = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") ?? "Development";

        var apiDir = Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "..", "SmartSales.API"));
        if (!Directory.Exists(apiDir))
        {
            apiDir = Path.GetFullPath(Path.Combine(Directory.GetCurrentDirectory(), "SmartSales.API"));
        }

        var conn = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection")
                   ?? Environment.GetEnvironmentVariable("DATABASE_URL");

        if (string.IsNullOrWhiteSpace(conn) && Directory.Exists(apiDir))
        {
            conn = ReadConnectionStringFromJson(Path.Combine(apiDir, $"appsettings.{envName}.json"))
                   ?? ReadConnectionStringFromJson(Path.Combine(apiDir, "appsettings.json"));
        }

        if (!string.IsNullOrWhiteSpace(conn))
        {
            var config = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = conn
                })
                .Build();
            conn = DatabaseConnectionHelper.ResolveConnectionString(config);
        }
        else
        {
            conn = "Host=localhost;Port=5432;Database=smartsales;Username=postgres;Password=postgres";
        }

        var optionsBuilder = new DbContextOptionsBuilder<SmartSalesDbContext>();
        optionsBuilder.UseNpgsql(conn, npgsql =>
            npgsql.MigrationsAssembly(typeof(SmartSalesDbContext).Assembly.FullName));

        return new SmartSalesDbContext(optionsBuilder.Options);
    }

    private static string? ReadConnectionStringFromJson(string path)
    {
        if (!File.Exists(path)) return null;
        try
        {
            using var doc = JsonDocument.Parse(File.ReadAllText(path));
            if (doc.RootElement.TryGetProperty("ConnectionStrings", out var cs) &&
                cs.TryGetProperty("DefaultConnection", out var def))
            {
                var val = def.GetString();
                return string.IsNullOrWhiteSpace(val) ? null : val;
            }
        }
        catch
        {
            // Ignore malformed optional config file at design time
        }

        return null;
    }
}
