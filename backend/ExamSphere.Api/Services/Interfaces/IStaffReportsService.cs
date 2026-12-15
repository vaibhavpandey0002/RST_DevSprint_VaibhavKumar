using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Reports;
using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Services.Interfaces;

public interface IStaffReportsService
{
    Task<IReadOnlyList<LiveMonitorAttemptDto>> GetLiveAttemptsAsync(
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default);

    Task<ExamAnalyticsDto> GetExamAnalyticsAsync(
        Guid examId,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default);

    Task<(byte[] Content, string FileName)> ExportExamResultsCsvAsync(
        Guid examId,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default);

    Task<PagedResult<AuditLogDto>> GetAuditLogsAsync(
        AuditLogQueryParams query,
        CancellationToken ct = default);
}
