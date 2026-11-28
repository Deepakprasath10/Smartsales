using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AccountsController : ControllerBase
{
    private readonly IAccountService _accountService;

    public AccountsController(IAccountService accountService)
    {
        _accountService = accountService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<AccountSummaryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<AccountSummaryDto>>> GetAll(
        [FromQuery] AccountListQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _accountService.GetPagedAsync(query, cancellationToken));

    [HttpGet("stats")]
    [ProducesResponseType(typeof(AccountStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AccountStatsDto>> GetStats(CancellationToken cancellationToken) =>
        Ok(await _accountService.GetStatsAsync(cancellationToken));

    [HttpGet("industries")]
    [ProducesResponseType(typeof(IReadOnlyList<string>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<string>>> GetIndustries(CancellationToken cancellationToken) =>
        Ok(await _accountService.GetIndustriesAsync(cancellationToken));

    [HttpGet("options")]
    [ProducesResponseType(typeof(IReadOnlyList<AccountOptionDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AccountOptionDto>>> GetOptions(
        [FromQuery] bool activeOnly = true,
        CancellationToken cancellationToken = default) =>
        Ok(await _accountService.GetOptionsAsync(activeOnly, cancellationToken));

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(AccountDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AccountDetailDto>> GetById(Guid id, CancellationToken cancellationToken) =>
        Ok(await _accountService.GetByIdAsync(id, cancellationToken));

    [HttpPost]
    [ProducesResponseType(typeof(AccountDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AccountDetailDto>> Create([FromBody] SaveAccountRequestDto request, CancellationToken cancellationToken)
    {
        var created = await _accountService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.AccountId }, created);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(AccountDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AccountDetailDto>> Update(Guid id, [FromBody] SaveAccountRequestDto request, CancellationToken cancellationToken) =>
        Ok(await _accountService.UpdateAsync(id, request, cancellationToken));

    [HttpPatch("{id:guid}/toggle-active")]
    [ProducesResponseType(typeof(AccountDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<AccountDetailDto>> ToggleActive(Guid id, CancellationToken cancellationToken) =>
        Ok(await _accountService.ToggleActiveAsync(id, cancellationToken));

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _accountService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/activities")]
    [ProducesResponseType(typeof(RelatedActivityItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<RelatedActivityItemDto>> LogActivity(
        Guid id,
        [FromBody] LogRelatedActivityRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _accountService.LogActivityAsync(id, request, cancellationToken));
}
