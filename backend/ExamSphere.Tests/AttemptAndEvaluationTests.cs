using System.Text.Json;
using ExamSphere.Api.BackgroundServices;
using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Attempts;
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

public class AttemptAndEvaluationTests
{
    private static async Task<(User Examiner, User Student, Examination Exam, List<Question> Questions)> SeedExamScenarioAsync(
        SqliteTestDb testDb,
        DateTime startUtc,
        DateTime endUtc,
        TimingMode timingMode = TimingMode.FixedWindow,
        int? durationMinutes = null,
        decimal passingMarks = 4m,
        decimal negativeMark = 0m,
        decimal unansweredMarks = 0m,
        bool enforceProctoring = true,
        int maxViolations = 1)
    {
        await using var db = testDb.CreateContext();
        var now = startUtc.AddHours(-1);

        var examiner = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Examiner One",
            Email = $"examiner-{Guid.NewGuid():N}@examsphere.com",
            PasswordHash = "hash",
            Role = UserRole.Examiner,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var student = new User
        {
            Id = Guid.NewGuid(),
            FullName = "Student One",
            Email = $"student-{Guid.NewGuid():N}@examsphere.com",
            PasswordHash = "hash",
            Role = UserRole.Student,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var subject = new Subject
        {
            Id = Guid.NewGuid(),
            Name = $"Subject {Guid.NewGuid():N}",
            Code = $"SUB{Guid.NewGuid():N}"[..10],
            CreatedById = examiner.Id,
            IsActive = true,
            CreatedAtUtc = now
        };

        var questions = new List<Question>();
        for (int i = 1; i <= 3; i++)
        {
            var q = new Question
            {
                Id = Guid.NewGuid(),
                SubjectId = subject.Id,
                Text = $"Question {i}",
                Difficulty = QuestionDifficulty.Medium,
                Marks = 2m,
                Explanation = $"Secret explanation {i}",
                IsActive = true,
                CreatedById = examiner.Id,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
                Options = Enumerable.Range(1, 4).Select(ord => new QuestionOption
                {
                    Id = Guid.NewGuid(),
                    Text = $"Option {ord}",
                    IsCorrect = ord == 1,
                    DisplayOrder = ord
                }).ToList()
            };
            questions.Add(q);
        }

        var exam = new Examination
        {
            Id = Guid.NewGuid(),
            Title = "Test Examination",
            SubjectId = subject.Id,
            CreatedById = examiner.Id,
            TotalMarks = 6m,
            PassingMarks = passingMarks,
            StartTimeUtc = startUtc,
            EndTimeUtc = endUtc,
            TimingMode = timingMode,
            DurationMinutes = durationMinutes,
            NegativeMarkPerWrong = negativeMark,
            UnansweredMarks = unansweredMarks,
            EnforceProctoring = enforceProctoring,
            MaxViolations = maxViolations,
            RequireFullscreen = true,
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
            db.ExamQuestions.Add(new ExamQuestion
            {
                ExamId = exam.Id,
                QuestionId = questions[i].Id,
                DisplayOrder = i + 1
            });
        }

        db.ExamAssignments.Add(new ExamAssignment
        {
            Id = Guid.NewGuid(),
            ExamId = exam.Id,
            StudentId = student.Id,
            AssignedAtUtc = now
        });

        await db.SaveChangesAsync();
        return (examiner, student, exam, questions);
    }

    [Fact]
    public async Task FixedWindow_LateStarterAt1039_GetsExact1200Deadline()
    {
        using var testDb = new SqliteTestDb();
        var start = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var end = new DateTime(2026, 12, 15, 12, 0, 0, DateTimeKind.Utc);
        var (_, student, exam, _) = await SeedExamScenarioAsync(testDb, start, end, TimingMode.FixedWindow);

        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 39, 0, DateTimeKind.Utc));
        await using var db = testDb.CreateContext();
        var service = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);

        var (attempt, created) = await service.StartOrResumeAsync(exam.Id, student.Id);

        Assert.True(created);
        Assert.Equal(end, attempt.DeadlineUtc);
    }

    [Fact]
    public async Task PerStudentDuration_UsesMinOfStartPlusDurationAndExamEnd()
    {
        using var testDb = new SqliteTestDb();
        var start = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var end = new DateTime(2026, 12, 15, 12, 0, 0, DateTimeKind.Utc);
        var (_, student, exam, _) = await SeedExamScenarioAsync(testDb, start, end, TimingMode.PerStudentDuration, durationMinutes: 45);

        // Starting at 10:15 with 45m duration -> 11:00 (< 12:00)
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 15, 0, DateTimeKind.Utc));
        await using var db = testDb.CreateContext();
        var service = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);

        var (attempt, _) = await service.StartOrResumeAsync(exam.Id, student.Id);
        Assert.Equal(new DateTime(2026, 12, 15, 11, 0, 0, DateTimeKind.Utc), attempt.DeadlineUtc);

        // Starting at 11:30 with 45m duration -> capped at 12:00
        var (_, student2, exam2, _) = await SeedExamScenarioAsync(testDb, start, end, TimingMode.PerStudentDuration, durationMinutes: 45);
        clock.SetUtcNow(new DateTime(2026, 12, 15, 11, 30, 0, DateTimeKind.Utc));
        var (attempt2, _) = await service.StartOrResumeAsync(exam2.Id, student2.Id);
        Assert.Equal(end, attempt2.DeadlineUtc);
    }

    [Fact]
    public async Task SaveAnswerAfterDeadline_IsRejectedAndAutoFinalizesAtExactDeadline()
    {
        using var testDb = new SqliteTestDb();
        var start = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var end = new DateTime(2026, 12, 15, 12, 0, 0, DateTimeKind.Utc);
        var (_, student, exam, questions) = await SeedExamScenarioAsync(testDb, start, end, TimingMode.FixedWindow);

        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 39, 0, DateTimeKind.Utc));
        await using var db = testDb.CreateContext();
        var service = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);

        var (attempt, _) = await service.StartOrResumeAsync(exam.Id, student.Id);

        // Advance clock to 12:00:01
        clock.SetUtcNow(new DateTime(2026, 12, 15, 12, 0, 1, DateTimeKind.Utc));

        var optId = questions[0].Options.First().Id;
        await Assert.ThrowsAsync<ConflictException>(() =>
            service.SaveAnswerAsync(attempt.AttemptId, questions[0].Id, new SaveAnswerRequest { SelectedOptionId = optId }, student.Id));

        await using var verifyDb = testDb.CreateContext();
        var persisted = await verifyDb.ExamAttempts.FirstAsync(a => a.Id == attempt.AttemptId);
        Assert.Equal(AttemptStatus.AutoSubmitted, persisted.Status);
        Assert.Equal(FinalizedReason.ExamEnded, persisted.FinalizedReason);
        Assert.Equal(end, persisted.SubmittedAtUtc);
        Assert.Empty(await verifyDb.StudentAnswers.Where(sa => sa.AttemptId == attempt.AttemptId).ToListAsync());
    }

    [Fact]
    public async Task StartOutsideWindowOrUnassigned_ThrowsExpectedStatusExceptions()
    {
        using var testDb = new SqliteTestDb();
        var start = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var end = new DateTime(2026, 12, 15, 12, 0, 0, DateTimeKind.Utc);
        var (_, student, exam, _) = await SeedExamScenarioAsync(testDb, start, end);

        var clock = new FakeTimeProvider(start.AddMinutes(-5));
        await using var db = testDb.CreateContext();
        var service = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);

        // Before start -> 409 Conflict
        await Assert.ThrowsAsync<ConflictException>(() => service.StartOrResumeAsync(exam.Id, student.Id));

        // At/after end -> 409 Conflict
        clock.SetUtcNow(end);
        await Assert.ThrowsAsync<ConflictException>(() => service.StartOrResumeAsync(exam.Id, student.Id));

        // Unassigned student -> 403 Forbidden
        clock.SetUtcNow(start.AddMinutes(10));
        await Assert.ThrowsAsync<ForbiddenException>(() => service.StartOrResumeAsync(exam.Id, Guid.NewGuid()));
    }

    [Fact]
    public async Task DoubleFinalize_CreatesExactlyOneResult()
    {
        using var testDb = new SqliteTestDb();
        var start = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var end = new DateTime(2026, 12, 15, 12, 0, 0, DateTimeKind.Utc);
        var (_, student, exam, _) = await SeedExamScenarioAsync(testDb, start, end);

        var clock = new FakeTimeProvider(start.AddMinutes(10));
        await using var db = testDb.CreateContext();
        var service = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);

        var (attempt, _) = await service.StartOrResumeAsync(exam.Id, student.Id);

        var r1 = await service.FinalizeAttemptAsync(attempt.AttemptId, AttemptStatus.Submitted, FinalizedReason.Manual);
        var r2 = await service.FinalizeAttemptAsync(attempt.AttemptId, AttemptStatus.AutoSubmitted, FinalizedReason.ExamEnded);

        Assert.Equal(r1.Id, r2.Id);
        await using var verifyDb = testDb.CreateContext();
        Assert.Equal(1, await verifyDb.ExamResults.CountAsync(r => r.AttemptId == attempt.AttemptId));
    }

    [Fact]
    public async Task EvaluationArithmetic_AppliesPositiveNegativeAndUnansweredMarks()
    {
        using var testDb = new SqliteTestDb();
        var start = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var end = new DateTime(2026, 12, 15, 12, 0, 0, DateTimeKind.Utc);
        var (_, student, exam, questions) = await SeedExamScenarioAsync(
            testDb, start, end, passingMarks: 2m, negativeMark: 0.5m, unansweredMarks: 0m);

        var clock = new FakeTimeProvider(start.AddMinutes(5));
        await using var db = testDb.CreateContext();
        var service = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);

        var (attempt, _) = await service.StartOrResumeAsync(exam.Id, student.Id);

        // Q1 correct (+2), Q2 wrong (-0.5), Q3 unanswered (0) => 1.5 / 6 = 25.00%, IsPassed = false (< 2)
        var q1Correct = questions[0].Options.First(o => o.IsCorrect).Id;
        var q2Wrong = questions[1].Options.First(o => !o.IsCorrect).Id;

        await service.SaveAnswerAsync(attempt.AttemptId, questions[0].Id, new SaveAnswerRequest { SelectedOptionId = q1Correct }, student.Id);
        await service.SaveAnswerAsync(attempt.AttemptId, questions[1].Id, new SaveAnswerRequest { SelectedOptionId = q2Wrong }, student.Id);

        var result = await service.FinalizeAttemptAsync(attempt.AttemptId, AttemptStatus.Submitted, FinalizedReason.Manual);

        Assert.Equal(1, result.CorrectCount);
        Assert.Equal(1, result.WrongCount);
        Assert.Equal(1, result.UnansweredCount);
        Assert.Equal(1.5m, result.MarksObtained);
        Assert.Equal(25.00m, result.Percentage);
        Assert.False(result.IsPassed);
    }

    [Fact]
    public async Task StudentAttemptResponse_NeverContainsIsCorrectOrExplanation()
    {
        using var testDb = new SqliteTestDb();
        var start = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var end = new DateTime(2026, 12, 15, 12, 0, 0, DateTimeKind.Utc);
        var (_, student, exam, _) = await SeedExamScenarioAsync(testDb, start, end);

        var clock = new FakeTimeProvider(start.AddMinutes(5));
        await using var db = testDb.CreateContext();
        var service = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);

        var (attempt, _) = await service.StartOrResumeAsync(exam.Id, student.Id);

        var json = JsonSerializer.Serialize(attempt);
        Assert.DoesNotContain("isCorrect", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("explanation", json, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task BackgroundWorker_SweepsAndAutoFinalizesExpiredAttempts()
    {
        using var testDb = new SqliteTestDb();
        var start = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var end = new DateTime(2026, 12, 15, 12, 0, 0, DateTimeKind.Utc);
        var (_, student, exam, _) = await SeedExamScenarioAsync(testDb, start, end, TimingMode.FixedWindow);

        var clock = new FakeTimeProvider(start.AddMinutes(20));

        var services = new ServiceCollection();
        services.AddSingleton<TimeProvider>(clock);
        services.AddScoped(_ => testDb.CreateContext());
        services.AddScoped<IAttemptService>(sp =>
            new AttemptService(sp.GetRequiredService<AppDbContext>(), clock, NullLogger<AttemptService>.Instance));

        using var provider = services.BuildServiceProvider();

        using (var scope = provider.CreateScope())
        {
            var attemptSvc = scope.ServiceProvider.GetRequiredService<IAttemptService>();
            await attemptSvc.StartOrResumeAsync(exam.Id, student.Id);
        }

        // Advance past deadline without student calling any endpoint
        clock.SetUtcNow(end.AddSeconds(10));

        var worker = new ExamFinalizationWorker(
            provider.GetRequiredService<IServiceScopeFactory>(),
            clock,
            NullLogger<ExamFinalizationWorker>.Instance);

        await worker.SweepExpiredAttemptsAsync(CancellationToken.None);

        await using var verifyDb = testDb.CreateContext();
        var attempt = await verifyDb.ExamAttempts.FirstAsync();
        Assert.Equal(AttemptStatus.AutoSubmitted, attempt.Status);
        Assert.Equal(end, attempt.SubmittedAtUtc);
        Assert.Equal(1, await verifyDb.ExamResults.CountAsync());
    }

    [Fact]
    public async Task PerStudentDuration_1410Gives1440_WindowEnd1425CapsAt1425_AndResumePreservesDeadline()
    {
        using var testDb = new SqliteTestDb();
        var start = new DateTime(2026, 12, 15, 14, 0, 0, DateTimeKind.Utc);
        var openEnd = new DateTime(2026, 12, 15, 16, 0, 0, DateTimeKind.Utc);
        var (_, student1, exam1, _) = await SeedExamScenarioAsync(testDb, start, openEnd, TimingMode.PerStudentDuration, durationMinutes: 30);

        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 14, 10, 0, DateTimeKind.Utc));
        await using var db = testDb.CreateContext();
        var service = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);

        var (firstStart, createdFirst) = await service.StartOrResumeAsync(exam1.Id, student1.Id);
        Assert.True(createdFirst);
        Assert.False(firstStart.IsResumed);
        Assert.Equal(new DateTime(2026, 12, 15, 14, 40, 0, DateTimeKind.Utc), firstStart.DeadlineUtc);

        // Resuming 12 minutes later (refresh simulation) keeps original 14:40 deadline (never resets timer)
        clock.Advance(TimeSpan.FromMinutes(12));
        var (resumed, createdSecond) = await service.StartOrResumeAsync(exam1.Id, student1.Id);
        Assert.False(createdSecond);
        Assert.True(resumed.IsResumed);
        Assert.Equal(new DateTime(2026, 12, 15, 14, 40, 0, DateTimeKind.Utc), resumed.DeadlineUtc);

        // Window ending at 14:25 caps a 30-min exam started at 14:10 to 14:25
        var cappedEnd = new DateTime(2026, 12, 15, 14, 25, 0, DateTimeKind.Utc);
        var (_, student2, exam2, _) = await SeedExamScenarioAsync(testDb, start, cappedEnd, TimingMode.PerStudentDuration, durationMinutes: 30);
        clock.SetUtcNow(new DateTime(2026, 12, 15, 14, 10, 0, DateTimeKind.Utc));
        var (cappedAttempt, _) = await service.StartOrResumeAsync(exam2.Id, student2.Id);
        Assert.Equal(cappedEnd, cappedAttempt.DeadlineUtc);
    }

    [Fact]
    public async Task SubmitAsync_ReturnsImmediateEvaluatedResult_WhenResultPublished()
    {
        using var testDb = new SqliteTestDb();
        var start = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var end = new DateTime(2026, 12, 15, 12, 0, 0, DateTimeKind.Utc);
        var (_, student, exam, questions) = await SeedExamScenarioAsync(testDb, start, end);

        var clock = new FakeTimeProvider(start.AddMinutes(5));
        await using var db = testDb.CreateContext();
        var service = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);

        var (attempt, _) = await service.StartOrResumeAsync(exam.Id, student.Id);
        // Answer 2 of 3 questions correctly (4 marks out of 6)
        for (int i = 0; i < 2; i++)
        {
            var correctOpt = questions[i].Options.First(o => o.IsCorrect);
            await service.SaveAnswerAsync(attempt.AttemptId, questions[i].Id, new SaveAnswerRequest { SelectedOptionId = correctOpt.Id }, student.Id);
        }

        var submission = await service.SubmitAsync(attempt.AttemptId, student.Id);

        Assert.True(submission.IsResultPublished);
        Assert.NotNull(submission.Result);
        Assert.Equal(4m, submission.Result!.MarksObtained);
        Assert.Equal(6m, submission.Result.TotalMarks);
        Assert.Equal(2, submission.Result.CorrectCount);
        Assert.Equal(0, submission.Result.WrongCount);
        Assert.Equal(1, submission.Result.UnansweredCount);
        Assert.True(submission.Result.IsPassed);
    }
}
