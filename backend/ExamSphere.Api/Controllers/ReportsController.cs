using ExamSphere.Api.Helpers;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api/reports")]
[Authorize(Roles = "Administrator,Examiner")]
public class ReportsController : ControllerBase
{
    private readonly IStaffReportsService _reportsService;

    public ReportsController(IStaffReportsService reportsService)
    {
        _reportsService = reportsService;
    }

    [HttpGet("exams/{id:guid}/analytics")]
    public async Task<IActionResult> GetExamAnalytics(Guid id, CancellationToken ct)
    {
        var data = await _reportsService.GetExamAnalyticsAsync(id, User.GetUserId(), User.GetRole(), ct);
        return Ok(data);
    }

    [HttpGet("exams/{id:guid}/export")]
    public async Task<IActionResult> ExportExamResults(Guid id, [FromQuery] string format = "csv", CancellationToken ct = default)
    {
        if (!string.Equals(format, "csv", StringComparison.OrdinalIgnoreCase))
        {
            return BadRequest(new { detail = "Only format=csv is supported." });
        }

        var (content, fileName) = await _reportsService.ExportExamResultsCsvAsync(id, User.GetUserId(), User.GetRole(), ct);
        return File(content, "text/csv; charset=utf-8", fileName);
    }
}
