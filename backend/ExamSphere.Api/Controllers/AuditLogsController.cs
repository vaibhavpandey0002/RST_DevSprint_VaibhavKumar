using ExamSphere.Api.DTOs.Reports;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api/audit-logs")]
[Authorize(Roles = "Administrator")]
public class AuditLogsController : ControllerBase
{
    private readonly IStaffReportsService _reportsService;

    public AuditLogsController(IStaffReportsService reportsService)
    {
        _reportsService = reportsService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAuditLogs([FromQuery] AuditLogQueryParams query, CancellationToken ct)
    {
        return Ok(await _reportsService.GetAuditLogsAsync(query, ct));
    }
}
