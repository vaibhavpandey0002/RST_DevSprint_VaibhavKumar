using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Dashboard;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Services;

public class DashboardService : IDashboardService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public DashboardService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public async Task<DashboardSummaryDto> GetSummaryAsync(Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var now = _timeProvider.GetUtcNow().UtcDateTime;

        var examsQuery = _db.Examinations.AsNoTracking().AsQueryable();
        var attemptsQuery = _db.ExamAttempts.AsNoTracking().AsQueryable();

        if (actorRole == UserRole.Examiner)
        {
            examsQuery = examsQuery.Where(e => e.CreatedById == actorId);
            attemptsQuery = attemptsQuery.Where(a => a.Examination.CreatedById == actorId);
        }

        var examWindows = await examsQuery
            .Select(e => new { e.StartTimeUtc, e.EndTimeUtc })
            .ToListAsync(ct);

        var totalStudents = await _db.Users.AsNoTracking().CountAsync(u => u.Role == UserRole.Student && u.IsActive, ct);
        var totalExaminers = actorRole == UserRole.Administrator
            ? await _db.Users.AsNoTracking().CountAsync(u => u.Role == UserRole.Examiner && u.IsActive, ct)
            : 1;

        var attemptStats = await attemptsQuery
            .GroupBy(_ => 1)
            .Select(g => new
            {
                Total = g.Count(),
                Terminated = g.Count(a => a.Status == AttemptStatus.Terminated)
            })
            .FirstOrDefaultAsync(ct);

        return new DashboardSummaryDto
        {
            TotalStudents = totalStudents,
            TotalExaminers = totalExaminers,
            TotalExams = examWindows.Count,
            UpcomingExams = examWindows.Count(e => now < e.StartTimeUtc),
            ActiveExams = examWindows.Count(e => now >= e.StartTimeUtc && now < e.EndTimeUtc),
            CompletedExams = examWindows.Count(e => now >= e.EndTimeUtc),
            TotalAttempts = attemptStats?.Total ?? 0,
            TerminatedAttempts = attemptStats?.Terminated ?? 0
        };
    }

    public async Task<IReadOnlyList<ExamParticipationDto>> GetParticipationAsync(Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var examsQuery = _db.Examinations.AsNoTracking().AsQueryable();
        if (actorRole == UserRole.Examiner)
        {
            examsQuery = examsQuery.Where(e => e.CreatedById == actorId);
        }

        var exams = await examsQuery
            .OrderByDescending(e => e.StartTimeUtc)
            .Select(e => new
            {
                e.Id,
                e.Title,
                AssignedCount = e.ExamAssignments.Count,
                StartedCount = e.ExamAttempts.Count,
                SubmittedCount = e.ExamAttempts.Count(a => a.Status == AttemptStatus.Submitted),
                AutoSubmittedCount = e.ExamAttempts.Count(a => a.Status == AttemptStatus.AutoSubmitted),
                TerminatedCount = e.ExamAttempts.Count(a => a.Status == AttemptStatus.Terminated)
            })
            .ToListAsync(ct);

        return exams.Select(e => new ExamParticipationDto
        {
            ExamId = e.Id,
            ExamTitle = e.Title,
            AssignedCount = e.AssignedCount,
            StartedCount = e.StartedCount,
            SubmittedCount = e.SubmittedCount,
            AutoSubmittedCount = e.AutoSubmittedCount,
            TerminatedCount = e.TerminatedCount
        }).ToList();
    }

    public async Task<IReadOnlyList<ExamResultsSummaryDto>> GetResultsSummaryAsync(Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var resultsQuery = _db.ExamResults.AsNoTracking().AsQueryable();
        if (actorRole == UserRole.Examiner)
        {
            resultsQuery = resultsQuery.Where(r => r.Examination.CreatedById == actorId);
        }

        var grouped = await resultsQuery
            .GroupBy(r => new { r.ExamId, r.Examination.Title })
            .Select(g => new
            {
                g.Key.ExamId,
                g.Key.Title,
                TotalEvaluated = g.Count(),
                PassedCount = g.Count(r => r.IsPassed),
                FailedCount = g.Count(r => !r.IsPassed),
                TerminatedCount = g.Count(r => r.IsTerminated),
                AvgPercentage = g.Average(r => r.Percentage)
            })
            .ToListAsync(ct);

        return grouped
            .OrderBy(g => g.Title)
            .Select(g => new ExamResultsSummaryDto
            {
                ExamId = g.ExamId,
                ExamTitle = g.Title,
                TotalEvaluated = g.TotalEvaluated,
                PassedCount = g.PassedCount,
                FailedCount = g.FailedCount,
                TerminatedCount = g.TerminatedCount,
                AveragePercentage = Math.Round(g.AvgPercentage, 2, MidpointRounding.AwayFromZero)
            })
            .ToList();
    }

    public async Task<IReadOnlyList<StudentActivitySummaryDto>> GetActivityAsync(Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var logsQuery = _db.ExamActivityLogs.AsNoTracking().AsQueryable();
        var attemptsQuery = _db.ExamAttempts.AsNoTracking().AsQueryable();

        if (actorRole == UserRole.Examiner)
        {
            logsQuery = logsQuery.Where(l => l.Examination.CreatedById == actorId);
            attemptsQuery = attemptsQuery.Where(a => a.Examination.CreatedById == actorId);
        }

        var logGroups = await logsQuery
            .GroupBy(l => new { l.StudentId, l.Student.FullName, l.Student.Email })
            .Select(g => new
            {
                g.Key.StudentId,
                g.Key.FullName,
                g.Key.Email,
                TabSwitchCount = g.Count(l => l.EventType == ActivityEventType.TabSwitch),
                WindowBlurCount = g.Count(l => l.EventType == ActivityEventType.WindowBlur),
                FullscreenExitCount = g.Count(l => l.EventType == ActivityEventType.FullscreenExit),
                CopyPasteCutCount = g.Count(l => l.EventType == ActivityEventType.Copy || l.EventType == ActivityEventType.Paste || l.EventType == ActivityEventType.Cut),
                ContextMenuCount = g.Count(l => l.EventType == ActivityEventType.ContextMenu),
                RestrictedShortcutCount = g.Count(l => l.EventType == ActivityEventType.RestrictedShortcut),
                PageReloadCount = g.Count(l => l.EventType == ActivityEventType.PageReload),
                TotalViolations = g.Count(l => l.CountedAsViolation)
            })
            .ToListAsync(ct);

        var terminatedByStudent = await attemptsQuery
            .Where(a => a.Status == AttemptStatus.Terminated)
            .GroupBy(a => a.StudentId)
            .Select(g => new { StudentId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.StudentId, x => x.Count, ct);

        return logGroups
            .OrderByDescending(g => g.TotalViolations)
            .ThenBy(g => g.FullName)
            .Select(g => new StudentActivitySummaryDto
            {
                StudentId = g.StudentId,
                StudentName = g.FullName,
                StudentEmail = g.Email,
                TabSwitchCount = g.TabSwitchCount,
                WindowBlurCount = g.WindowBlurCount,
                FullscreenExitCount = g.FullscreenExitCount,
                CopyPasteCutCount = g.CopyPasteCutCount,
                ContextMenuCount = g.ContextMenuCount,
                RestrictedShortcutCount = g.RestrictedShortcutCount,
                PageReloadCount = g.PageReloadCount,
                TotalViolations = g.TotalViolations,
                TerminatedAttempts = terminatedByStudent.GetValueOrDefault(g.StudentId, 0)
            })
            .ToList();
    }
}
