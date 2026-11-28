using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ContactsController : ControllerBase
{
    private readonly IContactService _contactService;

    public ContactsController(IContactService contactService)
    {
        _contactService = contactService;
    }

    [HttpGet]
    [ProducesResponseType(typeof(PagedResultDto<ContactDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<PagedResultDto<ContactDto>>> GetAll(
        [FromQuery] ContactListQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _contactService.GetPagedAsync(query, cancellationToken));

    [HttpGet("stats")]
    [ProducesResponseType(typeof(ContactStatsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ContactStatsDto>> GetStats(CancellationToken cancellationToken) =>
        Ok(await _contactService.GetStatsAsync(cancellationToken));

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ContactDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ContactDetailDto>> GetById(Guid id, CancellationToken cancellationToken) =>
        Ok(await _contactService.GetByIdAsync(id, cancellationToken));

    [HttpPost]
    [ProducesResponseType(typeof(ContactDetailDto), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ContactDetailDto>> Create([FromBody] SaveContactRequestDto request, CancellationToken cancellationToken)
    {
        var created = await _contactService.CreateAsync(request, cancellationToken);
        return CreatedAtAction(nameof(GetById), new { id = created.ContactId }, created);
    }

    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(ContactDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<ActionResult<ContactDetailDto>> Update(Guid id, [FromBody] SaveContactRequestDto request, CancellationToken cancellationToken) =>
        Ok(await _contactService.UpdateAsync(id, request, cancellationToken));

    [HttpPatch("{id:guid}/toggle-active")]
    [ProducesResponseType(typeof(ContactDetailDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ContactDetailDto>> ToggleActive(Guid id, CancellationToken cancellationToken) =>
        Ok(await _contactService.ToggleActiveAsync(id, cancellationToken));

    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status422UnprocessableEntity)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await _contactService.DeleteAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/activities")]
    [ProducesResponseType(typeof(RelatedActivityItemDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status404NotFound)]
    public async Task<ActionResult<RelatedActivityItemDto>> LogActivity(
        Guid id,
        [FromBody] LogRelatedActivityRequestDto request,
        CancellationToken cancellationToken) =>
        Ok(await _contactService.LogActivityAsync(id, request, cancellationToken));
}
