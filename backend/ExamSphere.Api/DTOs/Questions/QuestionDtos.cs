using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.DTOs.Questions;

public class QuestionOptionInputDto
{
    public string Text { get; set; } = string.Empty;
    public bool IsCorrect { get; set; }
    public int DisplayOrder { get; set; }
}

public class QuestionOptionDetailDto
{
    public Guid Id { get; set; }
    public string Text { get; set; } = string.Empty;
    public bool IsCorrect { get; set; }
    public int DisplayOrder { get; set; }
}

public class StudentQuestionOptionDto
{
    public Guid Id { get; set; }
    public string Text { get; set; } = string.Empty;
    public int DisplayOrder { get; set; }
}

public class QuestionDetailDto
{
    public Guid Id { get; set; }
    public Guid SubjectId { get; set; }
    public string SubjectName { get; set; } = string.Empty;
    public string SubjectCode { get; set; } = string.Empty;
    public string Text { get; set; } = string.Empty;
    public QuestionDifficulty Difficulty { get; set; }
    public decimal Marks { get; set; }
    public string? Explanation { get; set; }
    public bool IsActive { get; set; }
    public Guid CreatedById { get; set; }
    public string CreatedByName { get; set; } = string.Empty;
    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
    public IReadOnlyList<QuestionOptionDetailDto> Options { get; set; } = Array.Empty<QuestionOptionDetailDto>();
}

/// <summary>
/// Student-facing question DTO. Intentionally omits IsCorrect and Explanation.
/// </summary>
public class StudentQuestionDto
{
    public Guid QuestionId { get; set; }
    public int DisplayOrder { get; set; }
    public string Text { get; set; } = string.Empty;
    public QuestionDifficulty Difficulty { get; set; }
    public decimal Marks { get; set; }
    public IReadOnlyList<StudentQuestionOptionDto> Options { get; set; } = Array.Empty<StudentQuestionOptionDto>();
}

public class CreateQuestionRequest
{
    public Guid SubjectId { get; set; }
    public string Text { get; set; } = string.Empty;
    public QuestionDifficulty Difficulty { get; set; }
    public decimal Marks { get; set; }
    public string? Explanation { get; set; }
    public List<QuestionOptionInputDto> Options { get; set; } = new();
}

public class UpdateQuestionRequest
{
    public Guid SubjectId { get; set; }
    public string Text { get; set; } = string.Empty;
    public QuestionDifficulty Difficulty { get; set; }
    public decimal Marks { get; set; }
    public string? Explanation { get; set; }
    public List<QuestionOptionInputDto> Options { get; set; } = new();
}

public class QuestionQueryParams
{
    public Guid? SubjectId { get; set; }
    public QuestionDifficulty? Difficulty { get; set; }
    public string? Search { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}
