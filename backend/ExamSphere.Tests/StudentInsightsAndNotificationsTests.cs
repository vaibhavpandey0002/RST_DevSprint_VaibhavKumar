using ExamSphere.Api.BackgroundServices;
using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Attempts;
using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.DTOs.Monitoring;
using ExamSphere.Api.DTOs.Notifications;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services;
using ExamSphere.Api.Services.Interfaces;
using ExamSphere.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace ExamSphere.Tests;

public class StudentInsightsAndNotificationsTests
{
    private static async Task<(User Examiner, User Student1, User Student2, Subject Sub1, Examination Exam1)> SeedAsync(
        SqliteTestDb testDb,
        DateTime now)
    {
        await using var db = testDb.CreateContext();

        var examiner = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Examiner",
            Email = $"ex-{Guid.NewGuid():N}@examsphere.com",
            PasswordHash = "h",
            Role = UserRole.Examiner,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        var s1 = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Student One",
            Email = $"s1-{Guid.NewGuid():N}@examsphere.com",
            PasswordHash = "h",
            Role = UserRole.Student,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        var s2 = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Student Two",
            Email = $"s2-{Guid.NewGuid():N}@examsphere.com",
            PasswordHash = "h",
            Role = UserRole.Student,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        var sub = new Subject
        {
            Id = Guid.NewGuid(),
            Name = "Python",
            Code = $"PY{Guid.NewGuid():N}"[..8],
            CreatedById = examiner.Id,
            IsActive = true,
            CreatedAtUtc = now
        };

        var q1 = new Question
        {
            Id = Guid.NewGuid(),
            SubjectId = sub.Id,
            Text = "Easy Q",
            Difficulty = QuestionDifficulty.Easy,
            Marks = 1m,
            IsActive = true,
            CreatedById = examiner.Id,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            Options = Enumerable.Range(1, 4).Select(i => new QuestionOption
            {
                Id = Guid.NewGuid(),
                Text = $"Opt{i}",
                IsCorrect = i == 1,
                DisplayOrder = i
            }).ToList()
        };
        var q2 = new Question
        {
            Id = Guid.NewGuid(),
            SubjectId = sub.Id,
            Text = "Hard Q",
            Difficulty = QuestionDifficulty.Hard,
            Marks = 3m,
            IsActive = true,
            CreatedById = examiner.Id,
            CreatedAtUtc = now,
            UpdatedAtUtc = now,
            Options = Enumerable.Range(1, 4).Select(i => new QuestionOption
            {
                Id = Guid.NewGuid(),
                Text = $"Opt{i}",
                IsCorrect = i == 2,
                DisplayOrder = i
            }).ToList()
        };

        var exam = new Examination
        {
            Id = Guid.NewGuid(),
            Title = "Python Live Test",
            SubjectId = sub.Id,
            CreatedById = examiner.Id,
            TotalMarks = 4m,
            PassingMarks = 2m,
            StartTimeUtc = now.AddMinutes(-10),
            EndTimeUtc = now.AddHours(2),
            TimingMode = TimingMode.PerStudentDuration,
            DurationMinutes = 30,
            EnforceProctoring = true,
            MaxViolations = 1,
            RequireFullscreen = false,
            IsPublished = false,
            IsResultPublished = false,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        exam.ExamQuestions.Add(new ExamQuestion { ExamId = exam.Id, QuestionId = q1.Id, DisplayOrder = 1 });
        exam.ExamQuestions.Add(new ExamQuestion { ExamId = exam.Id, QuestionId = q2.Id, DisplayOrder = 2 });

        db.Users.AddRange(examiner, s1, s2);
        db.Subjects.Add(sub);
        db.Questions.AddRange(q1, q2);
        db.Examinations.Add(exam);
        await db.SaveChangesAsync();

        return (examiner, s1, s2, sub, exam);
    }

    [Fact]
    public async Task Notifications_StrictlyScopedToOwner_AndEmittedOnAssignPublishResultTerminate()
    {
        using var testDb = new SqliteTestDb();
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc));
        var (examiner, s1, s2, _, exam) = await SeedAsync(testDb, clock.GetUtcNow().UtcDateTime);

