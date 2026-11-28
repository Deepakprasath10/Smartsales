using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Entities;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;
using SmartSales.Infrastructure.Data;

namespace SmartSales.Infrastructure.Services;

public class LeadService : ILeadService
{
    private readonly SmartSalesDbContext _dbContext;
    private readonly IUnitOfWork _unitOfWork;
    private readonly ILogger<LeadService> _logger;

    public LeadService(
        SmartSalesDbContext dbContext,
        IUnitOfWork unitOfWork,
        ILogger<LeadService> logger)
    {
        _dbContext = dbContext;
        _unitOfWork = unitOfWork;
        _logger = logger;
    }

    public async Task<PagedResultDto<LeadDto>> GetPagedAsync(LeadListQueryDto query, CancellationToken cancellationToken = default)
    {
        var q = _dbContext.Leads
            .AsNoTracking()
            .Include(l => l.QualifiedAccount)
            .Include(l => l.QualifiedContact)
            .Include(l => l.QualifiedOpportunity)
            .AsQueryable();

        if (query.Status.HasValue)
            q = q.Where(l => l.Status == query.Status.Value);

        if (query.LeadSource.HasValue)
            q = q.Where(l => l.LeadSource == query.LeadSource.Value);

        if (query.Rating.HasValue)
            q = q.Where(l => l.Rating == query.Rating.Value);

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(l =>
                l.FirstName.ToLower().Contains(term) ||
                l.LastName.ToLower().Contains(term) ||
                (l.CompanyName != null && l.CompanyName.ToLower().Contains(term)) ||
                (l.Email != null && l.Email.ToLower().Contains(term)) ||
                (l.Phone != null && l.Phone.ToLower().Contains(term)) ||
                (l.Industry != null && l.Industry.ToLower().Contains(term)));
        }

        var desc = !string.Equals(query.SortDirection, "asc", StringComparison.OrdinalIgnoreCase);
        q = (query.SortBy.Trim().ToLowerInvariant(), desc) switch
        {
            ("firstname", true) => q.OrderByDescending(l => l.FirstName),
            ("firstname", false) => q.OrderBy(l => l.FirstName),
            ("lastname", true) => q.OrderByDescending(l => l.LastName),
            ("lastname", false) => q.OrderBy(l => l.LastName),
            ("companyname", true) => q.OrderByDescending(l => l.CompanyName),
            ("companyname", false) => q.OrderBy(l => l.CompanyName),
            ("estimatedbudget", true) => q.OrderByDescending(l => l.EstimatedBudget),
            ("estimatedbudget", false) => q.OrderBy(l => l.EstimatedBudget),
            ("status", true) => q.OrderByDescending(l => l.Status),
            ("status", false) => q.OrderBy(l => l.Status),
            ("rating", true) => q.OrderByDescending(l => l.Rating),
            ("rating", false) => q.OrderBy(l => l.Rating),
            ("modifiedat", true) => q.OrderByDescending(l => l.ModifiedAt),
            ("modifiedat", false) => q.OrderBy(l => l.ModifiedAt),
            (_, true) => q.OrderByDescending(l => l.CreatedAt),
            (_, false) => q.OrderBy(l => l.CreatedAt),
        };

        var totalCount = await q.CountAsync(cancellationToken);
        var page = query.NormalizedPage;
        var pageSize = query.NormalizedPageSize;

