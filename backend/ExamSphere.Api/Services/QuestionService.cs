using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Questions;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Services;

public class QuestionService : IQuestionService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public QuestionService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public async Task<PagedResult<QuestionDetailDto>> GetQuestionsAsync(
        QuestionQueryParams query,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 100);

        var q = _db.Questions
            .AsNoTracking()
            .Where(qn => qn.IsActive);

        if (actorRole == UserRole.Examiner)
        {
            q = q.Where(qn => qn.CreatedById == actorId);
        }

        if (query.SubjectId.HasValue)
        {
            q = q.Where(qn => qn.SubjectId == query.SubjectId.Value);
        }

        if (query.Difficulty.HasValue)
        {
            q = q.Where(qn => qn.Difficulty == query.Difficulty.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(qn => qn.Text.ToLower().Contains(term));
        }

        var totalCount = await q.CountAsync(ct);

        var items = await q
            .OrderByDescending(qn => qn.CreatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(qn => new QuestionDetailDto
            {
                Id = qn.Id,
                SubjectId = qn.SubjectId,
                SubjectName = qn.Subject.Name,
                SubjectCode = qn.Subject.Code,
                Text = qn.Text,
                Difficulty = qn.Difficulty,
                Marks = qn.Marks,
                Explanation = qn.Explanation,
                IsActive = qn.IsActive,
                CreatedById = qn.CreatedById,
                CreatedByName = qn.CreatedBy.FullName,
                CreatedAtUtc = qn.CreatedAtUtc,
                UpdatedAtUtc = qn.UpdatedAtUtc,
                Options = qn.Options
                    .OrderBy(o => o.DisplayOrder)
                    .Select(o => new QuestionOptionDetailDto
                    {
                        Id = o.Id,
                        Text = o.Text,
                        IsCorrect = o.IsCorrect,
                        DisplayOrder = o.DisplayOrder
                    })
                    .ToList()
            })
            .ToListAsync(ct);

        return new PagedResult<QuestionDetailDto>
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount
        };
    }

    public async Task<QuestionDetailDto> GetQuestionByIdAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var question = await _db.Questions
            .AsNoTracking()
            .Include(qn => qn.Subject)
            .Include(qn => qn.CreatedBy)
            .Include(qn => qn.Options)
            .FirstOrDefaultAsync(qn => qn.Id == id && qn.IsActive, ct)
            ?? throw new NotFoundException("Question not found.");

        EnsureOwnership(question, actorId, actorRole);

        return MapDetail(question);
    }

    public async Task<QuestionDetailDto> CreateQuestionAsync(CreateQuestionRequest request, Guid actorId, CancellationToken ct = default)
    {
        var subject = await _db.Subjects.AsNoTracking().FirstOrDefaultAsync(s => s.Id == request.SubjectId && s.IsActive, ct)
            ?? throw new NotFoundException("Subject not found or inactive.");

        ValidateOptionConstraints(request.Options);

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var question = new Question
        {
            Id = Guid.NewGuid(),
            SubjectId = subject.Id,
            Text = request.Text.Trim(),
            Difficulty = request.Difficulty,
            Marks = request.Marks,
            Explanation = request.Explanation?.Trim(),
            IsActive = true,
            CreatedById = actorId,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            Options = request.Options
                .OrderBy(o => o.DisplayOrder)
                .Select(o => new QuestionOption
                {
                    Id = Guid.NewGuid(),
                    Text = o.Text.Trim(),
                    IsCorrect = o.IsCorrect,
                    DisplayOrder = o.DisplayOrder
                })
                .ToList()
        };

        _db.Questions.Add(question);
        await _db.SaveChangesAsync(ct);

        return await GetQuestionByIdAsync(question.Id, actorId, UserRole.Administrator, ct);
    }

    public async Task<QuestionDetailDto> UpdateQuestionAsync(Guid id, UpdateQuestionRequest request, Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var question = await _db.Questions
            .Include(qn => qn.Options)
            .FirstOrDefaultAsync(qn => qn.Id == id && qn.IsActive, ct)
            ?? throw new NotFoundException("Question not found.");

        EnsureOwnership(question, actorId, actorRole);

        var hasAttempts = await _db.ExamQuestions
            .Where(eq => eq.QuestionId == id)
            .AnyAsync(eq => eq.Examination.ExamAttempts.Any(), ct);

        if (hasAttempts)
        {
            throw new ConflictException("Cannot edit a question that is already used in an examination with student attempts.");
        }

        if (!await _db.Subjects.AnyAsync(s => s.Id == request.SubjectId && s.IsActive, ct))
        {
            throw new NotFoundException("Subject not found or inactive.");
        }

        ValidateOptionConstraints(request.Options);

        question.SubjectId = request.SubjectId;
        question.Text = request.Text.Trim();
        question.Difficulty = request.Difficulty;
        question.Marks = request.Marks;
        question.Explanation = request.Explanation?.Trim();
        question.UpdatedAtUtc = _timeProvider.GetUtcNow().UtcDateTime;

        _db.QuestionOptions.RemoveRange(question.Options);
        question.Options = request.Options
            .OrderBy(o => o.DisplayOrder)
            .Select(o => new QuestionOption
            {
                Id = Guid.NewGuid(),
                QuestionId = question.Id,
                Text = o.Text.Trim(),
                IsCorrect = o.IsCorrect,
                DisplayOrder = o.DisplayOrder
            })
            .ToList();

        await _db.SaveChangesAsync(ct);

        return await GetQuestionByIdAsync(id, actorId, actorRole, ct);
    }

    public async Task DeleteQuestionAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var question = await _db.Questions
            .FirstOrDefaultAsync(qn => qn.Id == id && qn.IsActive, ct)
            ?? throw new NotFoundException("Question not found.");

        EnsureOwnership(question, actorId, actorRole);

        var isUsedInExam = await _db.ExamQuestions.AnyAsync(eq => eq.QuestionId == id, ct);
        if (isUsedInExam)
        {
            question.IsActive = false;
            question.UpdatedAtUtc = _timeProvider.GetUtcNow().UtcDateTime;
        }
        else
        {
            _db.Questions.Remove(question);
        }

        await _db.SaveChangesAsync(ct);
    }

    private static void EnsureOwnership(Question question, Guid actorId, UserRole actorRole)
    {
        if (actorRole != UserRole.Administrator && question.CreatedById != actorId)
        {
            throw new ForbiddenException("You can only access or modify questions that you created.");
        }
    }

    private static void ValidateOptionConstraints(IReadOnlyCollection<QuestionOptionInputDto> options)
    {
        if (options.Count != 4)
        {
            throw new UnprocessableEntityException("Each question must have exactly 4 options.");
        }

        if (options.Count(o => o.IsCorrect) != 1)
        {
            throw new UnprocessableEntityException("Each question must have exactly 1 correct option.");
        }
    }

    private static QuestionDetailDto MapDetail(Question q) => new()
    {
        Id = q.Id,
        SubjectId = q.SubjectId,
        SubjectName = q.Subject.Name,
        SubjectCode = q.Subject.Code,
        Text = q.Text,
        Difficulty = q.Difficulty,
        Marks = q.Marks,
        Explanation = q.Explanation,
        IsActive = q.IsActive,
        CreatedById = q.CreatedById,
        CreatedByName = q.CreatedBy.FullName,
        CreatedAtUtc = q.CreatedAtUtc,
        UpdatedAtUtc = q.UpdatedAtUtc,
        Options = q.Options
            .OrderBy(o => o.DisplayOrder)
            .Select(o => new QuestionOptionDetailDto
            {
                Id = o.Id,
                Text = o.Text,
                IsCorrect = o.IsCorrect,
                DisplayOrder = o.DisplayOrder
            })
            .ToList()
    };
}
