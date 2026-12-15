using ExamSphere.Api.DTOs.Dashboard;
using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Services.Interfaces;

public interface IDashboardService
{
    Task<DashboardSummaryDto> GetSummaryAsync(Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<IReadOnlyList<ExamParticipationDto>> GetParticipationAsync(Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<IReadOnlyList<ExamResultsSummaryDto>> GetResultsSummaryAsync(Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<IReadOnlyList<StudentActivitySummaryDto>> GetActivityAsync(Guid actorId, UserRole actorRole, CancellationToken ct = default);
}
