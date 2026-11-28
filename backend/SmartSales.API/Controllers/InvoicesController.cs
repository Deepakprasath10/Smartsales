using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class InvoicesController : ControllerBase
{
    private readonly IInvoiceService _invoiceService;

    public InvoicesController(IInvoiceService invoiceService)
    {
        _invoiceService = invoiceService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<InvoiceSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<InvoiceSummaryDto>>> GetAll(
        [FromQuery] InvoiceListQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _invoiceService.GetPagedAsync(query, cancellationToken));

    [HttpGet("stats")]
    [ProducesResponseType(typeof(InvoiceStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<InvoiceStatsDto>> GetStats(CancellationToken cancellationToken) =>
        Ok(await _invoiceService.GetStatsAsync(cancellationToken));

    [HttpGet("eligible-orders")]
    [ProducesResponseType(typeof(IReadOnlyList<EligibleOrderForInvoiceDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<EligibleOrderForInvoiceDto>>> GetEligibleOrders(
        CancellationToken cancellationToken) =>
        Ok(await _invoiceService.GetEligibleOrdersAsync(cancellationToken));

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(InvoiceDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<InvoiceDetailDto>> GetById(Guid id, CancellationToken cancellationToken) =>
        Ok(await _invoiceService.GetByIdAsync(id, cancellationToken));

    [HttpPost("from-order")]
    [ProducesResponseType(typeof(InvoiceDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<InvoiceDetailDto>> CreateFromOrder(
        [FromBody] CreateInvoiceFromOrderRequestDto request,
        CancellationToken cancellationToken)
    {
        var created = await _invoiceService.CreateFromOrderAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.InvoiceId }, created);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(InvoiceDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<InvoiceDetailDto>> UpdateDraft(
        Guid id,
        [FromBody] UpdateInvoiceDraftRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _invoiceService.UpdateDraftAsync(id, request, cancellationToken));

    [HttpPost("{id:guid}/issue")]
    [ProducesResponseType(typeof(InvoiceDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<InvoiceDetailDto>> Issue(Guid id, CancellationToken cancellationToken) =>
        Ok(await _invoiceService.IssueAsync(id, cancellationToken));

    [HttpPost("{id:guid}/payments")]
    [ProducesResponseType(typeof(InvoiceDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<InvoiceDetailDto>> RecordPayment(
        Guid id,
        [FromBody] RecordInvoicePaymentRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _invoiceService.RecordPaymentAsync(id, request, cancellationToken));

    [HttpPost("{id:guid}/mark-overdue")]
    [ProducesResponseType(typeof(InvoiceDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<InvoiceDetailDto>> MarkOverdue(Guid id, CancellationToken cancellationToken) =>
        Ok(await _invoiceService.MarkOverdueAsync(id, cancellationToken));

    [HttpPost("{id:guid}/cancel")]
    [ProducesResponseType(typeof(InvoiceDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<InvoiceDetailDto>> Cancel(Guid id, CancellationToken cancellationToken) =>
        Ok(await _invoiceService.CancelAsync(id, cancellationToken));

    [HttpGet("{id:guid}/pdf")]
    [Produces("application/pdf")]
    public async Task<IActionResult> DownloadPdf(Guid id, CancellationToken cancellationToken)
    {
        var (bytes, fileName) = await _invoiceService.GeneratePdfAsync(id, cancellationToken);
        return File(bytes, "application/pdf", fileName);
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _invoiceService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
