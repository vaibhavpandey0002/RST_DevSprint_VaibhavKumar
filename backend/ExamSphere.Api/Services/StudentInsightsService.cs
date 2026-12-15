using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.DTOs.Student;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Services;

public class StudentInsightsService : IStudentInsightsService
{
    private readonly AppDbContext _db;
    private readonly IExamService _examService;
    private readonly TimeProvider _timeProvider;

    public StudentInsightsService(AppDbContext db, IExamService examService, TimeProvider timeProvider)
    {
        _db = db;
        _examService = examService;
        _timeProvider = timeProvider;
    }

    public async Task<StudentDashboardDto> GetDashboardAsync(Guid studentId, CancellationToken ct = default)
    {
        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var exams = await _examService.GetStudentExamsAsync(studentId, ct);

        var available = exams.Where(e => e.Status == StudentExamStatus.Available).ToList();
        var upcoming = exams.Where(e => e.Status == StudentExamStatus.Upcoming).OrderBy(e => e.StartTimeUtc).ToList();
        var inProgress = exams.Where(e => e.Status == StudentExamStatus.InProgress).OrderBy(e => e.DeadlineUtc).ToList();
        var completed = exams.Where(e => e.Status is StudentExamStatus.Completed or StudentExamStatus.Terminated).ToList();

        var publishedResults = await _db.ExamResults
            .AsNoTracking()
            .Where(r => r.StudentId == studentId && r.Examination.IsResultPublished)
            .OrderByDescending(r => r.EvaluatedAtUtc)
            .Select(r => new StudentRecentResultDto
            {
                ResultId = r.Id,
                AttemptId = r.AttemptId,
                ExamId = r.ExamId,
                ExamTitle = r.Examination.Title,
                SubjectCode = r.Examination.Subject.Code,
                SubjectName = r.Examination.Subject.Name,
                MarksObtained = r.MarksObtained,
                TotalMarks = r.TotalMarks,
                Percentage = r.Percentage,
                IsPassed = r.IsPassed,
                IsTerminated = r.IsTerminated,
                EvaluatedAtUtc = r.EvaluatedAtUtc
            })
            .ToListAsync(ct);

        var avgPct = publishedResults.Count > 0
            ? Math.Round(publishedResults.Average(r => r.Percentage), 2)
            : 0m;
        var passRate = publishedResults.Count > 0
            ? Math.Round((decimal)publishedResults.Count(r => r.IsPassed) / publishedResults.Count * 100m, 1)
            : 0m;

        var startDay = now.Date.AddDays(-6);
        var attemptDates = await _db.ExamAttempts
            .AsNoTracking()
            .Where(a => a.StudentId == studentId && a.StartedAtUtc >= startDay)
            .Select(a => a.StartedAtUtc)
            .ToListAsync(ct);

        var countsByDate = attemptDates
            .GroupBy(d => d.Date)
            .ToDictionary(g => g.Key, g => g.Count());

        var weekly = Enumerable.Range(0, 7)
            .Select(offset =>
            {
                var day = startDay.AddDays(offset);
                countsByDate.TryGetValue(day, out var c);
                return new WeeklyActivityPointDto
                {
                    Date = day.ToString("yyyy-MM-dd"),
                    Count = c
                };
            })
            .ToList();

        var nextExam = available.OrderBy(e => e.EndTimeUtc).FirstOrDefault() ?? upcoming.FirstOrDefault();

        return new StudentDashboardDto
        {
            AvailableCount = available.Count,
            UpcomingCount = upcoming.Count,
            InProgressCount = inProgress.Count,
            CompletedCount = completed.Count,
            AveragePercentage = avgPct,
            PassRate = passRate,
            NextExam = nextExam,
            InProgressExam = inProgress.FirstOrDefault(),
            RecentResults = publishedResults.Take(5).ToList(),
            WeeklyActivity = weekly
        };
    }

