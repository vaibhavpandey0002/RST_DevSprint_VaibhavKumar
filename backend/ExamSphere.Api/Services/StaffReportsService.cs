using System.Text;
using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Reports;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Services;

public class StaffReportsService : IStaffReportsService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public StaffReportsService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public async Task<IReadOnlyList<LiveMonitorAttemptDto>> GetLiveAttemptsAsync(
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var now = _timeProvider.GetUtcNow().UtcDateTime;

        var query = _db.ExamAttempts
            .AsNoTracking()
            .Where(a => a.Status == AttemptStatus.InProgress && a.DeadlineUtc > now);

        if (actorRole == UserRole.Examiner)
        {
            query = query.Where(a => a.Examination.CreatedById == actorId);
        }

        return await query
            .OrderBy(a => a.DeadlineUtc)
            .Select(a => new LiveMonitorAttemptDto
            {
                AttemptId = a.Id,
                ExamId = a.ExamId,
                ExamTitle = a.Examination.Title,
                SubjectCode = a.Examination.Subject.Code,
                StudentId = a.StudentId,
                StudentName = a.Student.FullName,
                StudentEmail = a.Student.Email,
                StartedAtUtc = a.StartedAtUtc,
                DeadlineUtc = a.DeadlineUtc,
                ServerNowUtc = now,
                AnsweredCount = a.StudentAnswers.Count(sa => sa.SelectedOptionId != null),
                TotalQuestions = a.Examination.ExamQuestions.Count,
                ViolationCount = a.ViolationCount,
                MaxViolations = a.Examination.MaxViolations,
                LastHeartbeatAtUtc = a.LastHeartbeatAtUtc
            })
            .ToListAsync(ct);
    }

    public async Task<ExamAnalyticsDto> GetExamAnalyticsAsync(
        Guid examId,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var exam = await _db.Examinations
            .AsNoTracking()
            .Include(e => e.Subject)
            .FirstOrDefaultAsync(e => e.Id == examId, ct)
            ?? throw new NotFoundException("Examination not found.");

        if (actorRole != UserRole.Administrator && exam.CreatedById != actorId)
        {
            throw new ForbiddenException("You can only view analytics for examinations you created.");
        }

        var results = await _db.ExamResults
            .AsNoTracking()
            .Where(r => r.ExamId == examId)
            .Select(r => new
            {
                r.Percentage,
                r.IsPassed,
                r.IsTerminated,
                r.Attempt.StartedAtUtc,
                r.Attempt.SubmittedAtUtc,
                r.Attempt.DeadlineUtc
            })
            .ToListAsync(ct);

        var sortedScores = results.Select(r => r.Percentage).OrderBy(x => x).ToList();
        var total = sortedScores.Count;

        decimal median = 0m;
        if (total > 0)
        {
            median = total % 2 == 1
                ? sortedScores[total / 2]
                : Math.Round((sortedScores[total / 2 - 1] + sortedScores[total / 2]) / 2m, 2);
        }

        var avgTime = total > 0
            ? Math.Round(results.Average(r => Math.Max(0, ((r.SubmittedAtUtc ?? r.DeadlineUtc) - r.StartedAtUtc).TotalMinutes)), 1)
            : 0d;

        var buckets = new[]
        {
            new ScoreBucketDto { RangeLabel = "0–20%", Count = sortedScores.Count(s => s <= 20m) },
            new ScoreBucketDto { RangeLabel = "21–40%", Count = sortedScores.Count(s => s > 20m && s <= 40m) },
            new ScoreBucketDto { RangeLabel = "41–60%", Count = sortedScores.Count(s => s > 40m && s <= 60m) },
            new ScoreBucketDto { RangeLabel = "61–80%", Count = sortedScores.Count(s => s > 60m && s <= 80m) },
            new ScoreBucketDto { RangeLabel = "81–100%", Count = sortedScores.Count(s => s > 80m) }
        };

        // Per-question difficulty breakdown
        var examQuestions = await _db.ExamQuestions
            .AsNoTracking()
            .Where(eq => eq.ExamId == examId)
            .OrderBy(eq => eq.DisplayOrder)
            .Select(eq => new
            {
                eq.QuestionId,
                eq.DisplayOrder,
                eq.Question.Text,
                eq.Question.Difficulty,
                CorrectOptionId = eq.Question.Options.Where(o => o.IsCorrect).Select(o => (Guid?)o.Id).FirstOrDefault()
            })
            .ToListAsync(ct);

        var answerStats = await _db.StudentAnswers
            .AsNoTracking()
            .Where(sa => sa.Attempt.ExamId == examId && sa.Attempt.Status != AttemptStatus.InProgress)
            .Select(sa => new { sa.QuestionId, sa.SelectedOptionId })
            .ToListAsync(ct);

        var answersByQuestion = answerStats.GroupBy(a => a.QuestionId).ToDictionary(g => g.Key, g => g.ToList());

        var questionStats = examQuestions.Select(q =>
        {
            answersByQuestion.TryGetValue(q.QuestionId, out var qAnswers);
            var responses = qAnswers?.Count(a => a.SelectedOptionId != null) ?? 0;
            var correct = q.CorrectOptionId.HasValue
                ? (qAnswers?.Count(a => a.SelectedOptionId == q.CorrectOptionId.Value) ?? 0)
                : 0;
            var denominator = Math.Max(total, responses);
            var rate = denominator > 0 ? Math.Round((decimal)correct / denominator * 100m, 1) : 0m;

            return new ExamQuestionDifficultyStatDto
            {
                QuestionId = q.QuestionId,
                DisplayOrder = q.DisplayOrder,
                Text = q.Text,
                Difficulty = q.Difficulty,
                CorrectCount = correct,
                TotalResponses = denominator,
                CorrectRatePercentage = rate
            };
        }).ToList();

        return new ExamAnalyticsDto
        {
            ExamId = exam.Id,
            ExamTitle = exam.Title,
            SubjectCode = exam.Subject.Code,
            TotalEvaluated = total,
            AveragePercentage = total > 0 ? Math.Round(sortedScores.Average(), 2) : 0m,
            MedianPercentage = median,
            HighestPercentage = total > 0 ? sortedScores[^1] : 0m,
            LowestPercentage = total > 0 ? sortedScores[0] : 0m,
            PassRatePercentage = total > 0 ? Math.Round((decimal)results.Count(r => r.IsPassed && !r.IsTerminated) / total * 100m, 1) : 0m,
            AverageTimeUsedMinutes = avgTime,
            ScoreDistribution = buckets,
            QuestionStats = questionStats
        };
    }

    public async Task<(byte[] Content, string FileName)> ExportExamResultsCsvAsync(
        Guid examId,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var exam = await _db.Examinations.AsNoTracking().FirstOrDefaultAsync(e => e.Id == examId, ct)
            ?? throw new NotFoundException("Examination not found.");

        if (actorRole != UserRole.Administrator && exam.CreatedById != actorId)
        {
            throw new ForbiddenException("You can only export results for examinations you created.");
        }

        var rows = await _db.ExamResults
            .AsNoTracking()
            .Where(r => r.ExamId == examId)
            .OrderByDescending(r => r.Percentage)
            .Select(r => new
            {
                r.Student.FullName,
                r.Student.Email,
                Status = r.Attempt.Status.ToString(),
                r.MarksObtained,
                r.TotalMarks,
                r.Percentage,
                r.IsPassed,
                r.IsTerminated,
                r.Attempt.ViolationCount,
                r.Attempt.SubmittedAtUtc
            })
            .ToListAsync(ct);

        var sb = new StringBuilder();
        sb.AppendLine("StudentName,StudentEmail,Status,MarksObtained,TotalMarks,Percentage,Passed,Terminated,Violations,SubmittedAtUtc");

        foreach (var r in rows)
        {
            sb.AppendLine(string.Join(",",
                CsvEscape(r.FullName),
                CsvEscape(r.Email),
                CsvEscape(r.Status),
                r.MarksObtained,
                r.TotalMarks,
                r.Percentage,
                r.IsPassed,
                r.IsTerminated,
                r.ViolationCount,
                r.SubmittedAtUtc?.ToString("O") ?? ""));
        }

        var slug = new string(exam.Title.ToLowerInvariant().Select(c => char.IsLetterOrDigit(c) ? c : '-').ToArray()).Trim('-');
        if (string.IsNullOrWhiteSpace(slug)) slug = "exam";
        return (Encoding.UTF8.GetBytes(sb.ToString()), $"{slug}-results.csv");
    }

    public async Task<PagedResult<AuditLogDto>> GetAuditLogsAsync(
        AuditLogQueryParams query,
        CancellationToken ct = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 100);

        var q = _db.AuditLogs.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(query.Action))
        {
            var term = query.Action.Trim().ToLowerInvariant();
            q = q.Where(a => a.Action.ToLower().Contains(term) || a.Summary.ToLower().Contains(term));
        }

        var totalCount = await q.CountAsync(ct);
        var items = await q
            .OrderByDescending(a => a.OccurredAtUtc)
            .ThenByDescending(a => a.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(a => new AuditLogDto
            {
                Id = a.Id,
                ActorId = a.ActorId,
                ActorName = a.ActorName,
                ActorEmail = a.ActorEmail,
                Action = a.Action,
                EntityType = a.EntityType,
                EntityId = a.EntityId,
                Summary = a.Summary,
                OccurredAtUtc = a.OccurredAtUtc
            })
            .ToListAsync(ct);

        return new PagedResult<AuditLogDto>
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount
        };
    }

    private static string CsvEscape(string value)
    {
        if (value.Contains(',') || value.Contains('"') || value.Contains('\n'))
        {
            return $"\"{value.Replace("\"", "\"\"")}\"";
        }
        return value;
    }
}
