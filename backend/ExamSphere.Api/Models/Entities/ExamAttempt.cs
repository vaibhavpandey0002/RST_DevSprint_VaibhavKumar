using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Models.Entities;

public class ExamAttempt
{
    public Guid Id { get; set; }
    public Guid ExamId { get; set; }
    public Guid StudentId { get; set; }
    public DateTime StartedAtUtc { get; set; }
    public DateTime DeadlineUtc { get; set; }
    public AttemptStatus Status { get; set; } = AttemptStatus.InProgress;
    public DateTime? SubmittedAtUtc { get; set; }
    public FinalizedReason? FinalizedReason { get; set; }
    public int ViolationCount { get; set; }
    public string? TerminationReason { get; set; }
    public DateTime? LastHeartbeatAtUtc { get; set; }

    public Examination Examination { get; set; } = null!;
    public User Student { get; set; } = null!;
    public ICollection<StudentAnswer> StudentAnswers { get; set; } = new List<StudentAnswer>();
    public ExamResult? ExamResult { get; set; }
    public ICollection<ExamActivityLog> ActivityLogs { get; set; } = new List<ExamActivityLog>();
}
