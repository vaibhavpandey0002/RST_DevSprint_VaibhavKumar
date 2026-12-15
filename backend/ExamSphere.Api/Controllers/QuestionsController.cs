using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Questions;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api/questions")]
[Authorize(Roles = "Administrator,Examiner")]
public class QuestionsController : ControllerBase
{
    private readonly IQuestionService _questionService;

    public QuestionsController(IQuestionService questionService)
    {
        _questionService = questionService;
    }

    [HttpGet]
    public async Task<ActionResult<PagedResult<QuestionDetailDto>>> GetQuestions([FromQuery] QuestionQueryParams query, CancellationToken ct)
    {
        var result = await _questionService.GetQuestionsAsync(query, User.GetUserId(), User.GetRole(), ct);
        return Ok(result);
    }

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<QuestionDetailDto>> GetQuestionById(Guid id, CancellationToken ct)
    {
        var item = await _questionService.GetQuestionByIdAsync(id, User.GetUserId(), User.GetRole(), ct);
        return Ok(item);
    }

    [HttpPost]
    public async Task<ActionResult<QuestionDetailDto>> CreateQuestion([FromBody] CreateQuestionRequest request, CancellationToken ct)
    {
        var created = await _questionService.CreateQuestionAsync(request, User.GetUserId(), ct);
        return CreatedAtAction(nameof(GetQuestionById), new { id = created.Id }, created);
    }

    [HttpPut("{id:guid}")]
    public async Task<ActionResult<QuestionDetailDto>> UpdateQuestion(Guid id, [FromBody] UpdateQuestionRequest request, CancellationToken ct)
    {
        var updated = await _questionService.UpdateQuestionAsync(id, request, User.GetUserId(), User.GetRole(), ct);
        return Ok(updated);
    }

    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> DeleteQuestion(Guid id, CancellationToken ct)
    {
        await _questionService.DeleteQuestionAsync(id, User.GetUserId(), User.GetRole(), ct);
        return NoContent();
    }
}
