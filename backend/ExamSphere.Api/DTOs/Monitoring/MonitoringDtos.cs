using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.DTOs.Monitoring;

public class MonitoringEventRequest
{
    public Guid AttemptId { get; set; }
    public ActivityEventType EventType { get; set; }
    public DateTime? ClientTimestampUtc { get; set; }
    public string? Metadata { get; set; }
}

public class HeartbeatRequest
{
    public Guid AttemptId { get; set; }
    public bool IsFullscreen { get; set; }
    public bool IsVisible { get; set; }
    public bool HasFocus { get; set; }
}

public class ProctoringActionResponse
{
    public bool CountedAsViolation { get; set; }
    public int ViolationCount { get; set; }
    public int MaxViolations { get; set; }
    public int RemainingWarnings { get; set; }
    public AttemptStatus AttemptStatus { get; set; }
    public bool Terminated { get; set; }
    public string Message { get; set; } = string.Empty;
}

public class ActivityLogDto
{
    public long Id { get; set; }
    public Guid AttemptId { get; set; }
    public Guid ExamId { get; set; }
    public Guid StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string StudentEmail { get; set; } = string.Empty;
    public ActivityEventType EventType { get; set; }
    public bool CountedAsViolation { get; set; }
    public bool TriggeredTermination { get; set; }
    public DateTime OccurredAtUtc { get; set; }
    public DateTime? ClientTimestampUtc { get; set; }
    public string WarningMessage { get; set; } = string.Empty;
    public bool WarningShown { get; set; }
    public string? Metadata { get; set; }
}

public class ActivityLogQueryParams
{
    public Guid? StudentId { get; set; }
    public ActivityEventType? EventType { get; set; }
    public int Page { get; set; } = 1;
    public int PageSize { get; set; } = 50;
}

public class ExamMonitoringSummaryDto
{
    public Guid StudentId { get; set; }
    public string StudentName { get; set; } = string.Empty;
    public string StudentEmail { get; set; } = string.Empty;
    public Guid? AttemptId { get; set; }
    public AttemptStatus? AttemptStatus { get; set; }
    public int ViolationCount { get; set; }
    public int TotalEvents { get; set; }
    public int TabSwitchCount { get; set; }
    public int WindowBlurCount { get; set; }
    public int FullscreenExitCount { get; set; }
    public int CopyPasteCutCount { get; set; }
    public int ContextMenuCount { get; set; }
    public int RestrictedShortcutCount { get; set; }
    public int PageReloadCount { get; set; }
    public string? TerminationReason { get; set; }
}
