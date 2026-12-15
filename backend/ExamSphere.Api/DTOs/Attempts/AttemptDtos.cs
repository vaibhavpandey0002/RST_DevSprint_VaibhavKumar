using ExamSphere.Api.DTOs.Questions;
using ExamSphere.Api.DTOs.Results;
using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.DTOs.Attempts;

public class SavedAnswerDto
{
    public Guid QuestionId { get; set; }
    public Guid? SelectedOptionId { get; set; }
    public DateTime AnsweredAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
}

public class AttemptDetailDto
{
    public Guid AttemptId { get; set; }
    public Guid ExamId { get; set; }
    public string ExamTitle { get; set; } = string.Empty;
    public string SubjectName { get; set; } = string.Empty;
    public TimingMode TimingMode { get; set; }
    public DateTime StartTimeUtc { get; set; }
    public DateTime EndTimeUtc { get; set; }
    public DateTime StartedAtUtc { get; set; }
    public DateTime DeadlineUtc { get; set; }
    public DateTime ServerNowUtc { get; set; }
    public AttemptStatus Status { get; set; }
    public FinalizedReason? FinalizedReason { get; set; }
    public DateTime? SubmittedAtUtc { get; set; }
    public bool EnforceProctoring { get; set; }
    public int MaxViolations { get; set; }
    public bool RequireFullscreen { get; set; }
    public int ViolationCount { get; set; }
    public string? TerminationReason { get; set; }
    public decimal TotalMarks { get; set; }
    public bool IsResumed { get; set; }
    public IReadOnlyList<StudentQuestionDto> Questions { get; set; } = Array.Empty<StudentQuestionDto>();
    public IReadOnlyList<SavedAnswerDto> SavedAnswers { get; set; } = Array.Empty<SavedAnswerDto>();
}

public class SaveAnswerRequest
{
    public Guid? SelectedOptionId { get; set; }
}

public class AttemptSubmissionDto
{
    public Guid AttemptId { get; set; }
    public Guid ExamId { get; set; }
    public AttemptStatus Status { get; set; }
    public FinalizedReason? FinalizedReason { get; set; }
    public DateTime? SubmittedAtUtc { get; set; }
    public bool IsResultPublished { get; set; }
    public ExamResultDto? Result { get; set; }
}
