using System.ComponentModel.DataAnnotations;

namespace SmartSales.Core.DTOs;

public class ProductListQueryDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? Search { get; set; }
    public string? Unit { get; set; }
    public bool? IsActive { get; set; }
    public decimal? MinPrice { get; set; }
    public decimal? MaxPrice { get; set; }
    public string SortBy { get; set; } = "productName";
    public string SortDirection { get; set; } = "asc";

    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize is < 1 or > 200 ? 10 : PageSize;
}

public record ProductSummaryDto(
    Guid ProductId,
    string ProductCode,
    string ProductName,
    string? Description,
    string Unit,
    decimal DefaultPrice,
    bool IsActive,
    int PriceListCount,
    DateTime CreatedAt,
    DateTime ModifiedAt
);

public record ProductPriceListEntryDto(
    Guid PriceListItemId,
    Guid PriceListId,
    string PriceListName,
    string Currency,
    bool IsPriceListActive,
    decimal UnitPrice,
    DateTime ModifiedAt
);

public record ProductDetailDto(
    Guid ProductId,
    string ProductCode,
    string ProductName,
    string? Description,
    string Unit,
    decimal DefaultPrice,
    bool IsActive,
    DateTime CreatedAt,
    DateTime ModifiedAt,
    IReadOnlyList<ProductPriceListEntryDto> PriceLists
);

public record ProductStatsDto(
    int TotalProducts,
    int ActiveProducts,
    int InactiveProducts,
    int PricedEntriesCount
);

public record ProductOptionDto(
    Guid ProductId,
    string ProductCode,
    string ProductName,
    string Unit,
    decimal DefaultPrice
);

public class SaveProductRequestDto
{
    [Required]
    [MaxLength(50)]
    public string ProductCode { get; set; } = string.Empty;

    [Required]
    [MaxLength(200)]
    public string ProductName { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Description { get; set; }

    [Required]
    [MaxLength(50)]
    public string Unit { get; set; } = "Unit";

    [Range(0, 999999999999)]
    public decimal DefaultPrice { get; set; }

    public bool IsActive { get; set; } = true;
}

public class PriceListListQueryDto
{
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 10;
    public string? Search { get; set; }
    public string? Currency { get; set; }
    public bool? IsActive { get; set; }
    public string SortBy { get; set; } = "name";
    public string SortDirection { get; set; } = "asc";

    public int NormalizedPage => Page < 1 ? 1 : Page;
    public int NormalizedPageSize => PageSize is < 1 or > 200 ? 10 : PageSize;
}

public record PriceListSummaryDto(
    Guid PriceListId,
    string Name,
    string Currency,
    bool IsActive,
    int ItemCount,
    int ActiveItemCount,
    DateTime CreatedAt,
    DateTime ModifiedAt
);

public record PriceListItemDto(
    Guid PriceListItemId,
    Guid PriceListId,
    Guid ProductId,
    string ProductCode,
    string ProductName,
    string Unit,
    decimal DefaultPrice,
    decimal UnitPrice,
    bool IsProductActive,
    DateTime ModifiedAt
);

public record PriceListDetailDto(
    Guid PriceListId,
    string Name,
    string Currency,
    bool IsActive,
    DateTime CreatedAt,
    DateTime ModifiedAt,
    IReadOnlyList<PriceListItemDto> Items
);

public record PriceListStatsDto(
    int TotalPriceLists,
    int ActivePriceLists,
    int InactivePriceLists,
    int CurrencyCount
);

public record ApplicablePriceListDto(
    Guid PriceListId,
    string Name,
    string Currency,
    int ApplicableItemCount
);

public record CurrencyOptionDto(
    string Code,
    string Label
);

public class SavePriceListRequestDto
{
    [Required]
    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [RegularExpression(@"^[A-Za-z]{3}$", ErrorMessage = "Currency must be a valid 3-letter ISO currency code (e.g. USD, EUR).")]
    [MaxLength(10)]
    public string Currency { get; set; } = "USD";

    public bool IsActive { get; set; } = true;
}

public class AddPriceListItemRequestDto
{
    [Required]
    public Guid ProductId { get; set; }

    [Range(0, 999999999999)]
    public decimal UnitPrice { get; set; }
}

public class UpdatePriceListItemRequestDto
{
    [Range(0, 999999999999)]
    public decimal UnitPrice { get; set; }
}
