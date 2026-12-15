using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Monitoring;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api/monitoring")]
public class MonitoringController : ControllerBase
{
    private readonly IProctoringService _proctoringService;
    private readonly IStaffReportsService _reportsService;

    public MonitoringController(IProctoringService proctoringService, IStaffReportsService reportsService)
    {
        _proctoringService = proctoringService;
        _reportsService = reportsService;
    }

    [HttpPost("events")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<ProctoringActionResponse>> RecordEvent(
        [FromBody] MonitoringEventRequest request,
        CancellationToken ct)
    {
        var result = await _proctoringService.RecordEventAsync(request, User.GetUserId(), ct);
        return Ok(result);
    }

    [HttpPost("heartbeat")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<ProctoringActionResponse>> RecordHeartbeat(
        [FromBody] HeartbeatRequest request,
        CancellationToken ct)
    {
        var result = await _proctoringService.RecordHeartbeatAsync(request, User.GetUserId(), ct);
        return Ok(result);
    }

    [HttpGet("exams/{examId:guid}/logs")]
    [Authorize(Roles = "Administrator,Examiner")]
    public async Task<ActionResult<PagedResult<ActivityLogDto>>> GetExamLogs(
        Guid examId,
        [FromQuery] ActivityLogQueryParams query,
        CancellationToken ct)
    {
        var result = await _proctoringService.GetExamLogsAsync(examId, query, User.GetUserId(), User.GetRole(), ct);
        return Ok(result);
    }

    [HttpGet("attempts/{attemptId:guid}/logs")]
    [Authorize(Roles = "Administrator,Examiner")]
    public async Task<ActionResult<IReadOnlyList<ActivityLogDto>>> GetAttemptLogs(
        Guid attemptId,
        CancellationToken ct)
    {
        var logs = await _proctoringService.GetAttemptLogsAsync(attemptId, User.GetUserId(), User.GetRole(), ct);
        return Ok(logs);
    }

    [HttpGet("exams/{examId:guid}/summary")]
    [Authorize(Roles = "Administrator,Examiner")]
    public async Task<ActionResult<IReadOnlyList<ExamMonitoringSummaryDto>>> GetExamSummary(
        Guid examId,
        CancellationToken ct)
    {
        var summary = await _proctoringService.GetExamSummaryAsync(examId, User.GetUserId(), User.GetRole(), ct);
        return Ok(summary);
    }

    [HttpGet("live")]
    [Authorize(Roles = "Administrator,Examiner")]
    public async Task<IActionResult> GetLiveAttempts(CancellationToken ct)
    {
        var live = await _reportsService.GetLiveAttemptsAsync(User.GetUserId(), User.GetRole(), ct);
        return Ok(live);
    }
}
