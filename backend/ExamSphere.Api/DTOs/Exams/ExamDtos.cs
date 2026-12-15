using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.DTOs.Exams;

public enum ExamLifecycleStatus
{
    Upcoming,
    Active,
    Completed
}

public enum StudentExamStatus
{
    Upcoming,
    Available,
    InProgress,
    Completed,
    Terminated,
    Missed
}

public class ExamSummaryDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public Guid SubjectId { get; set; }
    public string SubjectName { get; set; } = string.Empty;
    public string SubjectCode { get; set; } = string.Empty;
    public Guid CreatedById { get; set; }
    public string CreatedByName { get; set; } = string.Empty;
    public decimal TotalMarks { get; set; }
    public decimal PassingMarks { get; set; }
    public DateTime StartTimeUtc { get; set; }
    public DateTime EndTimeUtc { get; set; }
    public TimingMode TimingMode { get; set; }
    public int? DurationMinutes { get; set; }
    public bool EnforceProctoring { get; set; }
    public int MaxViolations { get; set; }
    public bool RequireFullscreen { get; set; }
    public bool IsPublished { get; set; }
    public bool IsResultPublished { get; set; }
    public ExamLifecycleStatus Status { get; set; }
    public int QuestionCount { get; set; }
    public int AssignedCount { get; set; }
    public int AttemptCount { get; set; }
    public bool HasAttempts { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}

public class ExamQuestionItemDto
{
    public Guid QuestionId { get; set; }
    public int DisplayOrder { get; set; }
    public string Text { get; set; } = string.Empty;
    public QuestionDifficulty Difficulty { get; set; }
    public decimal DefaultMarks { get; set; }
    public decimal? MarksOverride { get; set; }
    public decimal EffectiveMarks => MarksOverride ?? DefaultMarks;
}

public class ExamParticipantDto
{
    public Guid StudentId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public DateTime AssignedAtUtc { get; set; }
    public Guid? AttemptId { get; set; }
    public AttemptStatus? AttemptStatus { get; set; }
    public DateTime? StartedAtUtc { get; set; }
    public DateTime? SubmittedAtUtc { get; set; }
    public int ViolationCount { get; set; }
    public string? TerminationReason { get; set; }
}

public class ExamDetailDto : ExamSummaryDto
{
    public string? Instructions { get; set; }
    public decimal NegativeMarkPerWrong { get; set; }
    public decimal UnansweredMarks { get; set; }
    public IReadOnlyList<ExamQuestionItemDto> Questions { get; set; } = Array.Empty<ExamQuestionItemDto>();
    public IReadOnlyList<ExamParticipantDto> Participants { get; set; } = Array.Empty<ExamParticipantDto>();
}

public class CreateExamRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Instructions { get; set; }
    public Guid SubjectId { get; set; }
    public decimal PassingMarks { get; set; }
    public DateTime StartTimeUtc { get; set; }
    public DateTime EndTimeUtc { get; set; }
    public TimingMode TimingMode { get; set; } = TimingMode.FixedWindow;
    public int? DurationMinutes { get; set; }
    public decimal NegativeMarkPerWrong { get; set; }
    public decimal UnansweredMarks { get; set; }
    public bool EnforceProctoring { get; set; } = true;
    public int MaxViolations { get; set; } = 1;
    public bool RequireFullscreen { get; set; } = true;
    public bool IsResultPublished { get; set; } = true;
}

public class UpdateExamRequest : CreateExamRequest
{
}

public class SetExamQuestionsRequest
{
    public List<Guid> QuestionIds { get; set; } = new();
    public Dictionary<Guid, decimal?>? MarksOverrides { get; set; }
}

public class SetExamAssignmentsRequest
{
    public List<Guid> StudentIds { get; set; } = new();
}

public class ExamQueryParams
{
    public string? Status { get; set; }
    public string? Search { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 20;
}

public class StudentPublishedResultSummaryDto
{
    public Guid ResultId { get; set; }
    public Guid AttemptId { get; set; }
    public decimal TotalMarks { get; set; }
    public decimal MarksObtained { get; set; }
    public decimal Percentage { get; set; }
    public bool IsPassed { get; set; }
    public bool IsTerminated { get; set; }
    public DateTime EvaluatedAtUtc { get; set; }
}

public class StudentExamListItemDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string SubjectName { get; set; } = string.Empty;
    public string SubjectCode { get; set; } = string.Empty;
    public decimal TotalMarks { get; set; }
    public decimal PassingMarks { get; set; }
    public int QuestionCount { get; set; }
    public DateTime StartTimeUtc { get; set; }
    public DateTime EndTimeUtc { get; set; }
    public TimingMode TimingMode { get; set; }
    public int? DurationMinutes { get; set; }
    public bool EnforceProctoring { get; set; }
    public int MaxViolations { get; set; }
    public bool RequireFullscreen { get; set; }
    public bool IsResultPublished { get; set; }
    public StudentExamStatus Status { get; set; }
    public Guid? AttemptId { get; set; }
    public AttemptStatus? AttemptStatus { get; set; }
    public DateTime? DeadlineUtc { get; set; }
    public string? TerminationReason { get; set; }
    public DateTime ServerNowUtc { get; set; }
    public StudentPublishedResultSummaryDto? Result { get; set; }
    public int EasyCount { get; set; }
    public int MediumCount { get; set; }
    public int HardCount { get; set; }
}

public class StudentExamInstructionDto : StudentExamListItemDto
{
    public string? Instructions { get; set; }
    public decimal NegativeMarkPerWrong { get; set; }
    public decimal UnansweredMarks { get; set; }
    public DateTime ComputedEffectiveDeadlineIfStartedNowUtc { get; set; }
}

public class GenerateExamRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Instructions { get; set; }
    public Guid SubjectId { get; set; }
    public int EasyCount { get; set; }
    public int MediumCount { get; set; }
    public int HardCount { get; set; }
    public int? DurationMinutes { get; set; }
    public TimingMode TimingMode { get; set; } = TimingMode.PerStudentDuration;
    public DateTime StartTimeUtc { get; set; }
    public DateTime EndTimeUtc { get; set; }
    public decimal PassingPercentage { get; set; } = 40m;
    public decimal NegativeMarkPerWrong { get; set; }
    public decimal UnansweredMarks { get; set; }
    public bool EnforceProctoring { get; set; } = true;
    public int MaxViolations { get; set; } = 1;
    public bool RequireFullscreen { get; set; } = true;
    public bool AssignToAllStudents { get; set; } = true;
    public List<Guid> StudentIds { get; set; } = new();
    public bool Publish { get; set; } = true;
    public bool IsResultPublished { get; set; } = true;
}
