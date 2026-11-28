using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Enums;
using Xunit;

namespace SmartSales.UnitTests;

public class AccountContactCatalogUnitTests
{
    [Fact]
    public async Task Product_EnforcesUniqueProductCode_AndAllowsToggleActive()
    {
        using var scope = new SqliteTestScope();
        var productService = scope.CreateProductService();

        var created = await productService.CreateAsync(new SaveProductRequestDto
        {
            ProductCode = "CRM-SUITE-01",
            ProductName = "CRM Suite License",
            Unit = "User/Month",
            DefaultPrice = 49.99m,
            IsActive = true
        });

        await Assert.ThrowsAsync<ConflictException>(() =>
            productService.CreateAsync(new SaveProductRequestDto
            {
                ProductCode = "crm-suite-01",
                ProductName = "Duplicate Code Product",
                Unit = "Unit",
                DefaultPrice = 10m
            }));

        var toggled = await productService.ToggleActiveAsync(created.ProductId);
        Assert.False(toggled.IsActive);
    }

    [Fact]
    public async Task Activity_ValidatesTargetRecord_SetsCompletedAt_AndTracksOverdue()
    {
        using var scope = new SqliteTestScope();
        var accountService = scope.CreateAccountService();
        var activityService = scope.CreateActivityService();

        await Assert.ThrowsAsync<NotFoundException>(() =>
            activityService.CreateAsync(new SaveActivityRequestDto
            {
                Subject = "Orphan task",
                ActivityType = ActivityType.Task,
                RegardingEntityType = RegardingEntityType.Account,
                RegardingEntityId = Guid.NewGuid()
            }));

        var account = await accountService.CreateAsync(new SaveAccountRequestDto("Evergreen Co", "Retail", null, null, null, null));

        var overdue = await activityService.CreateAsync(new SaveActivityRequestDto
        {
            Subject = "Overdue follow up",
            ActivityType = ActivityType.PhoneCall,
            Priority = ActivityPriority.High,
            Status = ActivityStatus.Open,
            DueDate = DateTime.UtcNow.AddDays(-2),
            RegardingEntityType = RegardingEntityType.Account,
            RegardingEntityId = account.AccountId
        });

        Assert.True(overdue.IsOverdue);

        var completed = await activityService.CompleteAsync(overdue.ActivityId, new CompleteActivityRequestDto { CompletionNotes = "Spoke with buyer" });
        Assert.Equal(ActivityStatus.Completed, completed.Status);
        Assert.NotNull(completed.CompletedAt);
        Assert.False(completed.IsOverdue);
    }
}
