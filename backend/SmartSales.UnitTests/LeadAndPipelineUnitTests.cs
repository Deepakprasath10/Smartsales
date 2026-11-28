using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Enums;
using Xunit;

namespace SmartSales.UnitTests;

public class LeadAndPipelineUnitTests
{
    [Fact]
    public async Task CreateLead_DetectsDuplicateByEmailOrNormalizedPhone()
    {
        using var scope = new SqliteTestScope();
        var leadService = scope.CreateLeadService();

        var created = await leadService.CreateAsync(new SaveLeadRequestDto(
            FirstName: "Maya",
            LastName: "Lin",
            CompanyName: "Studio Pacific",
            Email: "maya@studiopacific.com",
            Phone: "+1 (555) 890-1122",
            Website: null,
            Industry: "Architecture",
            LeadSource: LeadSource.Website,
            EstimatedBudget: 40000m,
            Rating: LeadRating.Hot));

        Assert.Equal(LeadStatus.New, created.Status);

        var duplicateConflict = await Assert.ThrowsAsync<ConflictException>(() =>
            leadService.CreateAsync(new SaveLeadRequestDto(
                FirstName: "Maya",
                LastName: "Lin",
                CompanyName: "Studio Pacific",
                Email: "MAYA@studiopacific.com",
                Phone: "5558901122",
                Website: null,
                Industry: "Architecture",
                LeadSource: LeadSource.Referral,
                EstimatedBudget: 40000m,
                Rating: LeadRating.Hot,
                AllowDuplicate: false)));

        Assert.Contains("duplicate", duplicateConflict.Message, StringComparison.OrdinalIgnoreCase);

        var matches = await leadService.FindPotentialDuplicatesAsync(
            email: null,
            phone: "1-555-890-1122",
            firstName: null,
            lastName: null,
            companyName: null);
        Assert.Single(matches);
    }

    [Fact]
    public async Task QualifyLead_CreatesLinkedRecordsInTransaction_AndPreventsRequalification()
    {
        using var scope = new SqliteTestScope();
        var leadService = scope.CreateLeadService();

        var lead1 = await leadService.CreateAsync(new SaveLeadRequestDto(
            FirstName: "Ravi",
            LastName: "Verma",
            CompanyName: "Meridian Health",
            Email: "ravi@meridian.org",
            Phone: "+1-555-200-3000",
            Website: "https://meridian.org",
            Industry: "Healthcare",
            LeadSource: LeadSource.Referral,
            EstimatedBudget: 60000m,
            Rating: LeadRating.Hot));

        var result1 = await leadService.QualifyAsync(lead1.LeadId, new QualifyLeadRequestDto());

        Assert.False(result1.ReusedExistingAccount);
        Assert.False(result1.ReusedExistingContact);

        var qualifiedLead = await leadService.GetByIdAsync(lead1.LeadId);
        Assert.Equal(LeadStatus.Qualified, qualifiedLead.Status);
        Assert.Equal(result1.AccountId, qualifiedLead.QualifiedAccountId);
        Assert.Equal(result1.ContactId, qualifiedLead.QualifiedContactId);
        Assert.Equal(result1.OpportunityId, qualifiedLead.QualifiedOpportunityId);

        // Repeated qualification must be rejected
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            leadService.QualifyAsync(lead1.LeadId, new QualifyLeadRequestDto()));

