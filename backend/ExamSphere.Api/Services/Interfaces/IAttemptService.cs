using ExamSphere.Api.DTOs.Attempts;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Services.Interfaces;

public interface IAttemptService
{
    Task<(AttemptDetailDto Attempt, bool Created)> StartOrResumeAsync(Guid examId, Guid studentId, CancellationToken ct = default);
    Task<AttemptDetailDto> GetAttemptAsync(Guid attemptId, Guid studentId, CancellationToken ct = default);
    Task<SavedAnswerDto> SaveAnswerAsync(Guid attemptId, Guid questionId, SaveAnswerRequest request, Guid studentId, CancellationToken ct = default);
    Task<IReadOnlyList<SavedAnswerDto>> GetAnswersAsync(Guid attemptId, Guid studentId, CancellationToken ct = default);
    Task<AttemptSubmissionDto> SubmitAsync(Guid attemptId, Guid studentId, CancellationToken ct = default);

    /// <summary>
    /// Lazy expiration check: if InProgress and now >= DeadlineUtc, finalizes as AutoSubmitted.
    /// Returns the fresh AttemptStatus after any transition.
    /// </summary>
    Task<ExamAttempt> EnsureNotExpiredAsync(Guid attemptId, CancellationToken ct = default);

    /// <summary>
    /// Idempotent, transactional atomic claim + evaluation + ExamResult creation.
    /// </summary>
    Task<ExamResult> FinalizeAttemptAsync(
        Guid attemptId,
        AttemptStatus targetStatus,
        FinalizedReason reason,
        string? terminationReason = null,
        CancellationToken ct = default);
}