    public async Task<StudentAnalyticsDto> GetAnalyticsAsync(Guid studentId, CancellationToken ct = default)
    {
        var results = await _db.ExamResults
            .AsNoTracking()
            .Where(r => r.StudentId == studentId && r.Examination.IsResultPublished)
            .OrderBy(r => r.EvaluatedAtUtc)
            .Select(r => new
            {
                r.EvaluatedAtUtc,
                r.Percentage,
                r.IsPassed,
                r.IsTerminated,
                r.Examination.Title,
                r.Examination.SubjectId,
                SubjectCode = r.Examination.Subject.Code,
                SubjectName = r.Examination.Subject.Name,
                r.Attempt.StartedAtUtc,
                r.Attempt.SubmittedAtUtc,
                r.Attempt.DeadlineUtc,
                r.Examination.TimingMode,
                r.Examination.DurationMinutes,
                r.Examination.StartTimeUtc,
                r.Examination.EndTimeUtc
            })
            .ToListAsync(ct);

        var trend = results
            .Select(r => new ScoreTrendPointDto
            {
                Date = r.EvaluatedAtUtc.ToString("yyyy-MM-dd"),
                ExamTitle = r.Title,
                SubjectCode = r.SubjectCode,
                Percentage = r.Percentage,
                IsPassed = r.IsPassed
            })
            .ToList();

        var subjectStats = results
            .GroupBy(r => new { r.SubjectId, r.SubjectCode, r.SubjectName })
            .Select(g => new StudentSubjectStatDto
            {
                SubjectId = g.Key.SubjectId,
                SubjectCode = g.Key.SubjectCode,
                SubjectName = g.Key.SubjectName,
                AttemptCount = g.Count(),
                AveragePercentage = Math.Round(g.Average(x => x.Percentage), 2),
                BestPercentage = Math.Round(g.Max(x => x.Percentage), 2),
                PassedCount = g.Count(x => x.IsPassed)
            })
            .OrderByDescending(s => s.AveragePercentage)
            .ToList();

        var bestSubject = subjectStats.FirstOrDefault()?.SubjectName;
        var weakestSubject = subjectStats.Count > 1 ? subjectStats.Last().SubjectName : null;

        double avgUsed = 0;
        double avgAllowed = 0;
        if (results.Count > 0)
        {
            avgUsed = Math.Round(results.Average(r =>
            {
                var end = r.SubmittedAtUtc ?? r.DeadlineUtc;
                return Math.Max(0, (end - r.StartedAtUtc).TotalMinutes);
            }), 1);

            avgAllowed = Math.Round(results.Average(r =>
                r.TimingMode == TimingMode.PerStudentDuration && r.DurationMinutes.HasValue
                    ? r.DurationMinutes.Value
                    : Math.Max(1, (r.EndTimeUtc - r.StartTimeUtc).TotalMinutes)), 1);
        }

        var passedCount = results.Count(r => r.IsPassed && !r.IsTerminated);
        var terminatedCount = results.Count(r => r.IsTerminated);
        var failedCount = results.Count(r => !r.IsPassed && !r.IsTerminated);

        string summary;
        if (results.Count == 0)
        {
            summary = "Complete exams and wait for results to be published to unlock personalized performance insights.";
        }
        else if (weakestSubject is not null && bestSubject is not null)
        {
            summary = $"Strongest performance in {bestSubject} ({subjectStats.First().AveragePercentage}% avg). Focus additional practice on {weakestSubject} ({subjectStats.Last().AveragePercentage}% avg).";
        }
        else
        {
            summary = $"Across {results.Count} evaluated exam(s), your overall average is {Math.Round(results.Average(r => r.Percentage), 1)}% in {bestSubject}.";
        }

        return new StudentAnalyticsDto
        {
            ScoreTrend = trend,
            SubjectStats = subjectStats,
            PassedCount = passedCount,
            FailedCount = failedCount,
            TerminatedCount = terminatedCount,
            BestSubject = bestSubject,
            WeakestSubject = weakestSubject,
            AverageTimeUsedMinutes = avgUsed,
            AverageAllowedMinutes = avgAllowed,
            StrengthSummary = summary
        };
    }

    public async Task<IReadOnlyList<StudentSubjectSummaryDto>> GetSubjectsAsync(Guid studentId, CancellationToken ct = default)
    {
        var exams = await _examService.GetStudentExamsAsync(studentId, ct);
        var examsByCode = exams.GroupBy(e => e.SubjectCode.ToUpperInvariant())
            .ToDictionary(g => g.Key, g => g.ToList());

        var bestBySubjectId = await _db.ExamResults
            .AsNoTracking()
            .Where(r => r.StudentId == studentId && r.Examination.IsResultPublished)
            .GroupBy(r => r.Examination.SubjectId)
            .Select(g => new { SubjectId = g.Key, Best = g.Max(x => x.Percentage), Count = g.Count() })
            .ToDictionaryAsync(x => x.SubjectId, ct);

        var subjects = await _db.Subjects
            .AsNoTracking()
            .Where(s => s.IsActive)
            .OrderBy(s => s.Name)
            .ToListAsync(ct);

        return subjects.Select(s =>
        {
            examsByCode.TryGetValue(s.Code.ToUpperInvariant(), out var subExams);
            bestBySubjectId.TryGetValue(s.Id, out var stat);

            return new StudentSubjectSummaryDto
            {
                SubjectId = s.Id,
                Code = s.Code,
                Name = s.Name,
                Description = s.Description,
                AssignedExamCount = subExams?.Count ?? 0,
                AvailableExamCount = subExams?.Count(e => e.Status is StudentExamStatus.Available or StudentExamStatus.InProgress) ?? 0,
                CompletedAttemptCount = stat?.Count ?? 0,
                BestPercentage = stat is not null ? Math.Round(stat.Best, 2) : null
            };
        }).ToList();
    }

    public async Task<IReadOnlyList<StudentExamListItemDto>> GetScheduleAsync(
        Guid studentId,
        DateTime? fromUtc,
        DateTime? toUtc,
        CancellationToken ct = default)
    {
        var exams = await _examService.GetStudentExamsAsync(studentId, ct);
        var from = fromUtc.HasValue ? TimeHelper.EnsureUtc(fromUtc.Value) : (DateTime?)null;
        var to = toUtc.HasValue ? TimeHelper.EnsureUtc(toUtc.Value) : (DateTime?)null;

        return exams
            .Where(e => (!from.HasValue || e.EndTimeUtc >= from.Value) && (!to.HasValue || e.StartTimeUtc <= to.Value))
            .OrderBy(e => e.StartTimeUtc)
            .ToList();
    }
}
