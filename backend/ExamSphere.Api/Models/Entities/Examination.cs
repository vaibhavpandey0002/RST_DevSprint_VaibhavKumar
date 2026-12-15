using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Models.Entities;

public class Examination
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? Instructions { get; set; }
    public Guid SubjectId { get; set; }
    public Guid CreatedById { get; set; }
    public decimal TotalMarks { get; set; }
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
    public bool IsPublished { get; set; }
    public bool IsResultPublished { get; set; }
    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }

    public Subject Subject { get; set; } = null!;
    public User CreatedBy { get; set; } = null!;
    public ICollection<ExamQuestion> ExamQuestions { get; set; } = new List<ExamQuestion>();
    public ICollection<ExamAssignment> ExamAssignments { get; set; } = new List<ExamAssignment>();
    public ICollection<ExamAttempt> ExamAttempts { get; set; } = new List<ExamAttempt>();
    public ICollection<ExamResult> ExamResults { get; set; } = new List<ExamResult>();
    public ICollection<ExamActivityLog> ActivityLogs { get; set; } = new List<ExamActivityLog>();
}
