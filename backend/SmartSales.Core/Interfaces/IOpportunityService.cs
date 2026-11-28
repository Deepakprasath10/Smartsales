using SmartSales.Core.DTOs;

namespace SmartSales.Core.Interfaces;

public interface IOpportunityService
{
    Task<PagedResultDto<OpportunitySummaryDto>> GetPagedAsync(OpportunityListQueryDto query, CancellationToken cancellationToken = default);
    Task<OpportunityStatsDto> GetStatsAsync(CancellationToken cancellationToken = default);
    Task<OpportunityDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<OpportunityDetailDto> CreateAsync(SaveOpportunityRequestDto request, CancellationToken cancellationToken = default);
    Task<OpportunityDetailDto> UpdateAsync(Guid id, SaveOpportunityRequestDto request, CancellationToken cancellationToken = default);
    Task<OpportunityDetailDto> ChangeStageAsync(Guid id, ChangeOpportunityStageRequestDto request, CancellationToken cancellationToken = default);
    Task<OpportunityDetailDto> WinAsync(Guid id, WinOpportunityRequestDto request, CancellationToken cancellationToken = default);
    Task<OpportunityDetailDto> LoseAsync(Guid id, LoseOpportunityRequestDto request, CancellationToken cancellationToken = default);
    Task<OpportunityDetailDto> ReopenAsync(Guid id, ReopenOpportunityRequestDto request, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<RelatedActivityItemDto> LogActivityAsync(Guid opportunityId, LogRelatedActivityRequestDto request, CancellationToken cancellationToken = default);
}