        // Disqualifying an already-qualified lead must be rejected
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            leadService.DisqualifyAsync(lead1.LeadId, new DisqualifyLeadRequestDto("Late disqualify")));

        // Second lead with same account & same email reuses both Account and Contact cleanly
        var lead2 = await leadService.CreateAsync(new SaveLeadRequestDto(
            FirstName: "Ravi",
            LastName: "Verma",
            CompanyName: "Meridian Health",
            Email: "ravi@meridian.org",
            Phone: "+1-555-200-3001",
            Website: null,
            Industry: "Healthcare",
            LeadSource: LeadSource.Website,
            EstimatedBudget: 25000m,
            Rating: LeadRating.Warm,
            AllowDuplicate: true));

        var result2 = await leadService.QualifyAsync(lead2.LeadId, new QualifyLeadRequestDto(ExistingAccountId: result1.AccountId));
        Assert.True(result2.ReusedExistingAccount);
        Assert.True(result2.ReusedExistingContact);
        Assert.Equal(result1.AccountId, result2.AccountId);
        Assert.Equal(result1.ContactId, result2.ContactId);
        Assert.NotEqual(result1.OpportunityId, result2.OpportunityId);
    }

    [Fact]
    public async Task DisqualifyLead_RequiresReasonAndStoresIt()
    {
        using var scope = new SqliteTestScope();
        var leadService = scope.CreateLeadService();

        var lead = await leadService.CreateAsync(new SaveLeadRequestDto(
            FirstName: "Liam",
            LastName: "Brooks",
            CompanyName: "Northwind Test",
            Email: "liam@northwind.test",
            Phone: null,
            Website: null,
            Industry: null,
            LeadSource: LeadSource.ColdCall,
            EstimatedBudget: 5000m,
            Rating: LeadRating.Cold));

        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            leadService.DisqualifyAsync(lead.LeadId, new DisqualifyLeadRequestDto("   ")));

        var updated = await leadService.DisqualifyAsync(lead.LeadId, new DisqualifyLeadRequestDto("No budget this year"));
        Assert.Equal(LeadStatus.Disqualified, updated.Status);
        Assert.Equal("No budget this year", updated.DisqualificationReason);
    }

    [Fact]
    public async Task OpportunityPipeline_EnforcesStagesTransitionsWeightedRevenueAndClosedLock()
    {
        using var scope = new SqliteTestScope();
        var accountService = scope.CreateAccountService();
        var oppService = scope.CreateOpportunityService();

        var account = await accountService.CreateAsync(new SaveAccountRequestDto("Apex Manufacturing", "Manufacturing", null, null, "info@apex.test", null));

        var opp = await oppService.CreateAsync(new SaveOpportunityRequestDto
        {
            Name = "Apex Annual Rollout",
            AccountId = account.AccountId,
            EstimatedRevenue = 100000m,
            Probability = 25,
            SalesStage = OpportunityStage.Qualify
        });

        Assert.Equal(25000.00m, opp.WeightedRevenue);
        Assert.Single(opp.StageHistory);

        // Skipping Qualify -> Propose directly must fail
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            oppService.ChangeStageAsync(opp.OpportunityId, new ChangeOpportunityStageRequestDto { TargetStage = OpportunityStage.Propose }));

        // Step-by-step Qualify -> Develop -> Propose -> Close succeeds
        var develop = await oppService.ChangeStageAsync(opp.OpportunityId, new ChangeOpportunityStageRequestDto { TargetStage = OpportunityStage.Develop, Probability = 50 });
        Assert.Equal(50000.00m, develop.WeightedRevenue);

        var propose = await oppService.ChangeStageAsync(opp.OpportunityId, new ChangeOpportunityStageRequestDto { TargetStage = OpportunityStage.Propose, Probability = 75 });
        Assert.Equal(75000.00m, propose.WeightedRevenue);

        var close = await oppService.ChangeStageAsync(opp.OpportunityId, new ChangeOpportunityStageRequestDto { TargetStage = OpportunityStage.Close, Probability = 90 });
        Assert.Equal(OpportunityStage.Close, close.SalesStage);

        // Lose requires reason when testing on another open opp; here win it
        var won = await oppService.WinAsync(opp.OpportunityId, new WinOpportunityRequestDto { ActualRevenue = 105000m, Notes = "Signed MSA" });
        Assert.Equal(OpportunityStatus.Won, won.Status);
        Assert.Equal(100, won.Probability);
        Assert.Equal(105000.00m, won.ActualRevenue);

        // Closed opportunity cannot be edited or deleted directly
        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            oppService.UpdateAsync(opp.OpportunityId, new SaveOpportunityRequestDto
            {
                Name = "Mutated Won Deal",
                AccountId = account.AccountId,
                EstimatedRevenue = 500m,
                Probability = 10,
                SalesStage = OpportunityStage.Qualify
            }));

        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            oppService.DeleteAsync(opp.OpportunityId));

        // Reopen allows editing again and Lose requires non-empty reason
        var reopened = await oppService.ReopenAsync(opp.OpportunityId, new ReopenOpportunityRequestDto { Reason = "Scope expanded" });
        Assert.Equal(OpportunityStatus.Open, reopened.Status);

        await Assert.ThrowsAsync<BusinessRuleException>(() =>
            oppService.LoseAsync(opp.OpportunityId, new LoseOpportunityRequestDto { Reason = "   " }));

        var lost = await oppService.LoseAsync(opp.OpportunityId, new LoseOpportunityRequestDto { Reason = "Budget frozen" });
        Assert.Equal(OpportunityStatus.Lost, lost.Status);
        Assert.Equal(0, lost.Probability);
        Assert.Equal("Budget frozen", lost.CloseReason);
    }

    [Fact]
    public async Task AccountAndContact_PreventDeletionWhenReferencedByActiveBusinessRecords()
    {
        using var scope = new SqliteTestScope();
        var accountService = scope.CreateAccountService();
        var contactService = scope.CreateContactService();
        var oppService = scope.CreateOpportunityService();

        var account = await accountService.CreateAsync(new SaveAccountRequestDto("Keystone Labs", "Healthcare", null, null, null, null));
        var contact = await contactService.CreateAsync(new SaveContactRequestDto("Elena", "Rostova", "elena@keystone.test", null, "VP Sales", account.AccountId));

        // Account cannot be deleted while referenced by active contact
        await Assert.ThrowsAsync<BusinessRuleException>(() => accountService.DeleteAsync(account.AccountId));

        var opp = await oppService.CreateAsync(new SaveOpportunityRequestDto
        {
            Name = "Lab Expansion",
            AccountId = account.AccountId,
            PrimaryContactId = contact.ContactId,
            EstimatedRevenue = 30000m,
            Probability = 25,
            SalesStage = OpportunityStage.Qualify
        });

        // Contact cannot be deleted while referenced as PrimaryContact on Opportunity
        await Assert.ThrowsAsync<BusinessRuleException>(() => contactService.DeleteAsync(contact.ContactId));

        // Deleting opportunity first allows deleting contact and then account cleanly
        await oppService.DeleteAsync(opp.OpportunityId);
        await contactService.DeleteAsync(contact.ContactId);
        await accountService.DeleteAsync(account.AccountId);

        await Assert.ThrowsAsync<NotFoundException>(() => accountService.GetByIdAsync(account.AccountId));
    }
}
