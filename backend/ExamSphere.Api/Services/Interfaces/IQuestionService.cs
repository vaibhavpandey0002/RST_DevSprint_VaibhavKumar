using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Questions;
using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Services.Interfaces;

public interface IQuestionService
{
    Task<PagedResult<QuestionDetailDto>> GetQuestionsAsync(QuestionQueryParams query, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<QuestionDetailDto> GetQuestionByIdAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task<QuestionDetailDto> CreateQuestionAsync(CreateQuestionRequest request, Guid actorId, CancellationToken ct = default);
    Task<QuestionDetailDto> UpdateQuestionAsync(Guid id, UpdateQuestionRequest request, Guid actorId, UserRole actorRole, CancellationToken ct = default);
    Task DeleteQuestionAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default);
}
