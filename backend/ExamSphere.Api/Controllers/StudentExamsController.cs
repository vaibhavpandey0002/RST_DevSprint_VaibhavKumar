using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api/student/exams")]
[Authorize(Roles = "Student")]
public class StudentExamsController : ControllerBase
{
    private readonly IExamService _examService;

    public StudentExamsController(IExamService examService)
    {
        _examService = examService;
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<StudentExamListItemDto>>> GetMyExams(CancellationToken ct)
    {
        var exams = await _examService.GetStudentExamsAsync(User.GetUserId(), ct);
        return Ok(exams);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<StudentExamInstructionDto>> GetExamInstructions(Guid id, CancellationToken ct)
    {
        var exam = await _examService.GetStudentExamInstructionsAsync(id, User.GetUserId(), ct);
        return Ok(exam);
    }
}
