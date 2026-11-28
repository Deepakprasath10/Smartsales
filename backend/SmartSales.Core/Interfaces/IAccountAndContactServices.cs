using SmartSales.Core.DTOs;

namespace SmartSales.Core.Interfaces;

public interface IAccountService
{
    Task<PagedResultDto<AccountSummaryDto>> GetPagedAsync(AccountListQueryDto query, CancellationToken cancellationToken = default);
    Task<AccountStatsDto> GetStatsAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<string>> GetIndustriesAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AccountOptionDto>> GetOptionsAsync(bool activeOnly = true, CancellationToken cancellationToken = default);
    Task<AccountDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<AccountDetailDto> CreateAsync(SaveAccountRequestDto request, CancellationToken cancellationToken = default);
    Task<AccountDetailDto> UpdateAsync(Guid id, SaveAccountRequestDto request, CancellationToken cancellationToken = default);
    Task<AccountDetailDto> ToggleActiveAsync(Guid id, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<RelatedActivityItemDto> LogActivityAsync(Guid accountId, LogRelatedActivityRequestDto request, CancellationToken cancellationToken = default);
}

public interface IContactService
{
    Task<PagedResultDto<ContactDto>> GetPagedAsync(ContactListQueryDto query, CancellationToken cancellationToken = default);
    Task<ContactStatsDto> GetStatsAsync(CancellationToken cancellationToken = default);
    Task<ContactDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ContactDetailDto> CreateAsync(SaveContactRequestDto request, CancellationToken cancellationToken = default);
    Task<ContactDetailDto> UpdateAsync(Guid id, SaveContactRequestDto request, CancellationToken cancellationToken = default);
    Task<ContactDetailDto> ToggleActiveAsync(Guid id, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<RelatedActivityItemDto> LogActivityAsync(Guid contactId, LogRelatedActivityRequestDto request, CancellationToken cancellationToken = default);
}
