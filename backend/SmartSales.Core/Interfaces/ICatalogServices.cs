using SmartSales.Core.DTOs;

namespace SmartSales.Core.Interfaces;

public interface IProductService
{
    Task<PagedResultDto<ProductSummaryDto>> GetPagedAsync(ProductListQueryDto query, CancellationToken cancellationToken = default);
    Task<ProductStatsDto> GetStatsAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<string>> GetUnitsAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ProductOptionDto>> GetActiveOptionsAsync(CancellationToken cancellationToken = default);
    Task<ProductDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<ProductDetailDto> CreateAsync(SaveProductRequestDto request, CancellationToken cancellationToken = default);
    Task<ProductDetailDto> UpdateAsync(Guid id, SaveProductRequestDto request, CancellationToken cancellationToken = default);
    Task<ProductDetailDto> ToggleActiveAsync(Guid id, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
}

public interface IPriceListService
{
    Task<PagedResultDto<PriceListSummaryDto>> GetPagedAsync(PriceListListQueryDto query, CancellationToken cancellationToken = default);
    Task<PriceListStatsDto> GetStatsAsync(CancellationToken cancellationToken = default);
    IReadOnlyList<CurrencyOptionDto> GetSupportedCurrencies();
    Task<IReadOnlyList<ApplicablePriceListDto>> GetApplicableForQuotesAsync(string? currency = null, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<PriceListItemDto>> GetApplicableItemsAsync(Guid priceListId, CancellationToken cancellationToken = default);
    Task<PriceListDetailDto> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<PriceListDetailDto> CreateAsync(SavePriceListRequestDto request, CancellationToken cancellationToken = default);
    Task<PriceListDetailDto> UpdateAsync(Guid id, SavePriceListRequestDto request, CancellationToken cancellationToken = default);
    Task<PriceListDetailDto> ToggleActiveAsync(Guid id, CancellationToken cancellationToken = default);
    Task<PriceListItemDto> AddItemAsync(Guid priceListId, AddPriceListItemRequestDto request, CancellationToken cancellationToken = default);
    Task<PriceListItemDto> UpdateItemPriceAsync(Guid priceListId, Guid itemId, UpdatePriceListItemRequestDto request, CancellationToken cancellationToken = default);
    Task RemoveItemAsync(Guid priceListId, Guid itemId, CancellationToken cancellationToken = default);
    Task DeleteAsync(Guid id, CancellationToken cancellationToken = default);
}
