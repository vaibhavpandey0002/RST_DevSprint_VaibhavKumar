namespace ExamSphere.Api.Models.Entities;

public class ExamResult
{
    public Guid Id { get; set; }
    public Guid AttemptId { get; set; }
    public Guid ExamId { get; set; }
    public Guid StudentId { get; set; }
    public decimal TotalMarks { get; set; }
    public decimal MarksObtained { get; set; }
    public decimal Percentage { get; set; }
    public bool IsPassed { get; set; }
    public int CorrectCount { get; set; }
    public int WrongCount { get; set; }
    public int UnansweredCount { get; set; }
    public bool IsTerminated { get; set; }
    public DateTime EvaluatedAtUtc { get; set; }

    public ExamAttempt Attempt { get; set; } = null!;
    public Examination Examination { get; set; } = null!;
    public User Student { get; set; } = null!;
}