        await using var db = testDb.CreateContext();
        var examSvc = new ExamService(db, clock);
        var attemptSvc = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);
        var proctorSvc = new ProctoringService(db, attemptSvc, clock);
        var notifSvc = new NotificationService(db);

        // Assign & Publish -> Student1 receives notifications, Student2 does not
        await examSvc.SetExamAssignmentsAsync(exam.Id, new SetExamAssignmentsRequest { StudentIds = [s1.Id] }, examiner.Id, UserRole.Examiner);
        await examSvc.PublishExamAsync(exam.Id, examiner.Id, UserRole.Examiner);

        var s1Notifs = await notifSvc.GetMyNotificationsAsync(s1.Id, new NotificationQueryParams());
        var s2Notifs = await notifSvc.GetMyNotificationsAsync(s2.Id, new NotificationQueryParams());

        Assert.Equal(2, s1Notifs.TotalCount);
        Assert.Equal(0, s2Notifs.TotalCount);

        // Student2 cannot mark Student1's notification read
        await Assert.ThrowsAsync<ForbiddenException>(() => notifSvc.MarkAsReadAsync(s1Notifs.Items[0].Id, s2.Id));

        // Termination notifies both student and exam owner
        var (attempt, _) = await attemptSvc.StartOrResumeAsync(exam.Id, s1.Id);
        await proctorSvc.RecordEventAsync(new MonitoringEventRequest
        {
            AttemptId = attempt.AttemptId,
            EventType = ActivityEventType.TabSwitch
        }, s1.Id);

        Assert.True((await notifSvc.GetUnreadCountAsync(examiner.Id)).Count >= 1);
        await examSvc.PublishResultsAsync(exam.Id, examiner.Id, UserRole.Examiner);

        var finalS1 = await notifSvc.GetMyNotificationsAsync(s1.Id, new NotificationQueryParams());
        Assert.Contains(finalS1.Items, n => n.Type == NotificationType.AttemptTerminated);
        Assert.Contains(finalS1.Items, n => n.Type == NotificationType.ResultPublished);

        await notifSvc.MarkAllReadAsync(s1.Id);
        Assert.Equal(0, (await notifSvc.GetUnreadCountAsync(s1.Id)).Count);
    }

    [Fact]
    public async Task Worker_EmitsStartingSoonNotification_IdempotentlyWithin15Minutes()
    {
        using var testDb = new SqliteTestDb();
        var now = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var clock = new FakeTimeProvider(now);
        var (examiner, s1, _, sub, _) = await SeedAsync(testDb, now);

        await using (var db = testDb.CreateContext())
        {
            var upcoming = new Examination
            {
                Id = Guid.NewGuid(),
                Title = "Opens Soon",
                SubjectId = sub.Id,
                CreatedById = examiner.Id,
                TotalMarks = 1m,
                PassingMarks = 1m,
                StartTimeUtc = now.AddMinutes(10),
                EndTimeUtc = now.AddHours(1),
                TimingMode = TimingMode.FixedWindow,
                IsPublished = true,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };
            upcoming.ExamAssignments.Add(new ExamAssignment
            {
                Id = Guid.NewGuid(),
                ExamId = upcoming.Id,
                StudentId = s1.Id,
                AssignedAtUtc = now
            });
            db.Examinations.Add(upcoming);
            await db.SaveChangesAsync();
        }

        var services = new ServiceCollection();
        services.AddSingleton<TimeProvider>(clock);
        services.AddScoped(_ => testDb.CreateContext());
        services.AddScoped<IAttemptService>(sp =>
            new AttemptService(sp.GetRequiredService<AppDbContext>(), clock, NullLogger<AttemptService>.Instance));

        using var provider = services.BuildServiceProvider();
        var worker = new ExamFinalizationWorker(
            provider.GetRequiredService<IServiceScopeFactory>(),
            clock,
            NullLogger<ExamFinalizationWorker>.Instance);

        await worker.SweepExpiredAttemptsAsync(CancellationToken.None);
        await worker.SweepExpiredAttemptsAsync(CancellationToken.None);

        await using var verifyDb = testDb.CreateContext();
        var count = await verifyDb.Notifications.CountAsync(n =>
            n.UserId == s1.Id && n.Type == NotificationType.ExamStartingSoon);
        Assert.Equal(1, count);
    }

    [Fact]
    public async Task StudentInsights_AreStrictlyScopedToStudent_AndExcludeUnpublishedResults()
    {
        using var testDb = new SqliteTestDb();
        var now = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var clock = new FakeTimeProvider(now);
        var (examiner, s1, s2, sub, exam) = await SeedAsync(testDb, now);

        await using var db = testDb.CreateContext();
        var examSvc = new ExamService(db, clock);
        var attemptSvc = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);
        var insightsSvc = new StudentInsightsService(db, examSvc, clock);

        await examSvc.SetExamAssignmentsAsync(exam.Id, new SetExamAssignmentsRequest { StudentIds = [s1.Id, s2.Id] }, examiner.Id, UserRole.Examiner);
        await examSvc.PublishExamAsync(exam.Id, examiner.Id, UserRole.Examiner);

        // Verify difficulty counts populated on GetStudentExamsAsync
        var s1Exams = await examSvc.GetStudentExamsAsync(s1.Id);
        Assert.Single(s1Exams);
        Assert.Equal(1, s1Exams[0].EasyCount);
        Assert.Equal(0, s1Exams[0].MediumCount);
        Assert.Equal(1, s1Exams[0].HardCount);

        // Student2 submits an attempt, Student1 has not submitted
        var (s2Attempt, _) = await attemptSvc.StartOrResumeAsync(exam.Id, s2.Id);
        var opt1 = s2Attempt.Questions[0].Options[0].Id;
        await attemptSvc.SaveAnswerAsync(s2Attempt.AttemptId, s2Attempt.Questions[0].QuestionId, new SaveAnswerRequest { SelectedOptionId = opt1 }, s2.Id);
        await attemptSvc.SubmitAsync(s2Attempt.AttemptId, s2.Id);

        // Before results are published, Student2 analytics shows 0 published results
        var s2AnalyticsBefore = await insightsSvc.GetAnalyticsAsync(s2.Id);
        Assert.Empty(s2AnalyticsBefore.ScoreTrend);

        await examSvc.PublishResultsAsync(exam.Id, examiner.Id, UserRole.Examiner);

        var s2Dash = await insightsSvc.GetDashboardAsync(s2.Id);
        var s1Dash = await insightsSvc.GetDashboardAsync(s1.Id);
        var s2AnalyticsAfter = await insightsSvc.GetAnalyticsAsync(s2.Id);
        var s1Subjects = await insightsSvc.GetSubjectsAsync(s1.Id);

        Assert.Single(s2Dash.RecentResults);
        Assert.Empty(s1Dash.RecentResults); // Student1 never sees Student2's result
        Assert.Single(s2AnalyticsAfter.ScoreTrend);
        Assert.Equal("Python", s2AnalyticsAfter.BestSubject);
        Assert.Single(s1Subjects, s => s.SubjectId == sub.Id && s.AssignedExamCount == 1 && s.BestPercentage == null);
    }
}
