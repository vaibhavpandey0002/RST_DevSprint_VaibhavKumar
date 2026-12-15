using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Monitoring;
using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Services.Interfaces;

public interface IProctoringService
{
    Task<ProctoringActionResponse> RecordEventAsync(MonitoringEventRequest request, Guid studentId, CancellationToken ct = default);
    Task<ProctoringActionResponse> RecordHeartbeatAsync(HeartbeatRequest request, Guid studentId, CancellationToken ct = default);
    Task<PagedResult<ActivityLogDto>> GetExamLogsAsync(Guid examId, ActivityLogQueryParams query, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<IReadOnlyList<ActivityLogDto>> GetAttemptLogsAsync(Guid attemptId, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<IReadOnlyList<ExamMonitoringSummaryDto>> GetExamSummaryAsync(Guid examId, Guid actorId, UserRole actorRole, CancellationToken ct = default);
}
