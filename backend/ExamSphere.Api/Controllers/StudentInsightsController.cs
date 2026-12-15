using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.DTOs.Student;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api/student")]
[Authorize(Roles = "Student")]
public class StudentInsightsController : ControllerBase
{
    private readonly IStudentInsightsService _insightsService;

    public StudentInsightsController(IStudentInsightsService insightsService)
    {
        _insightsService = insightsService;
    }

    [HttpGet("dashboard")]
    public async Task<ActionResult<StudentDashboardDto>> GetDashboard(CancellationToken ct)
    {
        return Ok(await _insightsService.GetDashboardAsync(User.GetUserId(), ct));
    }

    [HttpGet("analytics")]
    public async Task<ActionResult<StudentAnalyticsDto>> GetAnalytics(CancellationToken ct)
    {
        return Ok(await _insightsService.GetAnalyticsAsync(User.GetUserId(), ct));
    }

    [HttpGet("subjects")]
    public async Task<ActionResult<IReadOnlyList<StudentSubjectSummaryDto>>> GetSubjects(CancellationToken ct)
    {
        return Ok(await _insightsService.GetSubjectsAsync(User.GetUserId(), ct));
    }

    [HttpGet("schedule")]
    public async Task<ActionResult<IReadOnlyList<StudentExamListItemDto>>> GetSchedule(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken ct)
    {
        return Ok(await _insightsService.GetScheduleAsync(User.GetUserId(), from, to, ct));
    }
}
