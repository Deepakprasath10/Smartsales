using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;

namespace SmartSales.Infrastructure.Data.Configurations;

public class LeadConfiguration : IEntityTypeConfiguration<Lead>
{
    public void Configure(EntityTypeBuilder<Lead> builder)
    {
        builder.ToTable("leads", t =>
        {
            t.HasCheckConstraint("ck_leads_estimated_budget_nonnegative", "\"EstimatedBudget\" >= 0");
        });

        builder.HasKey(x => x.LeadId);
        builder.Property(x => x.LeadId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.FirstName).HasMaxLength(100).IsRequired();
        builder.Property(x => x.LastName).HasMaxLength(100).IsRequired();
        builder.Property(x => x.CompanyName).HasMaxLength(200);
        builder.Property(x => x.Email).HasMaxLength(200);
        builder.Property(x => x.Phone).HasMaxLength(50);
        builder.Property(x => x.Website).HasMaxLength(300);
        builder.Property(x => x.Industry).HasMaxLength(120);
        builder.Property(x => x.LeadSource).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.EstimatedBudget).HasPrecision(18, 2);
        builder.Property(x => x.Rating).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.DisqualificationReason).HasMaxLength(500);
        builder.Property(x => x.QualifiedAt).HasColumnType("timestamptz");
        builder.Property(x => x.QualifiedAccountId).HasColumnType("uuid");
        builder.Property(x => x.QualifiedContactId).HasColumnType("uuid");
        builder.Property(x => x.QualifiedOpportunityId).HasColumnType("uuid");
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DeletedAt).HasColumnType("timestamptz");

        builder.HasIndex(x => x.Status);
        builder.HasIndex(x => x.LeadSource);
        builder.HasIndex(x => x.Rating);
        builder.HasIndex(x => x.Email);
        builder.HasIndex(x => x.Phone);
        builder.HasIndex(x => x.IsDeleted);
        builder.HasQueryFilter(x => !x.IsDeleted);

        builder.HasOne(x => x.QualifiedAccount)
            .WithMany()
            .HasForeignKey(x => x.QualifiedAccountId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(x => x.QualifiedContact)
            .WithMany()
            .HasForeignKey(x => x.QualifiedContactId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(x => x.QualifiedOpportunity)
            .WithMany()
            .HasForeignKey(x => x.QualifiedOpportunityId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public class AccountConfiguration : IEntityTypeConfiguration<Account>
{
    public void Configure(EntityTypeBuilder<Account> builder)
    {
        builder.ToTable("accounts");
        builder.HasKey(x => x.AccountId);
        builder.Property(x => x.AccountId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.AccountName).HasMaxLength(200).IsRequired();
        builder.Property(x => x.Industry).HasMaxLength(120);
        builder.Property(x => x.Website).HasMaxLength(300);
        builder.Property(x => x.Phone).HasMaxLength(50);
        builder.Property(x => x.Email).HasMaxLength(200);
        builder.Property(x => x.Address).HasMaxLength(500);
        builder.Property(x => x.IsActive).HasDefaultValue(true).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DeletedAt).HasColumnType("timestamptz");

        builder.HasIndex(x => x.AccountName);
        builder.HasIndex(x => x.Industry);
        builder.HasIndex(x => x.IsActive);
        builder.HasIndex(x => x.IsDeleted);
        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}

public class ContactConfiguration : IEntityTypeConfiguration<Contact>
{
    public void Configure(EntityTypeBuilder<Contact> builder)
    {
        builder.ToTable("contacts");
        builder.HasKey(x => x.ContactId);
        builder.Property(x => x.ContactId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.FirstName).HasMaxLength(100).IsRequired();
        builder.Property(x => x.LastName).HasMaxLength(100).IsRequired();
        builder.Property(x => x.Email).HasMaxLength(200);
        builder.Property(x => x.Phone).HasMaxLength(50);
        builder.Property(x => x.JobTitle).HasMaxLength(150);
        builder.Property(x => x.IsActive).HasDefaultValue(true).IsRequired();
        builder.Property(x => x.AccountId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DeletedAt).HasColumnType("timestamptz");

        builder.HasIndex(x => x.AccountId);
        builder.HasIndex(x => x.Email);
        builder.HasIndex(x => x.IsActive);
        builder.HasIndex(x => x.IsDeleted);
        builder.HasQueryFilter(x => !x.IsDeleted);

        builder.HasOne(x => x.Account)
            .WithMany(a => a.Contacts)
            .HasForeignKey(x => x.AccountId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class OpportunityConfiguration : IEntityTypeConfiguration<Opportunity>
{
    public void Configure(EntityTypeBuilder<Opportunity> builder)
    {
        builder.ToTable("opportunities", t =>
        {
            t.HasCheckConstraint("ck_opportunities_estimated_revenue_nonnegative", "\"EstimatedRevenue\" >= 0");
            t.HasCheckConstraint("ck_opportunities_actual_revenue_nonnegative", "\"ActualRevenue\" IS NULL OR \"ActualRevenue\" >= 0");
            t.HasCheckConstraint("ck_opportunities_probability_range", "\"Probability\" >= 0 AND \"Probability\" <= 100");
        });

        builder.HasKey(x => x.OpportunityId);
        builder.Property(x => x.OpportunityId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.Name).HasMaxLength(200).IsRequired();
        builder.Property(x => x.AccountId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.PrimaryContactId).HasColumnType("uuid");
        builder.Property(x => x.EstimatedRevenue).HasPrecision(18, 2);
        builder.Property(x => x.ActualRevenue).HasPrecision(18, 2);
        builder.Property(x => x.ExpectedCloseDate).HasColumnType("timestamptz");
        builder.Property(x => x.ActualCloseDate).HasColumnType("timestamptz");
        builder.Property(x => x.SalesStage).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.CloseReason).HasMaxLength(500);
        builder.Property(x => x.Description).HasMaxLength(4000);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DeletedAt).HasColumnType("timestamptz");

        builder.HasIndex(x => x.AccountId);
        builder.HasIndex(x => x.SalesStage);
        builder.HasIndex(x => x.Status);
        builder.HasIndex(x => x.ExpectedCloseDate);
        builder.HasIndex(x => x.IsDeleted);
        builder.HasQueryFilter(x => !x.IsDeleted);

        builder.HasOne(x => x.Account)
            .WithMany(a => a.Opportunities)
            .HasForeignKey(x => x.AccountId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.PrimaryContact)
            .WithMany(c => c.PrimaryForOpportunities)
            .HasForeignKey(x => x.PrimaryContactId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public class OpportunityStageHistoryConfiguration : IEntityTypeConfiguration<OpportunityStageHistory>
{
    public void Configure(EntityTypeBuilder<OpportunityStageHistory> builder)
    {
        builder.ToTable("opportunity_stage_histories");
        builder.HasKey(x => x.OpportunityStageHistoryId);
        builder.Property(x => x.OpportunityStageHistoryId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.OpportunityId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.FromStage).HasConversion<string>().HasMaxLength(50);
        builder.Property(x => x.ToStage).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.FromStatus).HasConversion<string>().HasMaxLength(50);
        builder.Property(x => x.ToStatus).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.EstimatedRevenue).HasPrecision(18, 2);
        builder.Property(x => x.Reason).HasMaxLength(500);
        builder.Property(x => x.ChangedAt).HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.OpportunityId);
        builder.HasIndex(x => x.ChangedAt);
        builder.HasQueryFilter(x => !x.Opportunity!.IsDeleted);

        builder.HasOne(x => x.Opportunity)
            .WithMany(o => o.StageHistory)
            .HasForeignKey(x => x.OpportunityId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public class ActivityConfiguration : IEntityTypeConfiguration<Activity>
{
    public void Configure(EntityTypeBuilder<Activity> builder)
    {
        builder.ToTable("activities");
        builder.HasKey(x => x.ActivityId);
        builder.Property(x => x.ActivityId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.Subject).HasMaxLength(250).IsRequired();
        builder.Property(x => x.ActivityType).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.Description).HasMaxLength(4000);
        builder.Property(x => x.DueDate).HasColumnType("timestamptz");
        builder.Property(x => x.CompletedAt).HasColumnType("timestamptz");
        builder.Property(x => x.Priority).HasConversion<string>().HasMaxLength(30).HasDefaultValue(ActivityPriority.Normal).IsRequired();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.RegardingEntityType).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.RegardingEntityId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DeletedAt).HasColumnType("timestamptz");

        builder.HasIndex(x => new { x.RegardingEntityType, x.RegardingEntityId });
        builder.HasIndex(x => x.Priority);
        builder.HasIndex(x => x.Status);
        builder.HasIndex(x => x.DueDate);
        builder.HasIndex(x => x.IsDeleted);
        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}
