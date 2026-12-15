using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api/exams")]
[Authorize(Roles = "Administrator,Examiner")]
public class ExamsController : ControllerBase
{
    private readonly IExamService _examService;

    public ExamsController(IExamService examService)
    {
        _examService = examService;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<ExamSummaryDto>>> GetExams([FromQuery] ExamQueryParams query, CancellationToken ct)
    {
        var result = await _examService.GetExamsAsync(query, User.GetUserId(), User.GetRole(), ct);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<ExamDetailDto>> GetExamById(Guid id, CancellationToken ct)
    {
        var exam = await _examService.GetExamByIdAsync(id, User.GetUserId(), User.GetRole(), ct);
        return Ok(exam);
    }

    [HttpPost]
    public async Task<ActionResult<ExamDetailDto>> CreateExam([FromBody] CreateExamRequest request, CancellationToken ct)
    {
        var created = await _examService.CreateExamAsync(request, User.GetUserId(), ct);
        return CreatedAtAction(nameof(GetExamById), new { id = created.Id }, created);
    }

    [HttpPost("generate")]
    public async Task<ActionResult<ExamDetailDto>> GenerateExam([FromBody] GenerateExamRequest request, CancellationToken ct)
    {
        var created = await _examService.GenerateExamAsync(request, User.GetUserId(), User.GetRole(), ct);
        return CreatedAtAction(nameof(GetExamById), new { id = created.Id }, created);
    }

    [HttpPost("{id:guid}/duplicate")]
    public async Task<ActionResult<ExamDetailDto>> DuplicateExam(Guid id, CancellationToken ct)
    {
        var created = await _examService.DuplicateExamAsync(id, User.GetUserId(), User.GetRole(), ct);
        return CreatedAtAction(nameof(GetExamById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<ExamDetailDto>> UpdateExam(Guid id, [FromBody] UpdateExamRequest request, CancellationToken ct)
    {
        var updated = await _examService.UpdateExamAsync(id, request, User.GetUserId(), User.GetRole(), ct);
        return Ok(updated);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteExam(Guid id, CancellationToken ct)
    {
        await _examService.DeleteExamAsync(id, User.GetUserId(), User.GetRole(), ct);
        return NoContent();
    }

    [HttpPut("{id:guid}/questions")]
    public async Task<ActionResult<ExamDetailDto>> SetQuestions(Guid id, [FromBody] SetExamQuestionsRequest request, CancellationToken ct)
    {
        var updated = await _examService.SetExamQuestionsAsync(id, request, User.GetUserId(), User.GetRole(), ct);
        return Ok(updated);
    }

    [HttpPut("{id:guid}/assignments")]
    public async Task<ActionResult<ExamDetailDto>> SetAssignments(Guid id, [FromBody] SetExamAssignmentsRequest request, CancellationToken ct)
    {
        var updated = await _examService.SetExamAssignmentsAsync(id, request, User.GetUserId(), User.GetRole(), ct);
        return Ok(updated);
    }

    [HttpPatch("{id:guid}/publish")]
    public async Task<ActionResult<ExamDetailDto>> Publish(Guid id, CancellationToken ct)
    {
        var updated = await _examService.PublishExamAsync(id, User.GetUserId(), User.GetRole(), ct);
        return Ok(updated);
    }

    [HttpPatch("{id:guid}/unpublish")]
    public async Task<ActionResult<ExamDetailDto>> Unpublish(Guid id, CancellationToken ct)
    {
        var updated = await _examService.UnpublishExamAsync(id, User.GetUserId(), User.GetRole(), ct);
        return Ok(updated);
    }

    [HttpPatch("{id:guid}/publish-results")]
    public async Task<ActionResult<ExamDetailDto>> PublishResults(Guid id, CancellationToken ct)
    {
        var updated = await _examService.PublishResultsAsync(id, User.GetUserId(), User.GetRole(), ct);
        return Ok(updated);
    }
}
