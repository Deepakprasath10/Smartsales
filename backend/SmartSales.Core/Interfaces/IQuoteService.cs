using SmartSales.Core.DTOs;

namespace SmartSales.Core.Interfaces;

public interface IQuoteService
{
    Task<PagedResultDto<QuoteSummaryDto>> GetPagedAsync(QuoteListQueryDto query, CancellationToken cancellationToken = default);
    Task<QuoteStatsDto> GetStatsAsync(CancellationToken cancellationToken = default);
    Task<QuoteDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<QuoteDetailDto> CreateAsync(SaveQuoteRequestDto request, CancellationToken cancellationToken = default);
    Task<QuoteDetailDto> UpdateAsync(Guid id, SaveQuoteRequestDto request, CancellationToken cancellationToken = default);
    Task<QuoteDetailDto> AddDetailAsync(Guid quoteId, SaveQuoteLineRequestDto request, CancellationToken cancellationToken = default);
    Task<QuoteDetailDto> UpdateDetailAsync(Guid quoteId, Guid detailId, SaveQuoteLineRequestDto request, CancellationToken cancellationToken = default);
    Task<QuoteDetailDto> DeleteDetailAsync(Guid quoteId, Guid detailId, CancellationToken cancellationToken = default);
    Task<QuoteDetailDto> ActivateAsync(Guid id, CancellationToken cancellationToken = default);
    Task<QuoteDetailDto> AcceptAsync(Guid id, CancellationToken cancellationToken = default);
    Task<QuoteDetailDto> RejectAsync(Guid id, QuoteStatusReasonRequestDto request, CancellationToken cancellationToken = default);
    Task<QuoteDetailDto> ExpireAsync(Guid id, CancellationToken cancellationToken = default);
    Task<QuoteDetailDto> CancelAsync(Guid id, QuoteStatusReasonRequestDto request, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
    Task<(byte[] Content, string FileName)> GeneratePdfAsync(Guid id, CancellationToken cancellationToken = default);
}
