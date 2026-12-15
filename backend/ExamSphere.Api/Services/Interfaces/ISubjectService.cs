using ExamSphere.Api.DTOs.Subjects;

namespace ExamSphere.Api.Services.Interfaces;

public interface ISubjectService
{
    Task<IReadOnlyList<SubjectDto>> GetSubjectsAsync(string? search, bool includeInactive, CancellationToken ct = default);
    Task<SubjectDto> GetSubjectByIdAsync(Guid id, CancellationToken ct = default);
    Task<SubjectDto> CreateSubjectAsync(CreateSubjectRequest request, Guid actorId, CancellationToken ct = default);
    Task<SubjectDto> UpdateSubjectAsync(Guid id, UpdateSubjectRequest request, CancellationToken ct = default);
    Task DeleteSubjectAsync(Guid id, CancellationToken ct = default);
}
