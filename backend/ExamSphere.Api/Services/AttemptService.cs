using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Attempts;
using ExamSphere.Api.DTOs.Questions;
using ExamSphere.Api.DTOs.Results;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Services;

public class AttemptService : IAttemptService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<AttemptService> _logger;

    public AttemptService(AppDbContext db, TimeProvider timeProvider, ILogger<AttemptService> logger)
    {
        _db = db;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    public async Task<(AttemptDetailDto Attempt, bool Created)> StartOrResumeAsync(Guid examId, Guid studentId, CancellationToken ct = default)
    {
        var now = _timeProvider.GetUtcNow().UtcDateTime;

        var exam = await _db.Examinations
            .AsNoTracking()
            .Include(e => e.Subject)
            .FirstOrDefaultAsync(e => e.Id == examId && e.IsPublished, ct)
            ?? throw new NotFoundException("Examination not found or not published.");

        var isAssigned = await _db.ExamAssignments.AnyAsync(ea => ea.ExamId == examId && ea.StudentId == studentId, ct);
        if (!isAssigned)
        {
            throw new ForbiddenException("You are not assigned to this examination.");
        }

        // Check existing attempt first so terminated/submitted attempts always return their specific conflict message
        var existing = await _db.ExamAttempts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.ExamId == examId && a.StudentId == studentId, ct);

        if (existing is not null)
        {
            var refreshed = await EnsureNotExpiredAsync(existing.Id, ct);
            ValidateResumableOrThrow(refreshed);
            var resumedDto = await BuildAttemptDetailDtoAsync(refreshed, isResumed: true, ct);
            return (resumedDto, false);
        }

        if (now < exam.StartTimeUtc)
        {
            throw new ConflictException("Exam has not started yet.");
        }

        if (now >= exam.EndTimeUtc)
        {
            throw new ConflictException("Exam has ended.");
        }

        // Effective deadline is computed once at start and stored so every read/worker uses the exact same cutoff
        var deadlineUtc = ComputeDeadlineUtc(exam, now);

        var attempt = new ExamAttempt
        {
            Id = Guid.NewGuid(),
            ExamId = exam.Id,
            StudentId = studentId,
            StartedAtUtc = now,
            DeadlineUtc = deadlineUtc,
            Status = AttemptStatus.InProgress,
            ViolationCount = 0
        };

        _db.ExamAttempts.Add(attempt);
        try
        {
            await _db.SaveChangesAsync(ct);
            var createdDto = await BuildAttemptDetailDtoAsync(attempt, isResumed: false, ct);
            return (createdDto, true);
        }
        catch (DbUpdateException)
        {
            // Unique index (ExamId, StudentId) race: detach our failed entity and reload the winner
            _db.Entry(attempt).State = EntityState.Detached;
            var winner = await _db.ExamAttempts
                .AsNoTracking()
                .FirstOrDefaultAsync(a => a.ExamId == examId && a.StudentId == studentId, ct)
                ?? throw new ConflictException("Could not start examination attempt.");

            var refreshed = await EnsureNotExpiredAsync(winner.Id, ct);
            ValidateResumableOrThrow(refreshed);
            var resumedDto = await BuildAttemptDetailDtoAsync(refreshed, isResumed: true, ct);
            return (resumedDto, false);
        }
    }

    public async Task<AttemptDetailDto> GetAttemptAsync(Guid attemptId, Guid studentId, CancellationToken ct = default)
    {
        var attempt = await _db.ExamAttempts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == attemptId, ct)
            ?? throw new NotFoundException("Attempt not found.");

        if (attempt.StudentId != studentId)
        {
            throw new ForbiddenException("You cannot access another student's attempt.");
        }

        attempt = await EnsureNotExpiredAsync(attempt.Id, ct);
        return await BuildAttemptDetailDtoAsync(attempt, isResumed: true, ct);
    }

    public async Task<SavedAnswerDto> SaveAnswerAsync(
        Guid attemptId,
        Guid questionId,
        SaveAnswerRequest request,
        Guid studentId,
        CancellationToken ct = default)
    {
        var attempt = await _db.ExamAttempts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == attemptId, ct)
            ?? throw new NotFoundException("Attempt not found.");

        if (attempt.StudentId != studentId)
        {
            throw new ForbiddenException("You cannot modify another student's attempt.");
        }

        attempt = await EnsureNotExpiredAsync(attempt.Id, ct);

        if (attempt.Status != AttemptStatus.InProgress)
        {
            throw new ConflictException($"Attempt finalized ({attempt.Status}). Answers can no longer be saved.");
        }

        var questionInExam = await _db.ExamQuestions
            .AsNoTracking()
            .AnyAsync(eq => eq.ExamId == attempt.ExamId && eq.QuestionId == questionId, ct);

        if (!questionInExam)
        {
            throw new NotFoundException("Question does not belong to this examination.");
        }

        if (request.SelectedOptionId.HasValue)
        {
            var optionBelongs = await _db.QuestionOptions
                .AsNoTracking()
                .AnyAsync(o => o.Id == request.SelectedOptionId.Value && o.QuestionId == questionId, ct);

            if (!optionBelongs)
            {
                throw new UnprocessableEntityException("Selected option does not belong to the specified question.");
            }
        }

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var existingAnswer = await _db.StudentAnswers
            .FirstOrDefaultAsync(sa => sa.AttemptId == attemptId && sa.QuestionId == questionId, ct);

        if (existingAnswer is null)
        {
            existingAnswer = new StudentAnswer
            {
                Id = Guid.NewGuid(),
                AttemptId = attemptId,
                QuestionId = questionId,
                SelectedOptionId = request.SelectedOptionId,
                AnsweredAtUtc = now,
                UpdatedAtUtc = now
            };
            _db.StudentAnswers.Add(existingAnswer);
        }
        else
        {
            existingAnswer.SelectedOptionId = request.SelectedOptionId;
            existingAnswer.UpdatedAtUtc = now;
        }

        await _db.SaveChangesAsync(ct);

        return new SavedAnswerDto
        {
            QuestionId = existingAnswer.QuestionId,
            SelectedOptionId = existingAnswer.SelectedOptionId,
            AnsweredAtUtc = existingAnswer.AnsweredAtUtc,
            UpdatedAtUtc = existingAnswer.UpdatedAtUtc
        };
    }

    public async Task<IReadOnlyList<SavedAnswerDto>> GetAnswersAsync(Guid attemptId, Guid studentId, CancellationToken ct = default)
    {
        var attempt = await _db.ExamAttempts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == attemptId, ct)
            ?? throw new NotFoundException("Attempt not found.");

        if (attempt.StudentId != studentId)
        {
            throw new ForbiddenException("You cannot access another student's attempt.");
        }

        await EnsureNotExpiredAsync(attempt.Id, ct);

        return await _db.StudentAnswers
            .AsNoTracking()
            .Where(sa => sa.AttemptId == attemptId)
            .Select(sa => new SavedAnswerDto
            {
                QuestionId = sa.QuestionId,
                SelectedOptionId = sa.SelectedOptionId,
                AnsweredAtUtc = sa.AnsweredAtUtc,
                UpdatedAtUtc = sa.UpdatedAtUtc
            })
            .ToListAsync(ct);
    }

    public async Task<AttemptSubmissionDto> SubmitAsync(Guid attemptId, Guid studentId, CancellationToken ct = default)
    {
        var attempt = await _db.ExamAttempts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == attemptId, ct)
            ?? throw new NotFoundException("Attempt not found.");

        if (attempt.StudentId != studentId)
        {
            throw new ForbiddenException("You cannot submit another student's attempt.");
        }

        attempt = await EnsureNotExpiredAsync(attempt.Id, ct);

        if (attempt.Status != AttemptStatus.InProgress)
        {
            throw new ConflictException($"Attempt has already been finalized ({attempt.Status}).");
        }

        await FinalizeAttemptAsync(attemptId, AttemptStatus.Submitted, FinalizedReason.Manual, null, ct);

        var finalized = await _db.ExamAttempts
            .AsNoTracking()
            .Include(a => a.Examination).ThenInclude(e => e.Subject)
            .Include(a => a.Student)
            .Include(a => a.ExamResult)
            .FirstAsync(a => a.Id == attemptId, ct);

        ExamResultDto? resultDto = null;
        if (finalized.Examination.IsResultPublished && finalized.ExamResult is not null)
        {
            var r = finalized.ExamResult;
            resultDto = new ExamResultDto
            {
                Id = r.Id,
                AttemptId = r.AttemptId,
                ExamId = r.ExamId,
                ExamTitle = finalized.Examination.Title,
                SubjectName = finalized.Examination.Subject.Name,
                StudentId = r.StudentId,
                StudentName = finalized.Student.FullName,
                StudentEmail = finalized.Student.Email,
                TotalMarks = r.TotalMarks,
                PassingMarks = finalized.Examination.PassingMarks,
                MarksObtained = r.MarksObtained,
                Percentage = r.Percentage,
                IsPassed = r.IsPassed,
                CorrectCount = r.CorrectCount,
                WrongCount = r.WrongCount,
                UnansweredCount = r.UnansweredCount,
                IsTerminated = r.IsTerminated,
                TerminationReason = finalized.TerminationReason,
                AttemptStatus = finalized.Status,
                FinalizedReason = finalized.FinalizedReason,
                ViolationCount = finalized.ViolationCount,
                StartedAtUtc = finalized.StartedAtUtc,
                SubmittedAtUtc = finalized.SubmittedAtUtc,
                EvaluatedAtUtc = r.EvaluatedAtUtc
            };
        }

        return new AttemptSubmissionDto
        {
            AttemptId = finalized.Id,
            ExamId = finalized.ExamId,
            Status = finalized.Status,
            FinalizedReason = finalized.FinalizedReason,
            SubmittedAtUtc = finalized.SubmittedAtUtc,
            IsResultPublished = finalized.Examination.IsResultPublished,
            Result = resultDto
        };
    }

    public async Task<ExamAttempt> EnsureNotExpiredAsync(Guid attemptId, CancellationToken ct = default)
    {
        var attempt = await _db.ExamAttempts
            .AsNoTracking()
            .Include(a => a.Examination)
            .FirstOrDefaultAsync(a => a.Id == attemptId, ct)
            ?? throw new NotFoundException("Attempt not found.");

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        if (attempt.Status == AttemptStatus.InProgress && now >= attempt.DeadlineUtc)
        {
            var reason = attempt.Examination.TimingMode == TimingMode.FixedWindow ||
                         attempt.DeadlineUtc >= attempt.Examination.EndTimeUtc
                ? FinalizedReason.ExamEnded
                : FinalizedReason.DurationExpired;

            await FinalizeAttemptAsync(attemptId, AttemptStatus.AutoSubmitted, reason, null, ct);

            attempt = await _db.ExamAttempts
                .AsNoTracking()
                .Include(a => a.Examination)
                .FirstAsync(a => a.Id == attemptId, ct);
        }

        return attempt;
    }

    public async Task<ExamResult> FinalizeAttemptAsync(
        Guid attemptId,
        AttemptStatus targetStatus,
        FinalizedReason reason,
        string? terminationReason = null,
        CancellationToken ct = default)
    {
        var now = _timeProvider.GetUtcNow().UtcDateTime;

        await using var transaction = await _db.Database.BeginTransactionAsync(ct);

        var attemptInfo = await _db.ExamAttempts
            .AsNoTracking()
            .Include(a => a.Examination)
            .FirstOrDefaultAsync(a => a.Id == attemptId, ct)
            ?? throw new NotFoundException("Attempt not found.");

        // For automatic finalization, SubmittedAtUtc is pinned to DeadlineUtc (e.g. exact 12:00:00)
        // regardless of when the background worker or lazy check executed.
        var submittedAtUtc = targetStatus == AttemptStatus.AutoSubmitted
            ? attemptInfo.DeadlineUtc
            : now;

        var rowsAffected = await _db.ExamAttempts
            .Where(a => a.Id == attemptId && a.Status == AttemptStatus.InProgress)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(a => a.Status, targetStatus)
                .SetProperty(a => a.FinalizedReason, reason)
                .SetProperty(a => a.SubmittedAtUtc, submittedAtUtc)
                .SetProperty(a => a.TerminationReason, terminationReason), ct);

        if (rowsAffected == 0)
        {
            // Another concurrent request or the background worker already claimed and finalized this attempt.
            await transaction.RollbackAsync(ct);
            var existingResult = await _db.ExamResults
                .AsNoTracking()
                .FirstOrDefaultAsync(r => r.AttemptId == attemptId, ct);

            if (existingResult is not null)
            {
                return existingResult;
            }

            // Rare race: claim committed or in-flight; re-read briefly
            throw new ConflictException("Attempt is already finalized.");
        }

        var exam = attemptInfo.Examination;
        var examQuestions = await _db.ExamQuestions
            .AsNoTracking()
            .Include(eq => eq.Question)
            .ThenInclude(q => q.Options)
            .Where(eq => eq.ExamId == exam.Id)
            .ToListAsync(ct);

        var answers = await _db.StudentAnswers
            .AsNoTracking()
            .Where(sa => sa.AttemptId == attemptId)
            .ToDictionaryAsync(sa => sa.QuestionId, ct);

        int correctCount = 0;
        int wrongCount = 0;
        int unansweredCount = 0;
        decimal marksObtained = 0m;

        foreach (var eq in examQuestions)
        {
            var questionMarks = eq.MarksOverride ?? eq.Question.Marks;
            if (!answers.TryGetValue(eq.QuestionId, out var answer) || !answer.SelectedOptionId.HasValue)
            {
                unansweredCount++;
                marksObtained += exam.UnansweredMarks;
                continue;
            }

            var selectedOption = eq.Question.Options.FirstOrDefault(o => o.Id == answer.SelectedOptionId.Value);
            if (selectedOption is not null && selectedOption.IsCorrect)
            {
                correctCount++;
                marksObtained += questionMarks;
            }
            else
            {
                wrongCount++;
                marksObtained -= exam.NegativeMarkPerWrong;
            }
        }

        marksObtained = Math.Max(0m, marksObtained);
        var percentage = exam.TotalMarks > 0m
            ? Math.Round((marksObtained / exam.TotalMarks) * 100m, 2, MidpointRounding.AwayFromZero)
            : 0m;

        var isTerminated = targetStatus == AttemptStatus.Terminated;
        // Terminated attempts always fail regardless of marks, though marksObtained is preserved for examiner review
        var isPassed = !isTerminated && marksObtained >= exam.PassingMarks;

        var result = new ExamResult
        {
            Id = Guid.NewGuid(),
            AttemptId = attemptId,
            ExamId = exam.Id,
            StudentId = attemptInfo.StudentId,
            TotalMarks = exam.TotalMarks,
            MarksObtained = marksObtained,
            Percentage = percentage,
            IsPassed = isPassed,
            CorrectCount = correctCount,
            WrongCount = wrongCount,
            UnansweredCount = unansweredCount,
            IsTerminated = isTerminated,
            EvaluatedAtUtc = now
        };

        _db.ExamResults.Add(result);
        try
        {
            await _db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return result;
        }
        catch (DbUpdateException ex)
        {
            _logger.LogWarning(ex, "Duplicate result insertion prevented for attempt {AttemptId}", attemptId);
            await transaction.RollbackAsync(ct);
            return await _db.ExamResults.AsNoTracking().FirstAsync(r => r.AttemptId == attemptId, ct);
        }
    }

    public static DateTime ComputeDeadlineUtc(Examination exam, DateTime startedAtUtc)
    {
        if (exam.TimingMode == TimingMode.FixedWindow)
        {
            return exam.EndTimeUtc;
        }

        var durationDeadline = startedAtUtc.AddMinutes(exam.DurationMinutes ?? 0);
        return durationDeadline < exam.EndTimeUtc ? durationDeadline : exam.EndTimeUtc;
    }

    private static void ValidateResumableOrThrow(ExamAttempt attempt)
    {
        if (attempt.Status == AttemptStatus.Terminated)
        {
            throw new ConflictException("Attempt was terminated due to a policy violation and cannot be retaken.");
        }

        if (attempt.Status is AttemptStatus.Submitted or AttemptStatus.AutoSubmitted)
        {
            throw new ConflictException("Already submitted.");
        }
    }

    private async Task<AttemptDetailDto> BuildAttemptDetailDtoAsync(ExamAttempt attempt, bool isResumed, CancellationToken ct)
    {
        var now = _timeProvider.GetUtcNow().UtcDateTime;

        var exam = await _db.Examinations
            .AsNoTracking()
            .Include(e => e.Subject)
            .FirstAsync(e => e.Id == attempt.ExamId, ct);

        // When terminated or finalized, never send questions
        IReadOnlyList<StudentQuestionDto> questions = Array.Empty<StudentQuestionDto>();
        if (attempt.Status == AttemptStatus.InProgress)
        {
            questions = await _db.ExamQuestions
                .AsNoTracking()
                .Where(eq => eq.ExamId == attempt.ExamId)
                .OrderBy(eq => eq.DisplayOrder)
                .Select(eq => new StudentQuestionDto
                {
                    QuestionId = eq.QuestionId,
                    DisplayOrder = eq.DisplayOrder,
                    Text = eq.Question.Text,
                    Difficulty = eq.Question.Difficulty,
                    Marks = eq.MarksOverride ?? eq.Question.Marks,
                    Options = eq.Question.Options
                        .OrderBy(o => o.DisplayOrder)
                        .Select(o => new StudentQuestionOptionDto
                        {
                            Id = o.Id,
                            Text = o.Text,
                            DisplayOrder = o.DisplayOrder
                        })
                        .ToList()
                })
                .ToListAsync(ct);
        }

        var savedAnswers = await _db.StudentAnswers
            .AsNoTracking()
            .Where(sa => sa.AttemptId == attempt.Id)
            .Select(sa => new SavedAnswerDto
            {
                QuestionId = sa.QuestionId,
                SelectedOptionId = sa.SelectedOptionId,
                AnsweredAtUtc = sa.AnsweredAtUtc,
                UpdatedAtUtc = sa.UpdatedAtUtc
            })
            .ToListAsync(ct);

        return new AttemptDetailDto
        {
            AttemptId = attempt.Id,
            ExamId = exam.Id,
            ExamTitle = exam.Title,
            SubjectName = exam.Subject.Name,
            TimingMode = exam.TimingMode,
            StartTimeUtc = exam.StartTimeUtc,
            EndTimeUtc = exam.EndTimeUtc,
            StartedAtUtc = attempt.StartedAtUtc,
            DeadlineUtc = attempt.DeadlineUtc,
            ServerNowUtc = now,
            Status = attempt.Status,
            FinalizedReason = attempt.FinalizedReason,
            SubmittedAtUtc = attempt.SubmittedAtUtc,
            EnforceProctoring = exam.EnforceProctoring,
            MaxViolations = exam.MaxViolations,
            RequireFullscreen = exam.RequireFullscreen,
            ViolationCount = attempt.ViolationCount,
            TerminationReason = attempt.TerminationReason,
            TotalMarks = exam.TotalMarks,
            IsResumed = isResumed,
            Questions = questions,
            SavedAnswers = savedAnswers
        };
    }
}
