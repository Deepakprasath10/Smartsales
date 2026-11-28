using SmartSales.Core.DTOs;
using SmartSales.Core.Enums;

namespace SmartSales.Core.Interfaces;

public interface IActivityService
{
    Task<PagedResultDto<ActivityDto>> GetPagedAsync(ActivityListQueryDto query, CancellationToken cancellationToken = default);
    Task<ActivityOverviewDto> GetOverviewAsync(int limit = 6, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<RegardingRecordOptionDto>> GetRegardingOptionsAsync(RegardingEntityType entityType, CancellationToken cancellationToken = default);
    Task<ActivityDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ActivityDto> CreateAsync(SaveActivityRequestDto request, CancellationToken cancellationToken = default);
    Task<ActivityDto> UpdateAsync(Guid id, SaveActivityRequestDto request, CancellationToken cancellationToken = default);
    Task<ActivityDto> UpdateStatusAsync(Guid id, ActivityStatus status, CancellationToken cancellationToken = default);
    Task<ActivityDto> CompleteAsync(Guid id, CompleteActivityRequestDto request, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
}
