using Microsoft.AspNetCore.Mvc;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class HealthController : ControllerBase
{
    private readonly IHealthService _healthService;
    private readonly IHostEnvironment _environment;

    public HealthController(IHealthService healthService, IHostEnvironment environment)
    {
        _healthService = healthService;
        _environment = environment;
    }

    [HttpGet]
    [ProducesResponseType(typeof(HealthCheckResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(HealthCheckResponseDto), StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<HealthCheckResponseDto>> Get(CancellationToken cancellationToken)
    {
        var result = await _healthService.CheckHealthAsync(_environment.EnvironmentName, cancellationToken);
        return result.Status == "Healthy"
            ? Ok(result)
            : StatusCode(StatusCodes.Status503ServiceUnavailable, result);
    }
}
