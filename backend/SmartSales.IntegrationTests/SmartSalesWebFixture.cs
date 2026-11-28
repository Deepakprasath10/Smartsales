using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using SmartSales.API.Controllers;
using SmartSales.API.Middleware;
using SmartSales.API.Services;
using SmartSales.Core;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure;
using SmartSales.Infrastructure.Data;
using SmartSales.Infrastructure.Identity;
using Xunit;

namespace SmartSales.IntegrationTests;

public sealed class SmartSalesWebFixture : IAsyncLifetime
{
    public const string TestAdminEmail = "integration.admin@smartsales.test";
    public const string TestAdminPassword = "TestPassword#2026!";

    private WebApplication? _app;
    private string? _testConnectionString;

    public HttpClient Client { get; private set; } = default!;

    public static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public async Task InitializeAsync()
    {
        var baseConnectionString = ResolveBaseConnectionString();
        var csBuilder = new NpgsqlConnectionStringBuilder(baseConnectionString)
        {
            Database = $"smartsales_it_{Guid.NewGuid():N}"[..32]
        };
        _testConnectionString = csBuilder.ConnectionString;

        var jwtKey = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

        var builder = WebApplication.CreateBuilder(new WebApplicationOptions
        {
            EnvironmentName = "Development"
        });

        builder.Logging.ClearProviders();
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = _testConnectionString,
            ["Jwt:Key"] = jwtKey,
            ["Jwt:Issuer"] = "SmartSales.API",
            ["Jwt:Audience"] = "SmartSales.Client",
            ["Jwt:ExpiryMinutes"] = "120"
        });

        builder.WebHost.UseUrls("http://127.0.0.1:0");

        builder.Services.AddHttpContextAccessor();
        builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
        builder.Services.AddCoreServices();
        builder.Services.AddInfrastructureServices(builder.Configuration);

        builder.Services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
            })
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ValidIssuer = "SmartSales.API",
                    ValidAudience = "SmartSales.Client",
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
                    ClockSkew = TimeSpan.FromSeconds(30)
                };

                options.Events = new JwtBearerEvents
                {
                    OnChallenge = async context =>
                    {
                        context.HandleResponse();
                        context.Response.StatusCode = 401;
                        context.Response.ContentType = "application/problem+json";

                        var problem = new ProblemDetails
                        {
                            Status = 401,
                            Title = "Unauthorized",
                            Detail = "Authentication is required or your session token has expired.",
                            Instance = context.Request.Path
                        };
                        problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;

                        await context.Response.WriteAsync(JsonSerializer.Serialize(problem));
                    }
                };
            });

        builder.Services.AddAuthorization();
        builder.Services.AddControllers()
            .AddApplicationPart(typeof(LeadsController).Assembly)
            .AddJsonOptions(options =>
            {
                options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
            });

        builder.Services.Configure<ApiBehaviorOptions>(options =>
        {
            options.InvalidModelStateResponseFactory = context =>
            {
                var problem = new ValidationProblemDetails(context.ModelState)
                {
                    Status = 400,
                    Title = "Validation Failed",
                    Instance = context.HttpContext.Request.Path
                };
                problem.Extensions["traceId"] = context.HttpContext.TraceIdentifier;
                return new BadRequestObjectResult(problem);
            };
        });

        _app = builder.Build();
        _app.UseMiddleware<GlobalExceptionMiddleware>();
        _app.UseAuthentication();
        _app.UseAuthorization();
        _app.MapControllers();

        using (var scope = _app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<SmartSalesDbContext>();
            await db.Database.MigrateAsync();

            var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<Guid>>>();
            if (!await roleManager.RoleExistsAsync("Admin"))
            {
                await roleManager.CreateAsync(new IdentityRole<Guid>("Admin"));
            }

            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var admin = new ApplicationUser
            {
                UserName = TestAdminEmail,
                Email = TestAdminEmail,
                FullName = "Integration Test Admin",
                EmailConfirmed = true
            };
            var createResult = await userManager.CreateAsync(admin, TestAdminPassword);
            if (!createResult.Succeeded)
            {
                throw new InvalidOperationException(string.Join("; ", createResult.Errors.Select(e => e.Description)));
            }
            await userManager.AddToRoleAsync(admin, "Admin");
        }

        await _app.StartAsync();

        var address = _app.Services.GetRequiredService<IServer>()
            .Features.Get<IServerAddressesFeature>()!
            .Addresses.First();

        Client = new HttpClient { BaseAddress = new Uri(address) };
    }

    public async Task<HttpClient> CreateAuthenticatedClientAsync()
    {
        var loginResp = await Client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequestDto(TestAdminEmail, TestAdminPassword),
            JsonOptions);
        loginResp.EnsureSuccessStatusCode();

        var auth = await loginResp.Content.ReadFromJsonAsync<AuthResponseDto>(JsonOptions);
        Assert.NotNull(auth);

        var authed = new HttpClient { BaseAddress = Client.BaseAddress };
        authed.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth!.AccessToken);
        return authed;
    }

    public async Task DisposeAsync()
    {
        Client.Dispose();

        if (_app is not null)
        {
            try
            {
                using var scope = _app.Services.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<SmartSalesDbContext>();
                await db.Database.EnsureDeletedAsync();
            }
            catch
            {
                // Ignore cleanup failure
            }

            await _app.StopAsync();
            await _app.DisposeAsync();
        }
    }

    private static string ResolveBaseConnectionString()
    {
        var envConn = Environment.GetEnvironmentVariable("SMARTSALES_TEST_CONNECTION");
        if (!string.IsNullOrWhiteSpace(envConn))
            return envConn;

        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            var devSettings = Path.Combine(dir.FullName, "SmartSales.API", "appsettings.Development.json");
            if (File.Exists(devSettings))
            {
                var doc = JsonDocument.Parse(File.ReadAllText(devSettings));
                if (doc.RootElement.TryGetProperty("ConnectionStrings", out var csElem) &&
                    csElem.TryGetProperty("DefaultConnection", out var connElem))
                {
                    var val = connElem.GetString();
                    if (!string.IsNullOrWhiteSpace(val))
                        return val!;
                }
            }
            dir = dir.Parent;
        }

        return "Host=localhost;Port=5432;Database=smartsales;Username=postgres;Password=postgres";
    }
}
