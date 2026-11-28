using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.API.Controllers;

[ApiController]
[Route("api/price-lists")]
[Authorize]
public class PriceListsController : ControllerBase
{
    private readonly IPriceListService _priceListService;

    public PriceListsController(IPriceListService priceListService)
    {
        _priceListService = priceListService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<PriceListSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<PriceListSummaryDto>>> GetAll(
        [FromQuery] PriceListListQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _priceListService.GetPagedAsync(query, cancellationToken));

    [HttpGet("stats")]
    [ProducesResponseType(typeof(PriceListStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<PriceListStatsDto>> GetStats(CancellationToken cancellationToken) =>
        Ok(await _priceListService.GetStatsAsync(cancellationToken));

    [HttpGet("currencies")]
    [ProducesResponseType(typeof(IReadOnlyList<CurrencyOptionDto>), StatusCodes.Status200OK)]
    public ActionResult<IReadOnlyList<CurrencyOptionDto>> GetCurrencies() =>
        Ok(_priceListService.GetSupportedCurrencies());

    [HttpGet("applicable")]
    [ProducesResponseType(typeof(IReadOnlyList<ApplicablePriceListDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ApplicablePriceListDto>>> GetApplicable(
        [FromQuery] string? currency,
        CancellationToken cancellationToken) =>
        Ok(await _priceListService.GetApplicableForQuotesAsync(currency, cancellationToken));

    [HttpGet("{id:guid}/applicable-items")]
    [ProducesResponseType(typeof(IReadOnlyList<PriceListItemDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<IReadOnlyList<PriceListItemDto>>> GetApplicableItems(
        Guid id,
        CancellationToken cancellationToken) =>
        Ok(await _priceListService.GetApplicableItemsAsync(id, cancellationToken));

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(PriceListDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PriceListDetailDto>> GetById(Guid id, CancellationToken cancellationToken) =>
        Ok(await _priceListService.GetByIdAsync(id, cancellationToken));

    [HttpPost]
    [ProducesResponseType(typeof(PriceListDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<PriceListDetailDto>> Create(
        [FromBody] SavePriceListRequestDto request,
        CancellationToken cancellationToken)
    {
        var created = await _priceListService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.PriceListId }, created);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(PriceListDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<PriceListDetailDto>> Update(
        Guid id,
        [FromBody] SavePriceListRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _priceListService.UpdateAsync(id, request, cancellationToken));

    [HttpPatch("{id:guid}/toggle-active")]
    [ProducesResponseType(typeof(PriceListDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<PriceListDetailDto>> ToggleActive(Guid id, CancellationToken cancellationToken) =>
        Ok(await _priceListService.ToggleActiveAsync(id, cancellationToken));

    [HttpPost("{id:guid}/items")]
    [ProducesResponseType(typeof(PriceListItemDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<PriceListItemDto>> AddItem(
        Guid id,
        [FromBody] AddPriceListItemRequestDto request,
        CancellationToken cancellationToken) =>
        StatusCode(StatusCodes.Status201Created, await _priceListService.AddItemAsync(id, request, cancellationToken));

    [HttpPut("{id:guid}/items/{itemId:guid}")]
    [ProducesResponseType(typeof(PriceListItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<PriceListItemDto>> UpdateItemPrice(
        Guid id,
        Guid itemId,
        [FromBody] UpdatePriceListItemRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _priceListService.UpdateItemPriceAsync(id, itemId, request, cancellationToken));

    [HttpDelete("{id:guid}/items/{itemId:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RemoveItem(Guid id, Guid itemId, CancellationToken cancellationToken)
    {
        await _priceListService.RemoveItemAsync(id, itemId, cancellationToken);
        return NoContent();
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _priceListService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
