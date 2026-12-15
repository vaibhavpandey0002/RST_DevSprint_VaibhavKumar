using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Services.Interfaces;

public interface IExamService
{
    Task<PagedResult<ExamSummaryDto>> GetExamsAsync(ExamQueryParams query, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<ExamDetailDto> GetExamByIdAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<ExamDetailDto> CreateExamAsync(CreateExamRequest request, Guid actorId, CancellationToken ct = default);
    Task<ExamDetailDto> GenerateExamAsync(GenerateExamRequest request, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<ExamDetailDto> DuplicateExamAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<ExamDetailDto> UpdateExamAsync(Guid id, UpdateExamRequest request, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task DeleteExamAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<ExamDetailDto> SetExamQuestionsAsync(Guid id, SetExamQuestionsRequest request, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<ExamDetailDto> SetExamAssignmentsAsync(Guid id, SetExamAssignmentsRequest request, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<ExamDetailDto> PublishExamAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<ExamDetailDto> UnpublishExamAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<ExamDetailDto> PublishResultsAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default);

    Task<IReadOnlyList<StudentExamListItemDto>> GetStudentExamsAsync(Guid studentId, CancellationToken ct = default);
    Task<StudentExamInstructionDto> GetStudentExamInstructionsAsync(Guid examId, Guid studentId, CancellationToken ct = default);
}
