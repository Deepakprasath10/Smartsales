using System.ComponentModel.DataAnnotations;
using Microsoft.Extensions.Logging.Abstractions;
using SmartSales.Core.DTOs;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;
using SmartSales.Core.Services;
using Xunit;

namespace SmartSales.UnitTests;

public class ValidationAndHealthTests
{
    private sealed class StubDatabaseHealthChecker(bool canConnect) : IDatabaseHealthChecker
    {
        public Task<bool> CanConnectAsync(CancellationToken cancellationToken = default) =>
            Task.FromResult(canConnect);
    }

    private static IList<ValidationResult> ValidateDto(object dto)
    {
        var results = new List<ValidationResult>();
        var context = new ValidationContext(dto);
        Validator.TryValidateObject(dto, context, results, validateAllProperties: true);

        // Positional C# records attach DataAnnotations to primary constructor parameters for ASP.NET Core validation
        var ctor = dto.GetType().GetConstructors().OrderByDescending(c => c.GetParameters().Length).FirstOrDefault();
        if (ctor is not null)
        {
            foreach (var param in ctor.GetParameters())
            {
                var attrs = param.GetCustomAttributes(typeof(ValidationAttribute), inherit: true)
                    .OfType<ValidationAttribute>()
                    .ToList();
                if (attrs.Count == 0 || string.IsNullOrEmpty(param.Name)) continue;
                var prop = dto.GetType().GetProperty(param.Name);
                if (prop is null) continue;
                var value = prop.GetValue(dto);
                var paramCtx = new ValidationContext(dto) { MemberName = param.Name };
                Validator.TryValidateValue(value, paramCtx, results, attrs);
            }
        }

        return results;
    }

    [Fact]
    public async Task HealthService_ReturnsHealthy_WhenDatabaseIsReachable()
    {
        var service = new HealthService(new StubDatabaseHealthChecker(true), NullLogger<HealthService>.Instance);

        var result = await service.CheckHealthAsync("Production");

        Assert.Equal("Healthy", result.Status);
        Assert.Equal("Connected", result.DatabaseStatus);
        Assert.Equal("Production", result.Environment);
    }

    [Fact]
    public async Task HealthService_ReturnsDegraded_WhenDatabaseIsUnreachable()
    {
        var service = new HealthService(new StubDatabaseHealthChecker(false), NullLogger<HealthService>.Instance);

        var result = await service.CheckHealthAsync("Staging");

        Assert.Equal("Degraded", result.Status);
        Assert.Equal("Unreachable", result.DatabaseStatus);
    }

    [Fact]
    public void SaveLeadRequestDto_RejectsInvalidEmailAndPhone()
    {
        var dto = new SaveLeadRequestDto(
            FirstName: "Ada",
            LastName: "Lovelace",
            CompanyName: "Analytical Engines",
            Email: "not-an-email",
            Phone: "abc-invalid-phone",
            Website: "not-a-url",
            Industry: "Software",
            LeadSource: LeadSource.Website,
            EstimatedBudget: 15000m,
            Rating: LeadRating.Hot);

        var errors = ValidateDto(dto);

        Assert.Contains(errors, e => e.MemberNames.Contains(nameof(SaveLeadRequestDto.Email)));
        Assert.Contains(errors, e => e.MemberNames.Contains(nameof(SaveLeadRequestDto.Phone)));
        Assert.Contains(errors, e => e.MemberNames.Contains(nameof(SaveLeadRequestDto.Website)));
    }

    [Fact]
    public void SaveLeadRequestDto_AcceptsValidPayload()
    {
        var dto = new SaveLeadRequestDto(
            FirstName: "Ada",
            LastName: "Lovelace",
            CompanyName: "Analytical Engines",
            Email: "ada@analytical.io",
            Phone: "+1 (555) 234-5678",
            Website: "https://analytical.io",
            Industry: "Software",
            LeadSource: LeadSource.Referral,
            EstimatedBudget: 25000m,
            Rating: LeadRating.Warm);

        var errors = ValidateDto(dto);
        Assert.Empty(errors);
    }

    [Theory]
    [InlineData("US")]
    [InlineData("USD1")]
    [InlineData("12$")]
    public void SavePriceListRequestDto_RejectsInvalidCurrencyFormat(string invalidCurrency)
    {
        var dto = new SavePriceListRequestDto { Name = "Bad Currency List", Currency = invalidCurrency, IsActive = true };

        var errors = ValidateDto(dto);
        Assert.NotEmpty(errors);
    }

    [Fact]
    public void RecordInvoicePaymentRequestDto_RejectsZeroOrNegativePayment()
    {
        var dto = new RecordInvoicePaymentRequestDto { Amount = 0m, PaymentMethod = "Wire" };
        var errors = ValidateDto(dto);
        Assert.Contains(errors, e => e.MemberNames.Contains(nameof(RecordInvoicePaymentRequestDto.Amount)));
    }
}
