namespace ExamSphere.Api.DTOs.Dashboard;

public class DashboardSummaryDto
{
    public int TotalStudents { get; set; }
    public int TotalExaminers { get; set; }
    public int TotalExams { get; set; }
    public int UpcomingExams { get; set; }
    public int ActiveExams { get; set; }
    public int CompletedExams { get; set; }
    public int TotalAttempts { get; set; }
    public int TerminatedAttempts { get; set; }
}

public class ExamParticipationDto
{
    public Guid ExamId { get; set; }
    public string ExamTitle { get; set; } = string.Empty;
    public int AssignedCount { get; set; }
    public int StartedCount { get; set; }
    public int SubmittedCount { get; set; }
    public int AutoSubmittedCount { get; set; }
    public int TerminatedCount { get; set; }
}

public class ExamResultsSummaryDto
{
    public Guid ExamId { get; set; }
    public string ExamTitle { get; set; } = string.Empty;
    public int TotalEvaluated { get; set; }
    public int PassedCount { get; set; }
    public int FailedCount { get; set; }
    public int TerminatedCount { get; set; }
    public decimal AveragePercentage { get; set; }
}

public class StudentActivitySummaryDto
{
    public Guid StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string StudentEmail { get; set; } = string.Empty;
    public int TabSwitchCount { get; set; }
    public int WindowBlurCount { get; set; }
    public int FullscreenExitCount { get; set; }
    public int CopyPasteCutCount { get; set; }
    public int ContextMenuCount { get; set; }
    public int RestrictedShortcutCount { get; set; }
    public int PageReloadCount { get; set; }
    public int TotalViolations { get; set; }
    public int TerminatedAttempts { get; set; }
}