        var entities = await q
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return new PagedResultDto<LeadDto>(
            entities.Select(MapToDto).ToList(),
            page,
            pageSize,
            totalCount);
    }

    public async Task<LeadSummaryDto> GetSummaryAsync(CancellationToken cancellationToken = default)
    {
        var leads = await _dbContext.Leads
            .AsNoTracking()
            .Select(l => new { l.Status, l.EstimatedBudget })
            .ToListAsync(cancellationToken);

        return new LeadSummaryDto(
            TotalLeads: leads.Count,
            NewCount: leads.Count(l => l.Status == LeadStatus.New),
            ContactedCount: leads.Count(l => l.Status == LeadStatus.Contacted),
            QualifiedCount: leads.Count(l => l.Status == LeadStatus.Qualified),
            DisqualifiedCount: leads.Count(l => l.Status == LeadStatus.Disqualified),
            TotalEstimatedBudget: leads.Where(l => l.Status != LeadStatus.Disqualified).Sum(l => l.EstimatedBudget)
        );
    }

    public async Task<LeadDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var lead = await _dbContext.Leads
            .AsNoTracking()
            .Include(l => l.QualifiedAccount)
            .Include(l => l.QualifiedContact)
            .Include(l => l.QualifiedOpportunity)
            .FirstOrDefaultAsync(l => l.LeadId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Lead), id);

        return MapToDto(lead);
    }

    public async Task<IReadOnlyList<DuplicateLeadMatchDto>> FindPotentialDuplicatesAsync(
        string? email,
        string? phone,
        string? firstName,
        string? lastName,
        string? companyName,
        Guid? excludeLeadId = null,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = NormalizeEmail(email);
        var normalizedPhone = NormalizeDigits(phone);
        var normFirst = firstName?.Trim().ToLowerInvariant();
        var normLast = lastName?.Trim().ToLowerInvariant();
        var normCompany = companyName?.Trim().ToLowerInvariant();

        if (string.IsNullOrEmpty(normalizedEmail) &&
            normalizedPhone.Length < 7 &&
            (string.IsNullOrEmpty(normFirst) || string.IsNullOrEmpty(normLast) || string.IsNullOrEmpty(normCompany)))
        {
            return Array.Empty<DuplicateLeadMatchDto>();
        }

        var candidates = await _dbContext.Leads
            .AsNoTracking()
            .Where(l => !excludeLeadId.HasValue || l.LeadId != excludeLeadId.Value)
            .Select(l => new
            {
                l.LeadId,
                l.FirstName,
                l.LastName,
                l.CompanyName,
                l.Email,
                l.Phone,
                l.Status
            })
            .ToListAsync(cancellationToken);

        var matches = new List<DuplicateLeadMatchDto>();
        foreach (var candidate in candidates)
        {
            var reasons = new List<string>();

            if (!string.IsNullOrEmpty(normalizedEmail) &&
                string.Equals(NormalizeEmail(candidate.Email), normalizedEmail, StringComparison.OrdinalIgnoreCase))
            {
                reasons.Add("Matching email");
            }

            if (normalizedPhone.Length >= 7 &&
                NormalizeDigits(candidate.Phone) == normalizedPhone)
            {
                reasons.Add("Matching phone");
            }

            if (!string.IsNullOrEmpty(normFirst) &&
                !string.IsNullOrEmpty(normLast) &&
                !string.IsNullOrEmpty(normCompany) &&
                string.Equals(candidate.FirstName.Trim(), normFirst, StringComparison.OrdinalIgnoreCase) &&
                string.Equals(candidate.LastName.Trim(), normLast, StringComparison.OrdinalIgnoreCase) &&
                string.Equals(candidate.CompanyName?.Trim(), normCompany, StringComparison.OrdinalIgnoreCase))
            {
                reasons.Add("Matching name and company");
            }

            if (reasons.Count > 0)
            {
                matches.Add(new DuplicateLeadMatchDto(
                    candidate.LeadId,
                    $"{candidate.FirstName} {candidate.LastName}".Trim(),
                    candidate.CompanyName,
                    candidate.Email,
                    candidate.Phone,
                    candidate.Status,
                    string.Join(", ", reasons)));
            }
        }

        return matches;
    }

    public async Task<IReadOnlyList<AccountOptionDto>> GetAccountOptionsAsync(CancellationToken cancellationToken = default)
    {
        return await _dbContext.Accounts
            .AsNoTracking()
            .OrderBy(a => a.AccountName)
            .Select(a => new AccountOptionDto(a.AccountId, a.AccountName))
            .ToListAsync(cancellationToken);
    }

    public async Task<LeadDto> CreateAsync(SaveLeadRequestDto request, CancellationToken cancellationToken = default)
    {
        if (!request.AllowDuplicate)
        {
            var duplicates = await FindPotentialDuplicatesAsync(
                request.Email,
                request.Phone,
                request.FirstName,
                request.LastName,
                request.CompanyName,
                null,
                cancellationToken);

            if (duplicates.Count > 0)
            {
                var summary = string.Join("; ", duplicates.Take(3).Select(d => $"{d.FullName} ({d.MatchReason})"));
                throw new ConflictException($"Potential duplicate lead detected: {summary}");
            }
        }

        var lead = new Lead
        {
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            CompanyName = NullIfWhiteSpace(request.CompanyName),
            Email = NormalizeEmail(request.Email),
            Phone = NullIfWhiteSpace(request.Phone),
            Website = NullIfWhiteSpace(request.Website),
            Industry = NullIfWhiteSpace(request.Industry),
            LeadSource = request.LeadSource,
            EstimatedBudget = request.EstimatedBudget,
            Rating = request.Rating,
            Status = request.Status is LeadStatus.Contacted ? LeadStatus.Contacted : LeadStatus.New
        };

        _dbContext.Leads.Add(lead);
        await _dbContext.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Lead {LeadId} created for {FullName}", lead.LeadId, $"{lead.FirstName} {lead.LastName}");
        return await GetByIdAsync(lead.LeadId, cancellationToken);
    }

    public async Task<LeadDto> UpdateAsync(Guid id, SaveLeadRequestDto request, CancellationToken cancellationToken = default)
    {
        var lead = await _dbContext.Leads.FirstOrDefaultAsync(l => l.LeadId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Lead), id);

        if (lead.Status == LeadStatus.Qualified)
            throw new BusinessRuleException("Qualified leads are locked and cannot be edited.");

        if (!request.AllowDuplicate)
        {
            var duplicates = await FindPotentialDuplicatesAsync(
                request.Email,
                request.Phone,
                request.FirstName,
                request.LastName,
                request.CompanyName,
                id,
                cancellationToken);

            if (duplicates.Count > 0)
            {
                var summary = string.Join("; ", duplicates.Take(3).Select(d => $"{d.FullName} ({d.MatchReason})"));
                throw new ConflictException($"Potential duplicate lead detected: {summary}");
            }
        }

        lead.FirstName = request.FirstName.Trim();
        lead.LastName = request.LastName.Trim();
        lead.CompanyName = NullIfWhiteSpace(request.CompanyName);
        lead.Email = NormalizeEmail(request.Email);
        lead.Phone = NullIfWhiteSpace(request.Phone);
        lead.Website = NullIfWhiteSpace(request.Website);
        lead.Industry = NullIfWhiteSpace(request.Industry);
        lead.LeadSource = request.LeadSource;
        lead.EstimatedBudget = request.EstimatedBudget;
        lead.Rating = request.Rating;

        if (request.Status is LeadStatus.New or LeadStatus.Contacted &&
            lead.Status != LeadStatus.Disqualified)
        {
            lead.Status = request.Status.Value;
        }

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Lead {LeadId} updated", lead.LeadId);
        return await GetByIdAsync(lead.LeadId, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken = default)
    {
        var lead = await _dbContext.Leads.FirstOrDefaultAsync(l => l.LeadId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Lead), id);

        if (lead.Status == LeadStatus.Qualified)
            throw new BusinessRuleException("Qualified leads cannot be deleted because linked Account, Contact, and Opportunity records reference them.");

        _dbContext.Leads.Remove(lead);
        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Lead {LeadId} soft-deleted", lead.LeadId);
    }

    public async Task<QualifyLeadResultDto> QualifyAsync(Guid id, QualifyLeadRequestDto request, CancellationToken cancellationToken = default)
    {
        return await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            var lead = await _dbContext.Leads.FirstOrDefaultAsync(l => l.LeadId == id, ct)
                ?? throw new NotFoundException(nameof(Lead), id);

            if (lead.Status == LeadStatus.Qualified)
                throw new BusinessRuleException("This lead has already been qualified and cannot be qualified again.");

            if (lead.Status == LeadStatus.Disqualified)
                throw new BusinessRuleException("Disqualified leads cannot be qualified.");

            // 1. Check whether the relevant account already exists (explicit ID or name match)
            Account? account = null;
            var reusedAccount = false;

            if (request.ExistingAccountId.HasValue)
            {
                account = await _dbContext.Accounts
                    .FirstOrDefaultAsync(a => a.AccountId == request.ExistingAccountId.Value, ct)
                    ?? throw new NotFoundException(nameof(Account), request.ExistingAccountId.Value);
                reusedAccount = true;
            }
            else
            {
                var targetAccountName = NullIfWhiteSpace(request.AccountName)
                    ?? NullIfWhiteSpace(lead.CompanyName)
                    ?? $"{lead.FirstName} {lead.LastName}".Trim();

                var loweredAccountName = targetAccountName.ToLowerInvariant();
                account = await _dbContext.Accounts
                    .FirstOrDefaultAsync(a => a.AccountName.ToLower() == loweredAccountName, ct);

                if (account is not null)
                {
                    reusedAccount = true;
                }
                else
                {
                    account = new Account
                    {
                        AccountName = targetAccountName,
                        Industry = lead.Industry,
                        Website = lead.Website,
                        Phone = lead.Phone,
                        Email = lead.Email
                    };
                    _dbContext.Accounts.Add(account);
                }
            }

            // 2. Create or reuse associated Contact under that Account
            Contact? contact = null;
            var reusedContact = false;
            var normalizedLeadEmail = NormalizeEmail(lead.Email);

            if (!string.IsNullOrEmpty(normalizedLeadEmail))
            {
                contact = await _dbContext.Contacts
                    .FirstOrDefaultAsync(c => c.AccountId == account.AccountId &&
                                              c.Email != null &&
                                              c.Email.ToLower() == normalizedLeadEmail, ct);
            }

            if (contact is null)
            {
                var normFirst = lead.FirstName.Trim().ToLowerInvariant();
                var normLast = lead.LastName.Trim().ToLowerInvariant();
                contact = await _dbContext.Contacts
                    .FirstOrDefaultAsync(c => c.AccountId == account.AccountId &&
                                              c.FirstName.ToLower() == normFirst &&
                                              c.LastName.ToLower() == normLast, ct);
            }

            if (contact is not null)
            {
                reusedContact = true;
            }
            else
            {
                contact = new Contact
                {
                    FirstName = lead.FirstName,
                    LastName = lead.LastName,
                    Email = lead.Email,
                    Phone = lead.Phone,
                    AccountId = account.AccountId
                };
                _dbContext.Contacts.Add(contact);
            }

            // 3. Create Opportunity
            var opportunityName = NullIfWhiteSpace(request.OpportunityName)
                ?? $"{account.AccountName} - {lead.FirstName} {lead.LastName}".Trim();

            var opportunity = new Opportunity
            {
                Name = opportunityName,
                AccountId = account.AccountId,
                PrimaryContactId = contact.ContactId,
                EstimatedRevenue = request.EstimatedRevenue ?? lead.EstimatedBudget,
                Probability = 25,
                ExpectedCloseDate = request.ExpectedCloseDate?.ToUniversalTime() ?? DateTime.UtcNow.AddDays(30),
                SalesStage = OpportunityStage.Qualify,
                Status = OpportunityStatus.Open,
                Description = NullIfWhiteSpace(request.Description) ?? $"Originated from Lead ({lead.LeadSource})."
            };
            _dbContext.Opportunities.Add(opportunity);
            _dbContext.OpportunityStageHistories.Add(new OpportunityStageHistory
            {
                OpportunityId = opportunity.OpportunityId,
                FromStage = null,
                ToStage = opportunity.SalesStage,
                FromStatus = null,
                ToStatus = opportunity.Status,
                Probability = opportunity.Probability,
                EstimatedRevenue = opportunity.EstimatedRevenue,
                Reason = $"Created via qualification of Lead {lead.FirstName} {lead.LastName}".Trim(),
                ChangedAt = DateTime.UtcNow
            });

            // 4. Link all records & mark Lead Qualified
            lead.Status = LeadStatus.Qualified;
            lead.QualifiedAt = DateTime.UtcNow;
            lead.QualifiedAccountId = account.AccountId;
            lead.QualifiedContactId = contact.ContactId;
            lead.QualifiedOpportunityId = opportunity.OpportunityId;

            await _dbContext.SaveChangesAsync(ct);

            _logger.LogInformation(
                "Lead {LeadId} qualified -> Account {AccountId} (Reused={ReusedAcc}), Contact {ContactId} (Reused={ReusedCon}), Opportunity {OpportunityId}",
                lead.LeadId, account.AccountId, reusedAccount, contact.ContactId, reusedContact, opportunity.OpportunityId);

            return new QualifyLeadResultDto(
                lead.LeadId,
                account.AccountId,
                account.AccountName,
                reusedAccount,
                contact.ContactId,
                $"{contact.FirstName} {contact.LastName}".Trim(),
                reusedContact,
                opportunity.OpportunityId,
                opportunity.Name);
        }, cancellationToken);
    }

    public async Task<LeadDto> DisqualifyAsync(Guid id, DisqualifyLeadRequestDto request, CancellationToken cancellationToken = default)
    {
        var lead = await _dbContext.Leads.FirstOrDefaultAsync(l => l.LeadId == id, cancellationToken)
            ?? throw new NotFoundException(nameof(Lead), id);

        if (lead.Status == LeadStatus.Qualified)
            throw new BusinessRuleException("Qualified leads cannot be disqualified.");

        if (string.IsNullOrWhiteSpace(request.Reason))
            throw new BusinessRuleException("Disqualification reason is required.");

        lead.Status = LeadStatus.Disqualified;
        lead.DisqualificationReason = request.Reason.Trim();

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Lead {LeadId} disqualified", lead.LeadId);
        return await GetByIdAsync(lead.LeadId, cancellationToken);
    }

    private static LeadDto MapToDto(Lead l) => new(
        l.LeadId,
        l.FirstName,
        l.LastName,
        $"{l.FirstName} {l.LastName}".Trim(),
        l.CompanyName,
        l.Email,
        l.Phone,
        l.Website,
        l.Industry,
        l.LeadSource,
        l.EstimatedBudget,
        l.Rating,
        l.Status,
        l.DisqualificationReason,
        l.QualifiedAt,
        l.QualifiedAccountId,
        l.QualifiedAccount?.AccountName,
        l.QualifiedContactId,
        l.QualifiedContact is null ? null : $"{l.QualifiedContact.FirstName} {l.QualifiedContact.LastName}".Trim(),
        l.QualifiedOpportunityId,
        l.QualifiedOpportunity?.Name,
        l.CreatedAt,
        l.ModifiedAt);

    private static string? NormalizeEmail(string? email) =>
        string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();

    private static string NormalizeDigits(string? phone) =>
        string.IsNullOrWhiteSpace(phone) ? string.Empty : new string(phone.Where(char.IsDigit).ToArray());

    private static string? NullIfWhiteSpace(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
