using SmartSales.Core.DTOs;

namespace SmartSales.Core.Interfaces;

public interface ILeadService
{
    Task<PagedResultDto<LeadDto>> GetPagedAsync(LeadListQueryDto query, CancellationToken cancellationToken = default);
    Task<LeadSummaryDto> GetSummaryAsync(CancellationToken cancellationToken = default);
    Task<LeadDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<DuplicateLeadMatchDto>> FindPotentialDuplicatesAsync(
        string? email,
        string? phone,
        string? firstName,
        string? lastName,
        string? companyName,
        Guid? excludeLeadId = null,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AccountOptionDto>> GetAccountOptionsAsync(CancellationToken cancellationToken = default);
    Task<LeadDto> CreateAsync(SaveLeadRequestDto request, CancellationToken cancellationToken = default);
    Task<LeadDto> UpdateAsync(Guid id, SaveLeadRequestDto request, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<QualifyLeadResultDto> QualifyAsync(Guid id, QualifyLeadRequestDto request, CancellationToken cancellationToken = default);
    Task<LeadDto> DisqualifyAsync(Guid id, DisqualifyLeadRequestDto request, CancellationToken cancellationToken = default);
}
