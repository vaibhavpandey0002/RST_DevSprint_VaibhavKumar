using ExamSphere.Api.DTOs.Dashboard;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api/dashboard")]
[Authorize(Roles = "Administrator,Examiner")]
public class DashboardController : ControllerBase
{
    private readonly IDashboardService _dashboardService;

    public DashboardController(IDashboardService dashboardService)
    {
        _dashboardService = dashboardService;
    }

    [HttpGet("summary")]
    public async Task<ActionResult<DashboardSummaryDto>> GetSummary(CancellationToken ct)
    {
        var summary = await _dashboardService.GetSummaryAsync(User.GetUserId(), User.GetRole(), ct);
        return Ok(summary);
    }

    [HttpGet("participation")]
    public async Task<ActionResult<IReadOnlyList<ExamParticipationDto>>> GetParticipation(CancellationToken ct)
    {
        var participation = await _dashboardService.GetParticipationAsync(User.GetUserId(), User.GetRole(), ct);
        return Ok(participation);
    }

    [HttpGet("results-summary")]
    public async Task<ActionResult<IReadOnlyList<ExamResultsSummaryDto>>> GetResultsSummary(CancellationToken ct)
    {
        var results = await _dashboardService.GetResultsSummaryAsync(User.GetUserId(), User.GetRole(), ct);
        return Ok(results);
    }

    [HttpGet("activity")]
    public async Task<ActionResult<IReadOnlyList<StudentActivitySummaryDto>>> GetActivity(CancellationToken ct)
    {
        var activity = await _dashboardService.GetActivityAsync(User.GetUserId(), User.GetRole(), ct);
        return Ok(activity);
    }
}
