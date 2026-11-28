using System.Net;
using System.Net.Http.Json;
using SmartSales.Core.DTOs;
using SmartSales.Core.Enums;
using Xunit;

namespace SmartSales.IntegrationTests;

public class ApiSecurityAndEndpointsTests : IClassFixture<SmartSalesWebFixture>
{
    private readonly SmartSalesWebFixture _fixture;

    public ApiSecurityAndEndpointsTests(SmartSalesWebFixture fixture)
    {
        _fixture = fixture;
    }

    [Fact]
    public async Task HealthEndpoint_AllowsAnonymous_AndReportsConnectedPostgres()
    {
        var resp = await _fixture.Client.GetAsync("/api/health");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        var health = await resp.Content.ReadFromJsonAsync<HealthCheckResponseDto>(SmartSalesWebFixture.JsonOptions);
        Assert.NotNull(health);
        Assert.Equal("Healthy", health!.Status);
        Assert.Equal("Connected", health.DatabaseStatus);
    }

    [Theory]
    [InlineData("/api/auth/me")]
    [InlineData("/api/leads")]
    [InlineData("/api/accounts")]
    [InlineData("/api/contacts")]
    [InlineData("/api/opportunities")]
    [InlineData("/api/activities")]
    [InlineData("/api/products")]
    [InlineData("/api/price-lists")]
    [InlineData("/api/quotes")]
    [InlineData("/api/orders")]
    [InlineData("/api/invoices")]
    [InlineData("/api/reports/dashboard")]
    public async Task ProtectedEndpoints_RejectUnauthenticatedRequestsWith401(string route)
    {
        var resp = await _fixture.Client.GetAsync(route);
        Assert.Equal(HttpStatusCode.Unauthorized, resp.StatusCode);
    }

    [Fact]
    public async Task Auth_InvalidPasswordReturns401_AndValidLoginReturnsProfile()
    {
        var badResp = await _fixture.Client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequestDto(SmartSalesWebFixture.TestAdminEmail, "WrongPassword!123"),
            SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Unauthorized, badResp.StatusCode);

        using var authed = await _fixture.CreateAuthenticatedClientAsync();
        var meResp = await authed.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.OK, meResp.StatusCode);

        var profile = await meResp.Content.ReadFromJsonAsync<UserProfileDto>(SmartSalesWebFixture.JsonOptions);
        Assert.Equal(SmartSalesWebFixture.TestAdminEmail, profile!.Email);
        Assert.Contains("Admin", profile.Roles);
    }

    [Fact]
    public async Task Validation_NotFound_And_DatabaseConstraints_ReturnExpectedStatusCodes()
    {
        using var authed = await _fixture.CreateAuthenticatedClientAsync();

        // 400 BadRequest on invalid lead payload
        var badLeadResp = await authed.PostAsJsonAsync("/api/leads", new SaveLeadRequestDto(
            FirstName: "",
            LastName: "Doe",
            CompanyName: "Test",
            Email: "invalid-email",
            Phone: "invalid",
            Website: "not-url",
            Industry: "Tech",
            LeadSource: LeadSource.Website,
            EstimatedBudget: -5m,
            Rating: LeadRating.Cold), SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.BadRequest, badLeadResp.StatusCode);

        // 404 NotFound on missing resource
        var notFoundResp = await authed.GetAsync($"/api/leads/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, notFoundResp.StatusCode);

        // 409 Conflict on duplicate product code (Postgres unique index / service rule)
        var prodReq = new SaveProductRequestDto
        {
            ProductCode = "IT-DUPL-SKU",
            ProductName = "Integration SKU",
            Unit = "Unit",
            DefaultPrice = 199m,
            IsActive = true
        };
        var prodCreate1 = await authed.PostAsJsonAsync("/api/products", prodReq, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Created, prodCreate1.StatusCode);

        var prodCreate2 = await authed.PostAsJsonAsync("/api/products", prodReq, SmartSalesWebFixture.JsonOptions);
        Assert.Equal(HttpStatusCode.Conflict, prodCreate2.StatusCode);
    }
}
