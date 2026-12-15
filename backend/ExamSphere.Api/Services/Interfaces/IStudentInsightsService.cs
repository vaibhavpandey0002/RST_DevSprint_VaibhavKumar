using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.DTOs.Student;

namespace ExamSphere.Api.Services.Interfaces;

public interface IStudentInsightsService
{
    Task<StudentDashboardDto> GetDashboardAsync(Guid studentId, CancellationToken ct = default);
    Task<StudentAnalyticsDto> GetAnalyticsAsync(Guid studentId, CancellationToken ct = default);
    Task<IReadOnlyList<StudentSubjectSummaryDto>> GetSubjectsAsync(Guid studentId, CancellationToken ct = default);
    Task<IReadOnlyList<StudentExamListItemDto>> GetScheduleAsync(Guid studentId, DateTime? fromUtc, DateTime? toUtc, CancellationToken ct = default);
}
