using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class QuotesController : ControllerBase
{
    private readonly IQuoteService _quoteService;

    public QuotesController(IQuoteService quoteService)
    {
        _quoteService = quoteService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<QuoteSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<QuoteSummaryDto>>> GetAll(
        [FromQuery] QuoteListQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _quoteService.GetPagedAsync(query, cancellationToken));

    [HttpGet("stats")]
    [ProducesResponseType(typeof(QuoteStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<QuoteStatsDto>> GetStats(CancellationToken cancellationToken) =>
        Ok(await _quoteService.GetStatsAsync(cancellationToken));

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(QuoteDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<QuoteDetailDto>> GetById(Guid id, CancellationToken cancellationToken) =>
        Ok(await _quoteService.GetByIdAsync(id, cancellationToken));

    [HttpPost]
    [ProducesResponseType(typeof(QuoteDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<QuoteDetailDto>> Create(
        [FromBody] SaveQuoteRequestDto request,
        CancellationToken cancellationToken)
    {
        var created = await _quoteService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.QuoteId }, created);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(QuoteDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<QuoteDetailDto>> Update(
        Guid id,
        [FromBody] SaveQuoteRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _quoteService.UpdateAsync(id, request, cancellationToken));

    [HttpPost("{id:guid}/details")]
    [ProducesResponseType(typeof(QuoteDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<QuoteDetailDto>> AddDetail(
        Guid id,
        [FromBody] SaveQuoteLineRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _quoteService.AddDetailAsync(id, request, cancellationToken));

    [HttpPut("{id:guid}/details/{detailId:guid}")]
    [ProducesResponseType(typeof(QuoteDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<QuoteDetailDto>> UpdateDetail(
        Guid id,
        Guid detailId,
        [FromBody] SaveQuoteLineRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _quoteService.UpdateDetailAsync(id, detailId, request, cancellationToken));

    [HttpDelete("{id:guid}/details/{detailId:guid}")]
    [ProducesResponseType(typeof(QuoteDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<QuoteDetailDto>> DeleteDetail(
        Guid id,
        Guid detailId,
        CancellationToken cancellationToken) =>
        Ok(await _quoteService.DeleteDetailAsync(id, detailId, cancellationToken));

    [HttpPost("{id:guid}/activate")]
    [ProducesResponseType(typeof(QuoteDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<QuoteDetailDto>> Activate(Guid id, CancellationToken cancellationToken) =>
        Ok(await _quoteService.ActivateAsync(id, cancellationToken));

    [HttpPost("{id:guid}/accept")]
    [ProducesResponseType(typeof(QuoteDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<QuoteDetailDto>> Accept(Guid id, CancellationToken cancellationToken) =>
        Ok(await _quoteService.AcceptAsync(id, cancellationToken));

    [HttpPost("{id:guid}/reject")]
    [ProducesResponseType(typeof(QuoteDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<QuoteDetailDto>> Reject(
        Guid id,
        [FromBody] QuoteStatusReasonRequestDto? request,
        CancellationToken cancellationToken) =>
        Ok(await _quoteService.RejectAsync(id, request ?? new QuoteStatusReasonRequestDto(), cancellationToken));

    [HttpPost("{id:guid}/expire")]
    [ProducesResponseType(typeof(QuoteDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<QuoteDetailDto>> Expire(Guid id, CancellationToken cancellationToken) =>
        Ok(await _quoteService.ExpireAsync(id, cancellationToken));

    [HttpPost("{id:guid}/cancel")]
    [ProducesResponseType(typeof(QuoteDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<QuoteDetailDto>> Cancel(
        Guid id,
        [FromBody] QuoteStatusReasonRequestDto? request,
        CancellationToken cancellationToken) =>
        Ok(await _quoteService.CancelAsync(id, request ?? new QuoteStatusReasonRequestDto(), cancellationToken));

    [HttpGet("{id:guid}/pdf")]
    [Produces("application/pdf")]
    public async Task<IActionResult> DownloadPdf(Guid id, CancellationToken cancellationToken)
    {
        var (bytes, fileName) = await _quoteService.GeneratePdfAsync(id, cancellationToken);
        return File(bytes, "application/pdf", fileName);
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _quoteService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
