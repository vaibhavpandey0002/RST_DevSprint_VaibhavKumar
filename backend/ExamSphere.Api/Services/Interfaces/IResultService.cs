using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Results;
using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Services.Interfaces;

public interface IResultService
{
    Task<IReadOnlyList<StudentResultViewDto>> GetMyResultsAsync(Guid studentId, CancellationToken ct = default);
    Task<StudentResultViewDto> GetMyResultByAttemptAsync(Guid attemptId, Guid studentId, CancellationToken ct = default);
    Task<IReadOnlyList<ExamResultDto>> GetExamResultsAsync(Guid examId, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<PagedResult<ExamResultDto>> GetAllResultsAsync(int page, int pageSize, Guid? examId, CancellationToken ct = default);
    Task<ExamResultDto> GetResultByIdAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default);
}
