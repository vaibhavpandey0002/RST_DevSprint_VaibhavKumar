using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Models.Entities;

public class ExamActivityLog
{
    public long Id { get; set; }
    public Guid AttemptId { get; set; }
    public Guid ExamId { get; set; }
    public Guid StudentId { get; set; }
    public ActivityEventType EventType { get; set; }
    public bool CountedAsViolation { get; set; }
    public bool TriggeredTermination { get; set; }
    public DateTime OccurredAtUtc { get; set; }
    public DateTime? ClientTimestampUtc { get; set; }
    public string WarningMessage { get; set; } = string.Empty;
    public bool WarningShown { get; set; }
    public string? Metadata { get; set; }

    public ExamAttempt Attempt { get; set; } = null!;
    public Examination Examination { get; set; } = null!;
    public User Student { get; set; } = null!;
}
