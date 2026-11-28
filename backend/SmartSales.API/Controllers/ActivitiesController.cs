using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartSales.Core.DTOs;
using SmartSales.Core.Enums;
using SmartSales.Core.Interfaces;

namespace SmartSales.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ActivitiesController : ControllerBase
{
    private readonly IActivityService _activityService;

    public ActivitiesController(IActivityService activityService)
    {
        _activityService = activityService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<ActivityDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<ActivityDto>>> GetAll(
        [FromQuery] ActivityListQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _activityService.GetPagedAsync(query, cancellationToken));

    [HttpGet("overview")]
    [ProducesResponseType(typeof(ActivityOverviewDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ActivityOverviewDto>> GetOverview(
        [FromQuery] int limit = 6,
        CancellationToken cancellationToken = default) =>
        Ok(await _activityService.GetOverviewAsync(limit, cancellationToken));

    [HttpGet("regarding-options")]
    [ProducesResponseType(typeof(IReadOnlyList<RegardingRecordOptionDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<IReadOnlyList<RegardingRecordOptionDto>>> GetRegardingOptions(
        [FromQuery] RegardingEntityType entityType,
        CancellationToken cancellationToken) =>
        Ok(await _activityService.GetRegardingOptionsAsync(entityType, cancellationToken));

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ActivityDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ActivityDto>> GetById(Guid id, CancellationToken cancellationToken) =>
        Ok(await _activityService.GetByIdAsync(id, cancellationToken));

    [HttpPost]
    [ProducesResponseType(typeof(ActivityDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ActivityDto>> Create(
        [FromBody] SaveActivityRequestDto request,
        CancellationToken cancellationToken)
    {
        var created = await _activityService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.ActivityId }, created);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(ActivityDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ActivityDto>> Update(
        Guid id,
        [FromBody] SaveActivityRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _activityService.UpdateAsync(id, request, cancellationToken));

    [HttpPatch("{id:guid}/status")]
    [ProducesResponseType(typeof(ActivityDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ActivityDto>> UpdateStatus(
        Guid id,
        [FromBody] UpdateActivityStatusRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _activityService.UpdateStatusAsync(id, request.Status, cancellationToken));

    [HttpPost("{id:guid}/complete")]
    [ProducesResponseType(typeof(ActivityDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ActivityDto>> Complete(
        Guid id,
        [FromBody] CompleteActivityRequestDto? request,
        CancellationToken cancellationToken) =>
        Ok(await _activityService.CompleteAsync(id, request ?? new CompleteActivityRequestDto(), cancellationToken));

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _activityService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }
}
