using System.Text.Json;
using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Monitoring;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Services;

public class ProctoringService : IProctoringService
{
    private static readonly TimeSpan BurstDeduplicationWindow = TimeSpan.FromSeconds(2);
    private static readonly TimeSpan HeartbeatGapThreshold = TimeSpan.FromSeconds(45);

    private readonly AppDbContext _db;
    private readonly IAttemptService _attemptService;
    private readonly TimeProvider _timeProvider;

    public ProctoringService(AppDbContext db, IAttemptService attemptService, TimeProvider timeProvider)
    {
        _db = db;
        _attemptService = attemptService;
        _timeProvider = timeProvider;
    }

    public async Task<ProctoringActionResponse> RecordEventAsync(
        MonitoringEventRequest request,
        Guid studentId,
        CancellationToken ct = default)
    {
        var attempt = await _db.ExamAttempts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == request.AttemptId, ct)
            ?? throw new NotFoundException("Attempt not found.");

        if (attempt.StudentId != studentId)
        {
            throw new ForbiddenException("You cannot report monitoring events for another student's attempt.");
        }

        // Lazy-finalize if the deadline already passed before evaluating any proctoring event
        attempt = await _attemptService.EnsureNotExpiredAsync(attempt.Id, ct);

        if (attempt.Status != AttemptStatus.InProgress)
        {
            throw new ConflictException($"Attempt is already finalized ({attempt.Status}).");
        }

