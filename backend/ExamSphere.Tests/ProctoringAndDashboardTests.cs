using ExamSphere.Api.DTOs.Attempts;
using ExamSphere.Api.DTOs.Monitoring;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services;
using ExamSphere.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace ExamSphere.Tests;

public class ProctoringAndDashboardTests
{
    private static async Task<(User Examiner, User Student, Examination Exam, List<Question> Questions)> SeedProctoredExamAsync(
        SqliteTestDb testDb,
        bool enforceProctoring = true,
        int maxViolations = 1,
        bool requireFullscreen = true,
        decimal passingMarks = 2m)
    {
        await using var db = testDb.CreateContext();
        var now = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);

        var examiner = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Examiner",
            Email = $"ex-{Guid.NewGuid():N}@examsphere.com",
            PasswordHash = "hash",
            Role = UserRole.Examiner,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var student = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Student",
            Email = $"st-{Guid.NewGuid():N}@examsphere.com",
            PasswordHash = "hash",
            Role = UserRole.Student,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var subject = new Subject
        {
            Id = Guid.NewGuid(),
            Name = $"Sub-{Guid.NewGuid():N}",
            Code = $"S{Guid.NewGuid():N}"[..8],
            CreatedById = examiner.Id,
            IsActive = true,
            CreatedAtUtc = now
        };

        var questions = new List<Question>();
        for (int i = 1; i <= 2; i++)
        {
            questions.Add(new Question
            {
                Id = Guid.NewGuid(),
                SubjectId = subject.Id,
                Text = $"Q{i}",
                Difficulty = QuestionDifficulty.Easy,
                Marks = 5m,
                IsActive = true,
                CreatedById = examiner.Id,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
                Options = Enumerable.Range(1, 4).Select(ord => new QuestionOption
                {
                    Id = Guid.NewGuid(),
                    Text = $"Opt {ord}",
                    IsCorrect = ord == 1,
                    DisplayOrder = ord
                }).ToList()
            });
        }

        var exam = new Examination
        {
            Id = Guid.NewGuid(),
            Title = "Proctored Exam",
            SubjectId = subject.Id,
            CreatedById = examiner.Id,
            TotalMarks = 10m,
            PassingMarks = passingMarks,
            StartTimeUtc = now.AddMinutes(-30),
            EndTimeUtc = now.AddHours(2),
            TimingMode = TimingMode.FixedWindow,
            EnforceProctoring = enforceProctoring,
            MaxViolations = maxViolations,
            RequireFullscreen = requireFullscreen,
            IsPublished = true,
            IsResultPublished = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        db.Users.AddRange(examiner, student);
        db.Subjects.Add(subject);
        db.Questions.AddRange(questions);
        db.Examinations.Add(exam);
        for (int i = 0; i < questions.Count; i++)
        {
            db.ExamQuestions.Add(new ExamQuestion { ExamId = exam.Id, QuestionId = questions[i].Id, DisplayOrder = i + 1 });
        }
        db.ExamAssignments.Add(new ExamAssignment { Id = Guid.NewGuid(), ExamId = exam.Id, StudentId = student.Id, AssignedAtUtc = now });
        await db.SaveChangesAsync();

        return (examiner, student, exam, questions);
    }

