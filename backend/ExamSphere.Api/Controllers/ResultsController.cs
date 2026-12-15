using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Results;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api")]
public class ResultsController : ControllerBase
{
    private readonly IResultService _resultService;

    public ResultsController(IResultService resultService)
    {
        _resultService = resultService;
    }

    [HttpGet("results/my")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<IReadOnlyList<StudentResultViewDto>>> GetMyResults(CancellationToken ct)
    {
        var results = await _resultService.GetMyResultsAsync(User.GetUserId(), ct);
        return Ok(results);
    }

    [HttpGet("results/my/{attemptId:guid}")]
    [Authorize(Roles = "Student")]
    public async Task<ActionResult<StudentResultViewDto>> GetMyResultByAttempt(Guid attemptId, CancellationToken ct)
    {
        var result = await _resultService.GetMyResultByAttemptAsync(attemptId, User.GetUserId(), ct);
        return Ok(result);
    }

    [HttpGet("exams/{examId:guid}/results")]
    [Authorize(Roles = "Administrator,Examiner")]
    public async Task<ActionResult<IReadOnlyList<ExamResultDto>>> GetExamResults(Guid examId, CancellationToken ct)
    {
        var results = await _resultService.GetExamResultsAsync(examId, User.GetUserId(), User.GetRole(), ct);
        return Ok(results);
    }

    [HttpGet("results")]
    [Authorize(Roles = "Administrator")]
    public async Task<ActionResult<PagedResult<ExamResultDto>>> GetAllResults(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] Guid? examId = null,
        CancellationToken ct = default)
    {
        var results = await _resultService.GetAllResultsAsync(page, pageSize, examId, ct);
        return Ok(results);
    }

    [HttpGet("results/{id:guid}")]
    [Authorize(Roles = "Administrator,Examiner")]
    public async Task<ActionResult<ExamResultDto>> GetResultById(Guid id, CancellationToken ct)
    {
        var result = await _resultService.GetResultByIdAsync(id, User.GetUserId(), User.GetRole(), ct);
        return Ok(result);
    }
}
