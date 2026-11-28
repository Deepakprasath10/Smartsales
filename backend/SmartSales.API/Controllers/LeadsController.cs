using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class LeadsController : ControllerBase
{
    private readonly ILeadService _leadService;

    public LeadsController(ILeadService leadService)
    {
        _leadService = leadService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<LeadDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<LeadDto>>> GetAll(
        [FromQuery] LeadListQueryDto query,
        CancellationToken cancellationToken)
    {
        return Ok(await _leadService.GetPagedAsync(query, cancellationToken));
    }

    [HttpGet("summary")]
    [ProducesResponseType(typeof(LeadSummaryDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LeadSummaryDto>> GetSummary(CancellationToken cancellationToken)
    {
        return Ok(await _leadService.GetSummaryAsync(cancellationToken));
    }

    [HttpGet("duplicates")]
    [ProducesResponseType(typeof(IReadOnlyList<DuplicateLeadMatchDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<DuplicateLeadMatchDto>>> CheckDuplicates(
        [FromQuery] string? email,
        [FromQuery] string? phone,
        [FromQuery] string? firstName,
        [FromQuery] string? lastName,
        [FromQuery] string? companyName,
        [FromQuery] Guid? excludeLeadId,
        CancellationToken cancellationToken)
    {
        return Ok(await _leadService.FindPotentialDuplicatesAsync(
            email, phone, firstName, lastName, companyName, excludeLeadId, cancellationToken));
    }

    [HttpGet("account-options")]
    [ProducesResponseType(typeof(IReadOnlyList<AccountOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AccountOptionDto>>> GetAccountOptions(CancellationToken cancellationToken)
    {
        return Ok(await _leadService.GetAccountOptionsAsync(cancellationToken));
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(LeadDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<LeadDto>> GetById(Guid id, CancellationToken cancellationToken)
    {
        return Ok(await _leadService.GetByIdAsync(id, cancellationToken));
    }

    [HttpPost]
    [ProducesResponseType(typeof(LeadDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<LeadDto>> Create([FromBody] SaveLeadRequestDto request, CancellationToken cancellationToken)
    {
        var created = await _leadService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.LeadId }, created);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(LeadDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<LeadDto>> Update(Guid id, [FromBody] SaveLeadRequestDto request, CancellationToken cancellationToken)
    {
        return Ok(await _leadService.UpdateAsync(id, request, cancellationToken));
    }

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _leadService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/qualify")]
    [ProducesResponseType(typeof(QualifyLeadResultDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<QualifyLeadResultDto>> Qualify(
        Guid id,
        [FromBody] QualifyLeadRequestDto request,
        CancellationToken cancellationToken)
    {
        return Ok(await _leadService.QualifyAsync(id, request, cancellationToken));
    }

    [HttpPost("{id:guid}/disqualify")]
    [ProducesResponseType(typeof(LeadDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<LeadDto>> Disqualify(
        Guid id,
        [FromBody] DisqualifyLeadRequestDto request,
        CancellationToken cancellationToken)
    {
        return Ok(await _leadService.DisqualifyAsync(id, request, cancellationToken));
    }
}