    [Fact]
    public async Task StrictExam_MaxViolations1_TerminatesOnFirstViolation_AndBlocksRetakeAndAnswers()
    {
        using var testDb = new SqliteTestDb();
        var (_, student, exam, questions) = await SeedProctoredExamAsync(testDb, enforceProctoring: true, maxViolations: 1, passingMarks: 2m);
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 5, 0, DateTimeKind.Utc));

        await using var db = testDb.CreateContext();
        var attemptService = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);
        var proctoringService = new ProctoringService(db, attemptService, clock);

        var (attempt, _) = await attemptService.StartOrResumeAsync(exam.Id, student.Id);

        // Save 100% correct answers before violating
        foreach (var q in questions)
        {
            var correctOpt = q.Options.First(o => o.IsCorrect).Id;
            await attemptService.SaveAnswerAsync(attempt.AttemptId, q.Id, new SaveAnswerRequest { SelectedOptionId = correctOpt }, student.Id);
        }

        // First violation terminates immediately
        var res = await proctoringService.RecordEventAsync(new MonitoringEventRequest
        {
            AttemptId = attempt.AttemptId,
            EventType = ActivityEventType.TabSwitch
        }, student.Id);

        Assert.True(res.CountedAsViolation);
        Assert.Equal(1, res.ViolationCount);
        Assert.Equal(1, res.MaxViolations);
        Assert.Equal(0, res.RemainingWarnings);
        Assert.True(res.Terminated);
        Assert.Equal(AttemptStatus.Terminated, res.AttemptStatus);

        // Result has IsTerminated=true and IsPassed=false despite 10/10 marks
        await using var verifyDb = testDb.CreateContext();
        var examResult = await verifyDb.ExamResults.FirstAsync(r => r.AttemptId == attempt.AttemptId);
        Assert.True(examResult.IsTerminated);
        Assert.False(examResult.IsPassed);
        Assert.Equal(10m, examResult.MarksObtained);

        // Subsequent events, answers, submit, and restart are all rejected with 409 Conflict
        await Assert.ThrowsAsync<ConflictException>(() => proctoringService.RecordEventAsync(new MonitoringEventRequest
        {
            AttemptId = attempt.AttemptId,
            EventType = ActivityEventType.WindowBlur
        }, student.Id));

        await Assert.ThrowsAsync<ConflictException>(() => attemptService.SaveAnswerAsync(
            attempt.AttemptId, questions[0].Id, new SaveAnswerRequest { SelectedOptionId = null }, student.Id));

        await Assert.ThrowsAsync<ConflictException>(() => attemptService.SubmitAsync(attempt.AttemptId, student.Id));

        await Assert.ThrowsAsync<ConflictException>(() => attemptService.StartOrResumeAsync(exam.Id, student.Id));

        // GET attempt returns Terminated status with zero questions
        var afterAttempt = await attemptService.GetAttemptAsync(attempt.AttemptId, student.Id);
        Assert.Equal(AttemptStatus.Terminated, afterAttempt.Status);
        Assert.Empty(afterAttempt.Questions);
    }

    [Fact]
    public async Task BurstDeduplication_ThreeEventsWithin2Seconds_CountAsOneViolation()
    {
        using var testDb = new SqliteTestDb();
        var (_, student, exam, _) = await SeedProctoredExamAsync(testDb, enforceProctoring: true, maxViolations: 3);
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 5, 0, DateTimeKind.Utc));

        await using var db = testDb.CreateContext();
        var attemptService = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);
        var proctoringService = new ProctoringService(db, attemptService, clock);

        var (attempt, _) = await attemptService.StartOrResumeAsync(exam.Id, student.Id);

        // Alt+Tab fires TabSwitch, WindowBlur, FullscreenExit within 1 second
        var r1 = await proctoringService.RecordEventAsync(new MonitoringEventRequest { AttemptId = attempt.AttemptId, EventType = ActivityEventType.TabSwitch }, student.Id);
        clock.Advance(TimeSpan.FromMilliseconds(500));
        var r2 = await proctoringService.RecordEventAsync(new MonitoringEventRequest { AttemptId = attempt.AttemptId, EventType = ActivityEventType.WindowBlur }, student.Id);
        clock.Advance(TimeSpan.FromMilliseconds(500));
        var r3 = await proctoringService.RecordEventAsync(new MonitoringEventRequest { AttemptId = attempt.AttemptId, EventType = ActivityEventType.FullscreenExit }, student.Id);

        Assert.True(r1.CountedAsViolation);
        Assert.False(r2.CountedAsViolation);
        Assert.False(r3.CountedAsViolation);
        Assert.Equal(1, r3.ViolationCount);
        Assert.Equal(2, r3.RemainingWarnings);
        Assert.False(r3.Terminated);

        // All 3 events are stored in the audit log
        await using var verifyDb = testDb.CreateContext();
        Assert.Equal(3, await verifyDb.ExamActivityLogs.CountAsync(l => l.AttemptId == attempt.AttemptId));
    }

    [Fact]
    public async Task LenientExam_MaxViolations3_WarnsTwiceAndTerminatesOnThirdDistinctViolation()
    {
        using var testDb = new SqliteTestDb();
        var (_, student, exam, _) = await SeedProctoredExamAsync(testDb, enforceProctoring: true, maxViolations: 3);
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 5, 0, DateTimeKind.Utc));

        await using var db = testDb.CreateContext();
        var attemptService = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);
        var proctoringService = new ProctoringService(db, attemptService, clock);

        var (attempt, _) = await attemptService.StartOrResumeAsync(exam.Id, student.Id);

        var r1 = await proctoringService.RecordEventAsync(new MonitoringEventRequest { AttemptId = attempt.AttemptId, EventType = ActivityEventType.TabSwitch }, student.Id);
        Assert.False(r1.Terminated);
        Assert.Equal(1, r1.ViolationCount);
        Assert.Equal(2, r1.RemainingWarnings);

        clock.Advance(TimeSpan.FromSeconds(5));
        var r2 = await proctoringService.RecordEventAsync(new MonitoringEventRequest { AttemptId = attempt.AttemptId, EventType = ActivityEventType.Copy }, student.Id);
        Assert.False(r2.Terminated);
        Assert.Equal(2, r2.ViolationCount);
        Assert.Equal(1, r2.RemainingWarnings);

        clock.Advance(TimeSpan.FromSeconds(5));
        var r3 = await proctoringService.RecordEventAsync(new MonitoringEventRequest { AttemptId = attempt.AttemptId, EventType = ActivityEventType.FullscreenExit }, student.Id);
        Assert.True(r3.Terminated);
        Assert.Equal(3, r3.ViolationCount);
        Assert.Equal(0, r3.RemainingWarnings);
        Assert.Equal(AttemptStatus.Terminated, r3.AttemptStatus);
    }

    [Fact]
    public async Task EnforceProctoringFalse_LogsEventsWithoutTerminating()
    {
        using var testDb = new SqliteTestDb();
        var (_, student, exam, _) = await SeedProctoredExamAsync(testDb, enforceProctoring: false, maxViolations: 1);
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 5, 0, DateTimeKind.Utc));

        await using var db = testDb.CreateContext();
        var attemptService = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);
        var proctoringService = new ProctoringService(db, attemptService, clock);

        var (attempt, _) = await attemptService.StartOrResumeAsync(exam.Id, student.Id);

        var res = await proctoringService.RecordEventAsync(new MonitoringEventRequest
        {
            AttemptId = attempt.AttemptId,
            EventType = ActivityEventType.TabSwitch
        }, student.Id);

        Assert.False(res.CountedAsViolation);
        Assert.False(res.Terminated);
        Assert.Equal(0, res.ViolationCount);
        Assert.Equal(AttemptStatus.InProgress, res.AttemptStatus);
    }

    [Fact]
    public async Task HeartbeatWithFullscreenFalse_DerivesFullscreenExitAndTerminatesStrictExam()
    {
        using var testDb = new SqliteTestDb();
        var (_, student, exam, _) = await SeedProctoredExamAsync(testDb, enforceProctoring: true, maxViolations: 1, requireFullscreen: true);
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 5, 0, DateTimeKind.Utc));

        await using var db = testDb.CreateContext();
        var attemptService = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);
        var proctoringService = new ProctoringService(db, attemptService, clock);

        var (attempt, _) = await attemptService.StartOrResumeAsync(exam.Id, student.Id);

        var res = await proctoringService.RecordHeartbeatAsync(new HeartbeatRequest
        {
            AttemptId = attempt.AttemptId,
            IsFullscreen = false,
            IsVisible = true,
            HasFocus = true
        }, student.Id);

        Assert.True(res.CountedAsViolation);
        Assert.True(res.Terminated);
        Assert.Equal(AttemptStatus.Terminated, res.AttemptStatus);

        await using var verifyDb = testDb.CreateContext();
        var log = await verifyDb.ExamActivityLogs.FirstAsync(l => l.AttemptId == attempt.AttemptId);
        Assert.Equal(ActivityEventType.FullscreenExit, log.EventType);
        Assert.True(log.TriggeredTermination);
    }

    [Fact]
    public async Task PageReload_IsLoggedOnlyAndNeverCountedAsViolation()
    {
        using var testDb = new SqliteTestDb();
        var (_, student, exam, _) = await SeedProctoredExamAsync(testDb, enforceProctoring: true, maxViolations: 1);
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 5, 0, DateTimeKind.Utc));

        await using var db = testDb.CreateContext();
        var attemptService = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);
        var proctoringService = new ProctoringService(db, attemptService, clock);

        var (attempt, _) = await attemptService.StartOrResumeAsync(exam.Id, student.Id);

        var res = await proctoringService.RecordEventAsync(new MonitoringEventRequest
        {
            AttemptId = attempt.AttemptId,
            EventType = ActivityEventType.PageReload
        }, student.Id);

        Assert.False(res.CountedAsViolation);
        Assert.False(res.Terminated);
        Assert.Equal(0, res.ViolationCount);
    }

    [Theory]
    [InlineData(ActivityEventType.TabSwitch)]
    [InlineData(ActivityEventType.WindowBlur)]
    [InlineData(ActivityEventType.FullscreenExit)]
    [InlineData(ActivityEventType.Copy)]
    [InlineData(ActivityEventType.Paste)]
    [InlineData(ActivityEventType.Cut)]
    [InlineData(ActivityEventType.ContextMenu)]
    [InlineData(ActivityEventType.RestrictedShortcut)]
    public async Task AllEightCountedViolationEventTypes_TerminateStrictAttempt(ActivityEventType eventType)
    {
        using var testDb = new SqliteTestDb();
        var (_, student, exam, _) = await SeedProctoredExamAsync(testDb, enforceProctoring: true, maxViolations: 1);
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 5, 0, DateTimeKind.Utc));

        await using var db = testDb.CreateContext();
        var attemptService = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);
        var proctoringService = new ProctoringService(db, attemptService, clock);

        var (attempt, _) = await attemptService.StartOrResumeAsync(exam.Id, student.Id);

        var res = await proctoringService.RecordEventAsync(new MonitoringEventRequest
        {
            AttemptId = attempt.AttemptId,
            EventType = eventType
        }, student.Id);

        Assert.True(res.CountedAsViolation);
        Assert.True(res.Terminated);
        Assert.Equal(AttemptStatus.Terminated, res.AttemptStatus);
        Assert.Equal(1, await db.ExamResults.CountAsync(r => r.AttemptId == attempt.AttemptId && r.IsTerminated && !r.IsPassed));
    }

    [Fact]
    public async Task ConcurrentViolationEvents_NeverCreateTwoResults()
    {
        using var testDb = new SqliteTestDb();
        var (_, student, exam, _) = await SeedProctoredExamAsync(testDb, enforceProctoring: true, maxViolations: 1);
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 5, 0, DateTimeKind.Utc));

        Guid attemptId;
        await using (var setupDb = testDb.CreateContext())
        {
            var attemptSvc = new AttemptService(setupDb, clock, NullLogger<AttemptService>.Instance);
            var (attempt, _) = await attemptSvc.StartOrResumeAsync(exam.Id, student.Id);
            attemptId = attempt.AttemptId;
        }

        async Task TriggerEventAsync(ActivityEventType evt)
        {
            await using var ctx = testDb.CreateContext();
            var attemptSvc = new AttemptService(ctx, clock, NullLogger<AttemptService>.Instance);
            var proctoringSvc = new ProctoringService(ctx, attemptSvc, clock);
            try
            {
                await proctoringSvc.RecordEventAsync(new MonitoringEventRequest
                {
                    AttemptId = attemptId,
                    EventType = evt
                }, student.Id);
            }
            catch (ConflictException)
            {
                // Expected for the losing concurrent call once the winner terminates the attempt
            }
        }

        await Task.WhenAll(
            TriggerEventAsync(ActivityEventType.TabSwitch),
            TriggerEventAsync(ActivityEventType.WindowBlur),
            TriggerEventAsync(ActivityEventType.Copy));

        await using var verifyDb = testDb.CreateContext();
        var results = await verifyDb.ExamResults.Where(r => r.AttemptId == attemptId).ToListAsync();
        Assert.Single(results);
        Assert.True(results[0].IsTerminated);
        Assert.False(results[0].IsPassed);
    }
}
