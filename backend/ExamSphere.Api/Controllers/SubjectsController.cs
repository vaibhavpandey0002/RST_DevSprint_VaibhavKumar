using ExamSphere.Api.DTOs.Subjects;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api/subjects")]
[Authorize(Roles = "Administrator,Examiner")]
public class SubjectsController : ControllerBase
{
    private readonly ISubjectService _subjectService;

    public SubjectsController(ISubjectService subjectService)
    {
        _subjectService = subjectService;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<SubjectDto>>> GetSubjects(
        [FromQuery] string? search,
        [FromQuery] bool includeInactive = false,
        CancellationToken ct = default)
    {
        var items = await _subjectService.GetSubjectsAsync(search, includeInactive, ct);
        return Ok(items);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<SubjectDto>> GetSubjectById(Guid id, CancellationToken ct)
    {
        var subject = await _subjectService.GetSubjectByIdAsync(id, ct);
        return Ok(subject);
    }

    [HttpPost]
    public async Task<ActionResult<SubjectDto>> CreateSubject([FromBody] CreateSubjectRequest request, CancellationToken ct)
    {
        var created = await _subjectService.CreateSubjectAsync(request, User.GetUserId(), ct);
        return CreatedAtAction(nameof(GetSubjectById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<SubjectDto>> UpdateSubject(Guid id, [FromBody] UpdateSubjectRequest request, CancellationToken ct)
    {
        var updated = await _subjectService.UpdateSubjectAsync(id, request, ct);
        return Ok(updated);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteSubject(Guid id, CancellationToken ct)
    {
        await _subjectService.DeleteSubjectAsync(id, ct);
        return NoContent();
    }
}
