using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class OpportunitiesController : ControllerBase
{
    private readonly IOpportunityService _opportunityService;

    public OpportunitiesController(IOpportunityService opportunityService)
    {
        _opportunityService = opportunityService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<OpportunitySummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<OpportunitySummaryDto>>> GetAll(
        [FromQuery] OpportunityListQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _opportunityService.GetPagedAsync(query, cancellationToken));

    [HttpGet("stats")]
    [ProducesResponseType(typeof(OpportunityStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<OpportunityStatsDto>> GetStats(CancellationToken cancellationToken) =>
        Ok(await _opportunityService.GetStatsAsync(cancellationToken));

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(OpportunityDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<OpportunityDetailDto>> GetById(Guid id, CancellationToken cancellationToken) =>
        Ok(await _opportunityService.GetByIdAsync(id, cancellationToken));

    [HttpPost]
    [ProducesResponseType(typeof(OpportunityDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<OpportunityDetailDto>> Create(
        [FromBody] SaveOpportunityRequestDto request,
        CancellationToken cancellationToken)
    {
        var created = await _opportunityService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.OpportunityId }, created);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(OpportunityDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<OpportunityDetailDto>> Update(
        Guid id,
        [FromBody] SaveOpportunityRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _opportunityService.UpdateAsync(id, request, cancellationToken));

    [HttpPatch("{id:guid}/stage")]
    [ProducesResponseType(typeof(OpportunityDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<OpportunityDetailDto>> ChangeStage(
        Guid id,
        [FromBody] ChangeOpportunityStageRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _opportunityService.ChangeStageAsync(id, request, cancellationToken));

    [HttpPost("{id:guid}/win")]
    [ProducesResponseType(typeof(OpportunityDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<OpportunityDetailDto>> Win(
        Guid id,
        [FromBody] WinOpportunityRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _opportunityService.WinAsync(id, request, cancellationToken));

    [HttpPost("{id:guid}/lose")]
    [ProducesResponseType(typeof(OpportunityDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<OpportunityDetailDto>> Lose(
        Guid id,
        [FromBody] LoseOpportunityRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _opportunityService.LoseAsync(id, request, cancellationToken));

    [HttpPost("{id:guid}/reopen")]
    [ProducesResponseType(typeof(OpportunityDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<OpportunityDetailDto>> Reopen(
        Guid id,
        [FromBody] ReopenOpportunityRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _opportunityService.ReopenAsync(id, request, cancellationToken));

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _opportunityService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/activities")]
    [ProducesResponseType(typeof(RelatedActivityItemDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<RelatedActivityItemDto>> LogActivity(
        Guid id,
        [FromBody] LogRelatedActivityRequestDto request,
        CancellationToken cancellationToken) =>
        StatusCode(StatusCodes.Status201Created, await _opportunityService.LogActivityAsync(id, request, cancellationToken));
}
