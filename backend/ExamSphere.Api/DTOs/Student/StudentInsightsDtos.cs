using ExamSphere.Api.DTOs.Exams;

namespace ExamSphere.Api.DTOs.Student;

public class StudentRecentResultDto
{
    public Guid ResultId { get; set; }
    public Guid AttemptId { get; set; }
    public Guid ExamId { get; set; }
    public string ExamTitle { get; set; } = string.Empty;
    public string SubjectCode { get; set; } = string.Empty;
    public string SubjectName { get; set; } = string.Empty;
    public decimal MarksObtained { get; set; }
    public decimal TotalMarks { get; set; }
    public decimal Percentage { get; set; }
    public bool IsPassed { get; set; }
    public bool IsTerminated { get; set; }
    public DateTime EvaluatedAtUtc { get; set; }
}

public class WeeklyActivityPointDto
{
    public string Date { get; set; } = string.Empty;
    public int Count { get; set; }
}

public class StudentDashboardDto
{
    public int AvailableCount { get; set; }
    public int UpcomingCount { get; set; }
    public int InProgressCount { get; set; }
    public int CompletedCount { get; set; }
    public decimal AveragePercentage { get; set; }
    public decimal PassRate { get; set; }
    public StudentExamListItemDto? NextExam { get; set; }
    public StudentExamListItemDto? InProgressExam { get; set; }
    public IReadOnlyList<StudentRecentResultDto> RecentResults { get; set; } = Array.Empty<StudentRecentResultDto>();
    public IReadOnlyList<WeeklyActivityPointDto> WeeklyActivity { get; set; } = Array.Empty<WeeklyActivityPointDto>();
}

public class ScoreTrendPointDto
{
    public string Date { get; set; } = string.Empty;
    public string ExamTitle { get; set; } = string.Empty;
    public string SubjectCode { get; set; } = string.Empty;
    public decimal Percentage { get; set; }
    public bool IsPassed { get; set; }
}

public class StudentSubjectStatDto
{
    public Guid SubjectId { get; set; }
    public string SubjectCode { get; set; } = string.Empty;
    public string SubjectName { get; set; } = string.Empty;
    public int AttemptCount { get; set; }
    public decimal AveragePercentage { get; set; }
    public decimal BestPercentage { get; set; }
    public int PassedCount { get; set; }
}

public class StudentAnalyticsDto
{
    public IReadOnlyList<ScoreTrendPointDto> ScoreTrend { get; set; } = Array.Empty<ScoreTrendPointDto>();
    public IReadOnlyList<StudentSubjectStatDto> SubjectStats { get; set; } = Array.Empty<StudentSubjectStatDto>();
    public int PassedCount { get; set; }
    public int FailedCount { get; set; }
    public int TerminatedCount { get; set; }
    public string? BestSubject { get; set; }
    public string? WeakestSubject { get; set; }
    public double AverageTimeUsedMinutes { get; set; }
    public double AverageAllowedMinutes { get; set; }
    public string StrengthSummary { get; set; } = string.Empty;
}

public class StudentSubjectSummaryDto
{
    public Guid SubjectId { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int AssignedExamCount { get; set; }
    public int AvailableExamCount { get; set; }
    public int CompletedAttemptCount { get; set; }
    public decimal? BestPercentage { get; set; }
}
