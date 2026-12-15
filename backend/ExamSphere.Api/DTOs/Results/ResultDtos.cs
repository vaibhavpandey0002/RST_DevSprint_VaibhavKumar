using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.DTOs.Results;

public class ExamResultDto
{
    public Guid Id { get; set; }
    public Guid AttemptId { get; set; }
    public Guid ExamId { get; set; }
    public string ExamTitle { get; set; } = string.Empty;
    public string SubjectName { get; set; } = string.Empty;
    public Guid StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string StudentEmail { get; set; } = string.Empty;
    public decimal TotalMarks { get; set; }
    public decimal PassingMarks { get; set; }
    public decimal MarksObtained { get; set; }
    public decimal Percentage { get; set; }
    public bool IsPassed { get; set; }
    public int CorrectCount { get; set; }
    public int WrongCount { get; set; }
    public int UnansweredCount { get; set; }
    public bool IsTerminated { get; set; }
    public string? TerminationReason { get; set; }
    public AttemptStatus AttemptStatus { get; set; }
    public FinalizedReason? FinalizedReason { get; set; }
    public int ViolationCount { get; set; }
    public DateTime StartedAtUtc { get; set; }
    public DateTime? SubmittedAtUtc { get; set; }
    public DateTime EvaluatedAtUtc { get; set; }
}

public class StudentResultViewDto
{
    public Guid AttemptId { get; set; }
    public Guid ExamId { get; set; }
    public string ExamTitle { get; set; } = string.Empty;
    public string SubjectName { get; set; } = string.Empty;
    public AttemptStatus AttemptStatus { get; set; }
    public FinalizedReason? FinalizedReason { get; set; }
    public bool IsTerminated { get; set; }
    public string? TerminationReason { get; set; }
    public bool IsResultPublished { get; set; }
    public DateTime StartedAtUtc { get; set; }
    public DateTime? SubmittedAtUtc { get; set; }
    public ExamResultDto? Result { get; set; }
}
