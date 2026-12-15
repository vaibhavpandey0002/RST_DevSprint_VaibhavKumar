using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.DTOs.Reports;

public class LiveMonitorAttemptDto
{
    public Guid AttemptId { get; set; }
    public Guid ExamId { get; set; }
    public string ExamTitle { get; set; } = string.Empty;
    public string SubjectCode { get; set; } = string.Empty;
    public Guid StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string StudentEmail { get; set; } = string.Empty;
    public DateTime StartedAtUtc { get; set; }
    public DateTime DeadlineUtc { get; set; }
    public DateTime ServerNowUtc { get; set; }
    public int AnsweredCount { get; set; }
    public int TotalQuestions { get; set; }
    public int ViolationCount { get; set; }
    public int MaxViolations { get; set; }
    public DateTime? LastHeartbeatAtUtc { get; set; }
}

public class ScoreBucketDto
{
    public string RangeLabel { get; set; } = string.Empty;
    public int Count { get; set; }
}

public class ExamQuestionDifficultyStatDto
{
    public Guid QuestionId { get; set; }
    public int DisplayOrder { get; set; }
    public string Text { get; set; } = string.Empty;
    public QuestionDifficulty Difficulty { get; set; }
    public int CorrectCount { get; set; }
    public int TotalResponses { get; set; }
    public decimal CorrectRatePercentage { get; set; }
}

public class ExamAnalyticsDto
{
    public Guid ExamId { get; set; }
    public string ExamTitle { get; set; } = string.Empty;
    public string SubjectCode { get; set; } = string.Empty;
    public int TotalEvaluated { get; set; }
    public decimal AveragePercentage { get; set; }
    public decimal MedianPercentage { get; set; }
    public decimal HighestPercentage { get; set; }
    public decimal LowestPercentage { get; set; }
    public decimal PassRatePercentage { get; set; }
    public double AverageTimeUsedMinutes { get; set; }
    public IReadOnlyList<ScoreBucketDto> ScoreDistribution { get; set; } = Array.Empty<ScoreBucketDto>();
    public IReadOnlyList<ExamQuestionDifficultyStatDto> QuestionStats { get; set; } = Array.Empty<ExamQuestionDifficultyStatDto>();
}

public class AuditLogDto
{
    public long Id { get; set; }
    public Guid? ActorId { get; set; }
    public string? ActorName { get; set; }
    public string? ActorEmail { get; set; }
    public string Action { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public string? EntityId { get; set; }
    public string Summary { get; set; } = string.Empty;
    public DateTime OccurredAtUtc { get; set; }
}

public class AuditLogQueryParams
{
    public string? Action { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 25;
}
