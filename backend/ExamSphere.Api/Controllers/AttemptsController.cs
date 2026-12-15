using ExamSphere.Api.DTOs.Attempts;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api")]
[Authorize(Roles = "Student")]
public class AttemptsController : ControllerBase
{
    private readonly IAttemptService _attemptService;

    public AttemptsController(IAttemptService attemptService)
    {
        _attemptService = attemptService;
    }

    [HttpPost("exams/{examId:guid}/attempts")]
    public async Task<ActionResult<AttemptDetailDto>> StartOrResume(Guid examId, CancellationToken ct)
    {
        var (attempt, created) = await _attemptService.StartOrResumeAsync(examId, User.GetUserId(), ct);
        return created
            ? CreatedAtAction(nameof(GetAttempt), new { id = attempt.AttemptId }, attempt)
            : Ok(attempt);
    }

    [HttpGet("attempts/{id:guid}")]
    public async Task<ActionResult<AttemptDetailDto>> GetAttempt(Guid id, CancellationToken ct)
    {
        var attempt = await _attemptService.GetAttemptAsync(id, User.GetUserId(), ct);
        return Ok(attempt);
    }

    [HttpPut("attempts/{id:guid}/answers/{questionId:guid}")]
    public async Task<ActionResult<SavedAnswerDto>> SaveAnswer(
        Guid id,
        Guid questionId,
        [FromBody] SaveAnswerRequest request,
        CancellationToken ct)
    {
        var saved = await _attemptService.SaveAnswerAsync(id, questionId, request, User.GetUserId(), ct);
        return Ok(saved);
    }

    [HttpGet("attempts/{id:guid}/answers")]
    public async Task<ActionResult<IReadOnlyList<SavedAnswerDto>>> GetAnswers(Guid id, CancellationToken ct)
    {
        var answers = await _attemptService.GetAnswersAsync(id, User.GetUserId(), ct);
        return Ok(answers);
    }

    [HttpPost("attempts/{id:guid}/submit")]
    public async Task<ActionResult<AttemptSubmissionDto>> Submit(Guid id, CancellationToken ct)
    {
        var submission = await _attemptService.SubmitAsync(id, User.GetUserId(), ct);
        return Ok(submission);
    }
}
