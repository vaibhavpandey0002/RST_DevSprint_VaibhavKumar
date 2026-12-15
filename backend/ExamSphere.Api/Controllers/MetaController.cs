using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api")]
public class MetaController : ControllerBase
{
    private readonly TimeProvider _timeProvider;
    private readonly IConfiguration _configuration;

    public MetaController(TimeProvider timeProvider, IConfiguration configuration)
    {
        _timeProvider = timeProvider;
        _configuration = configuration;
    }

    [HttpGet("health")]
    public IActionResult Health()
    {
        return Ok(new
        {
            status = "Healthy",
            serverNowUtc = _timeProvider.GetUtcNow().UtcDateTime
        });
    }

    [HttpGet("time")]
    public IActionResult GetTime()
    {
        return Ok(new
        {
            serverNowUtc = _timeProvider.GetUtcNow().UtcDateTime
        });
    }

    [HttpGet("config")]
    public IActionResult GetConfig()
    {
        return Ok(new
        {
            displayTimezone = _configuration["App:DisplayTimezone"] ?? "Asia/Kolkata",
            appVersion = _configuration["App:Version"] ?? "1.0.0"
        });
    }
}
