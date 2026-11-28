using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class OrdersController : ControllerBase
{
    private readonly ISalesOrderService _orderService;

    public OrdersController(ISalesOrderService orderService)
    {
        _orderService = orderService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<SalesOrderSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<SalesOrderSummaryDto>>> GetAll(
        [FromQuery] SalesOrderListQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _orderService.GetPagedAsync(query, cancellationToken));

    [HttpGet("stats")]
    [ProducesResponseType(typeof(SalesOrderStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SalesOrderStatsDto>> GetStats(CancellationToken cancellationToken) =>
        Ok(await _orderService.GetStatsAsync(cancellationToken));

    [HttpGet("accepted-quotes")]
    [ProducesResponseType(typeof(IReadOnlyList<EligibleQuoteForOrderDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<EligibleQuoteForOrderDto>>> GetAcceptedQuotes(CancellationToken cancellationToken) =>
        Ok(await _orderService.GetAcceptedQuotesForOrderAsync(cancellationToken));

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(SalesOrderDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SalesOrderDetailDto>> GetById(Guid id, CancellationToken cancellationToken) =>
        Ok(await _orderService.GetByIdAsync(id, cancellationToken));

    [HttpPost("from-quote")]
    [ProducesResponseType(typeof(SalesOrderDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<SalesOrderDetailDto>> CreateFromQuote(
        [FromBody] CreateOrderFromQuoteRequestDto request,
        CancellationToken cancellationToken)
    {
        var created = await _orderService.CreateFromQuoteAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.SalesOrderId }, created);
    }

    [HttpPost("{id:guid}/confirm")]
    [ProducesResponseType(typeof(SalesOrderDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<SalesOrderDetailDto>> Confirm(Guid id, CancellationToken cancellationToken) =>
        Ok(await _orderService.ConfirmAsync(id, cancellationToken));

    [HttpPost("{id:guid}/fulfill")]
    [ProducesResponseType(typeof(SalesOrderDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<SalesOrderDetailDto>> Fulfill(Guid id, CancellationToken cancellationToken) =>
        Ok(await _orderService.FulfillAsync(id, cancellationToken));

    [HttpPost("{id:guid}/cancel")]
    [ProducesResponseType(typeof(SalesOrderDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<SalesOrderDetailDto>> Cancel(Guid id, CancellationToken cancellationToken) =>
        Ok(await _orderService.CancelAsync(id, cancellationToken));

    [HttpGet("{id:guid}/pdf")]
    [Produces("application/pdf")]
    public async Task<IActionResult> DownloadPdf(Guid id, CancellationToken cancellationToken)
    {
        var (bytes, fileName) = await _orderService.GeneratePdfAsync(id, cancellationToken);
        return File(bytes, "application/pdf", fileName);
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _orderService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