        return await ProcessEventCoreAsync(
            attempt,
            request.EventType,
            request.ClientTimestampUtc.HasValue ? TimeHelper.EnsureUtc(request.ClientTimestampUtc.Value) : null,
            NormalizeMetadataJson(request.Metadata),
            ct);
    }

    public async Task<ProctoringActionResponse> RecordHeartbeatAsync(
        HeartbeatRequest request,
        Guid studentId,
        CancellationToken ct = default)
    {
        var attempt = await _db.ExamAttempts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == request.AttemptId, ct)
            ?? throw new NotFoundException("Attempt not found.");

        if (attempt.StudentId != studentId)
        {
            throw new ForbiddenException("You cannot send heartbeats for another student's attempt.");
        }

        attempt = await _attemptService.EnsureNotExpiredAsync(attempt.Id, ct);

        if (attempt.Status != AttemptStatus.InProgress)
        {
            throw new ConflictException($"Attempt is already finalized ({attempt.Status}).");
        }

        var now = _timeProvider.GetUtcNow().UtcDateTime;

        // Log prolonged network gaps (> 45s) for examiner review without counting them as violations
        if (attempt.LastHeartbeatAtUtc.HasValue && (now - attempt.LastHeartbeatAtUtc.Value) > HeartbeatGapThreshold)
        {
            var gapSeconds = (now - attempt.LastHeartbeatAtUtc.Value).TotalSeconds;
            _db.ExamActivityLogs.Add(new ExamActivityLog
            {
                AttemptId = attempt.Id,
                ExamId = attempt.ExamId,
                StudentId = attempt.StudentId,
                EventType = ActivityEventType.PageReload,
                CountedAsViolation = false,
                TriggeredTermination = false,
                OccurredAtUtc = now,
                WarningMessage = $"Connectivity gap of {gapSeconds:F0}s detected between heartbeats (review note; not counted).",
                WarningShown = false,
                Metadata = JsonSerializer.Serialize(new { source = "heartbeat_gap", gapSeconds = Math.Round(gapSeconds, 1) })
            });
            await _db.SaveChangesAsync(ct);
        }

        await _db.ExamAttempts
            .Where(a => a.Id == attempt.Id && a.Status == AttemptStatus.InProgress)
            .ExecuteUpdateAsync(s => s.SetProperty(a => a.LastHeartbeatAtUtc, now), ct);

        var exam = attempt.Examination;

        // Derive missed violation event if client flags indicate a policy breach
        ActivityEventType? derivedEvent = null;
        if (exam.RequireFullscreen && !request.IsFullscreen)
        {
            derivedEvent = ActivityEventType.FullscreenExit;
        }
        else if (!request.IsVisible)
        {
            derivedEvent = ActivityEventType.TabSwitch;
        }
        else if (!request.HasFocus)
        {
            derivedEvent = ActivityEventType.WindowBlur;
        }

        if (derivedEvent.HasValue)
        {
            return await ProcessEventCoreAsync(
                attempt,
                derivedEvent.Value,
                null,
                JsonSerializer.Serialize(new { source = "heartbeat", request.IsFullscreen, request.IsVisible, request.HasFocus }),
                ct);
        }

        return new ProctoringActionResponse
        {
            CountedAsViolation = false,
            ViolationCount = attempt.ViolationCount,
            MaxViolations = exam.MaxViolations,
            RemainingWarnings = Math.Max(0, exam.MaxViolations - attempt.ViolationCount),
            AttemptStatus = attempt.Status,
            Terminated = false,
            Message = "Heartbeat recorded."
        };
    }

    public async Task<PagedResult<ActivityLogDto>> GetExamLogsAsync(
        Guid examId,
        ActivityLogQueryParams query,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var exam = await _db.Examinations.AsNoTracking().FirstOrDefaultAsync(e => e.Id == examId, ct)
            ?? throw new NotFoundException("Examination not found.");

        if (actorRole != UserRole.Administrator && exam.CreatedById != actorId)
        {
            throw new ForbiddenException("You can only view activity logs for examinations you created.");
        }

        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 200);

        var q = _db.ExamActivityLogs
            .AsNoTracking()
            .Where(l => l.ExamId == examId);

        if (query.StudentId.HasValue)
        {
            q = q.Where(l => l.StudentId == query.StudentId.Value);
        }

        if (query.EventType.HasValue)
        {
            q = q.Where(l => l.EventType == query.EventType.Value);
        }

        var totalCount = await q.CountAsync(ct);

        var items = await q
            .OrderByDescending(l => l.OccurredAtUtc)
            .ThenByDescending(l => l.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(l => new ActivityLogDto
            {
                Id = l.Id,
                AttemptId = l.AttemptId,
                ExamId = l.ExamId,
                StudentId = l.StudentId,
                StudentName = l.Student.FullName,
                StudentEmail = l.Student.Email,
                EventType = l.EventType,
                CountedAsViolation = l.CountedAsViolation,
                TriggeredTermination = l.TriggeredTermination,
                OccurredAtUtc = l.OccurredAtUtc,
                ClientTimestampUtc = l.ClientTimestampUtc,
                WarningMessage = l.WarningMessage,
                WarningShown = l.WarningShown,
                Metadata = l.Metadata
            })
            .ToListAsync(ct);

        return new PagedResult<ActivityLogDto>
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount
        };
    }

    public async Task<IReadOnlyList<ActivityLogDto>> GetAttemptLogsAsync(
        Guid attemptId,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var attempt = await _db.ExamAttempts
            .AsNoTracking()
            .Include(a => a.Examination)
            .FirstOrDefaultAsync(a => a.Id == attemptId, ct)
            ?? throw new NotFoundException("Attempt not found.");

        if (actorRole != UserRole.Administrator && attempt.Examination.CreatedById != actorId)
        {
            throw new ForbiddenException("You can only view activity logs for examinations you created.");
        }

        return await _db.ExamActivityLogs
            .AsNoTracking()
            .Where(l => l.AttemptId == attemptId)
            .OrderByDescending(l => l.OccurredAtUtc)
            .ThenByDescending(l => l.Id)
            .Select(l => new ActivityLogDto
            {
                Id = l.Id,
                AttemptId = l.AttemptId,
                ExamId = l.ExamId,
                StudentId = l.StudentId,
                StudentName = l.Student.FullName,
                StudentEmail = l.Student.Email,
                EventType = l.EventType,
                CountedAsViolation = l.CountedAsViolation,
                TriggeredTermination = l.TriggeredTermination,
                OccurredAtUtc = l.OccurredAtUtc,
                ClientTimestampUtc = l.ClientTimestampUtc,
                WarningMessage = l.WarningMessage,
                WarningShown = l.WarningShown,
                Metadata = l.Metadata
            })
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<ExamMonitoringSummaryDto>> GetExamSummaryAsync(
        Guid examId,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var exam = await _db.Examinations.AsNoTracking().FirstOrDefaultAsync(e => e.Id == examId, ct)
            ?? throw new NotFoundException("Examination not found.");

        if (actorRole != UserRole.Administrator && exam.CreatedById != actorId)
        {
            throw new ForbiddenException("You can only view monitoring summaries for examinations you created.");
        }

        var assignments = await _db.ExamAssignments
            .AsNoTracking()
            .Where(ea => ea.ExamId == examId)
            .Select(ea => new
            {
                ea.StudentId,
                ea.Student.FullName,
                ea.Student.Email
            })
            .ToListAsync(ct);

        var attempts = await _db.ExamAttempts
            .AsNoTracking()
            .Where(a => a.ExamId == examId)
            .ToDictionaryAsync(a => a.StudentId, ct);

        var logCounts = await _db.ExamActivityLogs
            .AsNoTracking()
            .Where(l => l.ExamId == examId)
            .GroupBy(l => l.StudentId)
            .Select(g => new
            {
                StudentId = g.Key,
                TotalEvents = g.Count(),
                TabSwitch = g.Count(l => l.EventType == ActivityEventType.TabSwitch),
                WindowBlur = g.Count(l => l.EventType == ActivityEventType.WindowBlur),
                FullscreenExit = g.Count(l => l.EventType == ActivityEventType.FullscreenExit),
                CopyPasteCut = g.Count(l => l.EventType == ActivityEventType.Copy || l.EventType == ActivityEventType.Paste || l.EventType == ActivityEventType.Cut),
                ContextMenu = g.Count(l => l.EventType == ActivityEventType.ContextMenu),
                RestrictedShortcut = g.Count(l => l.EventType == ActivityEventType.RestrictedShortcut),
                PageReload = g.Count(l => l.EventType == ActivityEventType.PageReload)
            })
            .ToDictionaryAsync(x => x.StudentId, ct);

        return assignments
            .OrderBy(a => a.FullName)
            .Select(s =>
            {
                attempts.TryGetValue(s.StudentId, out var attempt);
                logCounts.TryGetValue(s.StudentId, out var counts);

                return new ExamMonitoringSummaryDto
                {
                    StudentId = s.StudentId,
                    StudentName = s.FullName,
                    StudentEmail = s.Email,
                    AttemptId = attempt?.Id,
                    AttemptStatus = attempt?.Status,
                    ViolationCount = attempt?.ViolationCount ?? 0,
                    TotalEvents = counts?.TotalEvents ?? 0,
                    TabSwitchCount = counts?.TabSwitch ?? 0,
                    WindowBlurCount = counts?.WindowBlur ?? 0,
                    FullscreenExitCount = counts?.FullscreenExit ?? 0,
                    CopyPasteCutCount = counts?.CopyPasteCut ?? 0,
                    ContextMenuCount = counts?.ContextMenu ?? 0,
                    RestrictedShortcutCount = counts?.RestrictedShortcut ?? 0,
                    PageReloadCount = counts?.PageReload ?? 0,
                    TerminationReason = attempt?.TerminationReason
                };
            })
            .ToList();
    }

    private async Task<ProctoringActionResponse> ProcessEventCoreAsync(
        ExamAttempt attempt,
        ActivityEventType eventType,
        DateTime? clientTimestampUtc,
        string? metadataJson,
        CancellationToken ct)
    {
        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var exam = attempt.Examination;
        var label = FormatEventLabel(eventType);

        // PageReload is recorded for audit visibility only; never counted as a violation
        var isCountableEvent = eventType != ActivityEventType.PageReload;

        if (!exam.EnforceProctoring || !isCountableEvent)
        {
            var message = eventType == ActivityEventType.PageReload
                ? "Page reload recorded."
                : $"{label} recorded (proctoring enforcement disabled for this examination).";

            _db.ExamActivityLogs.Add(new ExamActivityLog
            {
                AttemptId = attempt.Id,
                ExamId = attempt.ExamId,
                StudentId = attempt.StudentId,
                EventType = eventType,
                CountedAsViolation = false,
                TriggeredTermination = false,
                OccurredAtUtc = now,
                ClientTimestampUtc = clientTimestampUtc,
                WarningMessage = message,
                WarningShown = false,
                Metadata = metadataJson
            });
            await _db.SaveChangesAsync(ct);

            return new ProctoringActionResponse
            {
                CountedAsViolation = false,
                ViolationCount = attempt.ViolationCount,
                MaxViolations = exam.MaxViolations,
                RemainingWarnings = Math.Max(0, exam.MaxViolations - attempt.ViolationCount),
                AttemptStatus = attempt.Status,
                Terminated = false,
                Message = message
            };
        }

        // Burst de-duplication: events within 2 seconds of an already-counted violation form one violation
        var lastCountedAt = await _db.ExamActivityLogs
            .AsNoTracking()
            .Where(l => l.AttemptId == attempt.Id && l.CountedAsViolation)
            .OrderByDescending(l => l.OccurredAtUtc)
            .Select(l => (DateTime?)l.OccurredAtUtc)
            .FirstOrDefaultAsync(ct);

        if (lastCountedAt.HasValue && (now - lastCountedAt.Value) <= BurstDeduplicationWindow)
        {
            var burstMsg = $"{label} recorded within active 2-second burst window (not double-counted).";
            _db.ExamActivityLogs.Add(new ExamActivityLog
            {
                AttemptId = attempt.Id,
                ExamId = attempt.ExamId,
                StudentId = attempt.StudentId,
                EventType = eventType,
                CountedAsViolation = false,
                TriggeredTermination = false,
                OccurredAtUtc = now,
                ClientTimestampUtc = clientTimestampUtc,
                WarningMessage = burstMsg,
                WarningShown = false,
                Metadata = metadataJson
            });
            await _db.SaveChangesAsync(ct);

            return new ProctoringActionResponse
            {
                CountedAsViolation = false,
                ViolationCount = attempt.ViolationCount,
                MaxViolations = exam.MaxViolations,
                RemainingWarnings = Math.Max(0, exam.MaxViolations - attempt.ViolationCount),
                AttemptStatus = attempt.Status,
                Terminated = false,
                Message = burstMsg
            };
        }

        // Atomically increment violation counter only while attempt is InProgress
        var updatedRows = await _db.ExamAttempts
            .Where(a => a.Id == attempt.Id && a.Status == AttemptStatus.InProgress)
            .ExecuteUpdateAsync(s => s.SetProperty(a => a.ViolationCount, a => a.ViolationCount + 1), ct);

        if (updatedRows == 0)
        {
            throw new ConflictException("Attempt is already finalized.");
        }

        var newViolationCount = await _db.ExamAttempts
            .AsNoTracking()
            .Where(a => a.Id == attempt.Id)
            .Select(a => a.ViolationCount)
            .FirstAsync(ct);

        var shouldTerminate = newViolationCount >= exam.MaxViolations;
        var remainingWarnings = Math.Max(0, exam.MaxViolations - newViolationCount);

        var warningMessage = shouldTerminate
            ? $"{label} (violation {newViolationCount} of {exam.MaxViolations})"
            : $"Violation {newViolationCount} of {exam.MaxViolations}: {label}. {remainingWarnings} warning(s) remaining.";

        var log = new ExamActivityLog
        {
            AttemptId = attempt.Id,
            ExamId = attempt.ExamId,
            StudentId = attempt.StudentId,
            EventType = eventType,
            CountedAsViolation = true,
            TriggeredTermination = shouldTerminate,
            OccurredAtUtc = now,
            ClientTimestampUtc = clientTimestampUtc,
            WarningMessage = warningMessage,
            WarningShown = true,
            Metadata = metadataJson
        };

        _db.ExamActivityLogs.Add(log);
        await _db.SaveChangesAsync(ct);

        if (shouldTerminate)
        {
            await _attemptService.FinalizeAttemptAsync(
                attempt.Id,
                AttemptStatus.Terminated,
                FinalizedReason.ViolationLimit,
                warningMessage,
                ct);

            _db.Notifications.Add(new Notification
            {
                Id = Guid.NewGuid(),
                UserId = attempt.StudentId,
                Type = NotificationType.AttemptTerminated,
                Title = $"Attempt terminated: {exam.Title}",
                Message = $"Your attempt was terminated due to a proctoring policy violation: {warningMessage}",
                ExamId = exam.Id,
                IsRead = false,
                CreatedAtUtc = now
            });

            _db.Notifications.Add(new Notification
            {
                Id = Guid.NewGuid(),
                UserId = exam.CreatedById,
                Type = NotificationType.AttemptTerminated,
                Title = $"Attempt terminated in {exam.Title}",
                Message = $"A student attempt was terminated automatically ({warningMessage}).",
                ExamId = exam.Id,
                IsRead = false,
                CreatedAtUtc = now
            });

            await _db.SaveChangesAsync(ct);
        }

        return new ProctoringActionResponse
        {
            CountedAsViolation = true,
            ViolationCount = newViolationCount,
            MaxViolations = exam.MaxViolations,
            RemainingWarnings = remainingWarnings,
            AttemptStatus = shouldTerminate ? AttemptStatus.Terminated : AttemptStatus.InProgress,
            Terminated = shouldTerminate,
            Message = warningMessage
        };
    }

    private static string FormatEventLabel(ActivityEventType eventType) => eventType switch
    {
        ActivityEventType.TabSwitch => "Tab switched",
        ActivityEventType.WindowBlur => "Window lost focus",
        ActivityEventType.FullscreenExit => "Fullscreen exited",
        ActivityEventType.Copy => "Copy attempted",
        ActivityEventType.Paste => "Paste attempted",
        ActivityEventType.Cut => "Cut attempted",
        ActivityEventType.ContextMenu => "Context menu opened",
        ActivityEventType.RestrictedShortcut => "Restricted shortcut pressed",
        ActivityEventType.PageReload => "Page reloaded",
        _ => eventType.ToString()
    };

    private static string? NormalizeMetadataJson(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var trimmed = raw.Trim();
        if ((trimmed.StartsWith('{') && trimmed.EndsWith('}')) ||
            (trimmed.StartsWith('[') && trimmed.EndsWith(']')))
        {
            try
            {
                using var _ = JsonDocument.Parse(trimmed);
                return trimmed;
            }
            catch
            {
                // Fall through and wrap as JSON string property
            }
        }

        return JsonSerializer.Serialize(new { detail = trimmed });
    }
}
