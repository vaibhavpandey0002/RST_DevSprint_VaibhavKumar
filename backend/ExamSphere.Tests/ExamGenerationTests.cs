using ExamSphere.Api.Data.Seed;
using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services;
using ExamSphere.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace ExamSphere.Tests;

public class ExamGenerationTests
{
    [Fact]
    public async Task GenerateExam_PicksRequestedDifficultyCounts_ComputesMarks_AndAssignsAllStudents()
    {
        using var testDb = new SqliteTestDb();
        using var db = testDb.CreateContext();
        var clock = new FakeTimeProvider(DateTime.UtcNow);

        await DatabaseSeeder.SeedAsync(db, clock);
        await QuestionBankSeeder.SeedFromDirectoryAsync(db, clock, QuestionBankSeeder.ResolveQuestionsDirectory());

        var examiner1 = await db.Users.SingleAsync(u => u.Email == "examiner@examsphere.com");
        var javaSubject = await db.Subjects.SingleAsync(s => s.Code == "JAVA");

        var svc = new ExamService(db, clock);
        var now = clock.GetUtcNow().UtcDateTime;

        var result = await svc.GenerateExamAsync(new GenerateExamRequest
        {
            Title = "Java Weekly Test",
            SubjectId = javaSubject.Id,
            EasyCount = 5,
            MediumCount = 8,
            HardCount = 2,
            DurationMinutes = 30,
            TimingMode = TimingMode.PerStudentDuration,
            StartTimeUtc = now,
            EndTimeUtc = now.AddDays(3),
            PassingPercentage = 40m,
            EnforceProctoring = true,
            MaxViolations = 1,
            RequireFullscreen = true,
            AssignToAllStudents = true,
            Publish = true
        }, examiner1.Id, UserRole.Examiner);

        Assert.Equal("Java Weekly Test", result.Title);
        Assert.Equal(15, result.Questions.Count);
        Assert.Equal(5, result.Questions.Count(q => q.Difficulty == QuestionDifficulty.Easy));
        Assert.Equal(8, result.Questions.Count(q => q.Difficulty == QuestionDifficulty.Medium));
        Assert.Equal(2, result.Questions.Count(q => q.Difficulty == QuestionDifficulty.Hard));
        // 5*1 + 8*2 + 2*3 = 27 marks; 40% = 10.80
        Assert.Equal(27m, result.TotalMarks);
        Assert.Equal(10.80m, result.PassingMarks);
        Assert.True(result.IsPublished);
        Assert.Equal(8, result.AssignedCount);
    }

    [Fact]
    public async Task GenerateExam_RejectsWith422_WhenBankHasTooFewQuestionsOfRequestedDifficulty()
    {
        using var testDb = new SqliteTestDb();
        using var db = testDb.CreateContext();
        var clock = new FakeTimeProvider(DateTime.UtcNow);

        await DatabaseSeeder.SeedAsync(db, clock);
        await QuestionBankSeeder.SeedFromDirectoryAsync(db, clock, QuestionBankSeeder.ResolveQuestionsDirectory());

        var examiner1 = await db.Users.SingleAsync(u => u.Email == "examiner@examsphere.com");
        var pythonSubject = await db.Subjects.SingleAsync(s => s.Code == "PY");

        var svc = new ExamService(db, clock);
        var now = clock.GetUtcNow().UtcDateTime;

        // Bank has 8 Hard questions; requesting 9 must fail cleanly with UnprocessableEntityException (422)
        var ex = await Assert.ThrowsAsync<UnprocessableEntityException>(() => svc.GenerateExamAsync(new GenerateExamRequest
        {
            Title = "Impossible Test",
            SubjectId = pythonSubject.Id,
            EasyCount = 2,
            MediumCount = 2,
            HardCount = 9,
            DurationMinutes = 30,
            TimingMode = TimingMode.PerStudentDuration,
            StartTimeUtc = now,
            EndTimeUtc = now.AddDays(1),
            AssignToAllStudents = true
        }, examiner1.Id, UserRole.Examiner));

        Assert.Contains("Hard: requested 9, available 8", ex.Message);
    }

    [Fact]
    public async Task GenerateExam_EnforcesExaminerOwnership_AndAdminCanSeeAll()
    {
        using var testDb = new SqliteTestDb();
        using var db = testDb.CreateContext();
        var clock = new FakeTimeProvider(DateTime.UtcNow);

        await DatabaseSeeder.SeedAsync(db, clock);
        await QuestionBankSeeder.SeedFromDirectoryAsync(db, clock, QuestionBankSeeder.ResolveQuestionsDirectory());

        var examiner2 = await db.Users.SingleAsync(u => u.Email == "examiner2@examsphere.com");
        var admin = await db.Users.SingleAsync(u => u.Email == "admin@examsphere.com");
        var reactSubject = await db.Subjects.SingleAsync(s => s.Code == "REACT");

        var svc = new ExamService(db, clock);
        var now = clock.GetUtcNow().UtcDateTime;

        // Examiner 2 owns 0 React questions (they belong to Examiner 1)
        await Assert.ThrowsAsync<UnprocessableEntityException>(() => svc.GenerateExamAsync(new GenerateExamRequest
        {
            Title = "Unauthorized Bank Pull",
            SubjectId = reactSubject.Id,
            EasyCount = 1,
            DurationMinutes = 20,
            TimingMode = TimingMode.PerStudentDuration,
            StartTimeUtc = now,
            EndTimeUtc = now.AddDays(1)
        }, examiner2.Id, UserRole.Examiner));

        // Admin sees all questions regardless of creator
        var adminGenerated = await svc.GenerateExamAsync(new GenerateExamRequest
        {
            Title = "Admin React Test",
            SubjectId = reactSubject.Id,
            EasyCount = 3,
            MediumCount = 3,
            HardCount = 1,
            DurationMinutes = 25,
            TimingMode = TimingMode.PerStudentDuration,
            StartTimeUtc = now,
            EndTimeUtc = now.AddDays(1),
            AssignToAllStudents = true
        }, admin.Id, UserRole.Administrator);

        Assert.Equal(7, adminGenerated.Questions.Count);
    }

    [Fact]
    public async Task GenerateExam_RollsBackTransaction_WhenAssignmentFails()
    {
        using var testDb = new SqliteTestDb();
        using var db = testDb.CreateContext();
        var clock = new FakeTimeProvider(DateTime.UtcNow);

        await DatabaseSeeder.SeedAsync(db, clock);
        await QuestionBankSeeder.SeedFromDirectoryAsync(db, clock, QuestionBankSeeder.ResolveQuestionsDirectory());

        var examiner1 = await db.Users.SingleAsync(u => u.Email == "examiner@examsphere.com");
        var sqlSubject = await db.Subjects.SingleAsync(s => s.Code == "SQL");
        var countBefore = await db.Examinations.CountAsync();

        var svc = new ExamService(db, clock);
        var now = clock.GetUtcNow().UtcDateTime;

        await Assert.ThrowsAsync<NotFoundException>(() => svc.GenerateExamAsync(new GenerateExamRequest
        {
            Title = "Rollback Verification Test",
            SubjectId = sqlSubject.Id,
            EasyCount = 3,
            DurationMinutes = 20,
            TimingMode = TimingMode.PerStudentDuration,
            StartTimeUtc = now,
            EndTimeUtc = now.AddDays(1),
            AssignToAllStudents = false,
            StudentIds = [Guid.NewGuid()] // Non-existent student triggers rollback after exam & examQuestions insert
        }, examiner1.Id, UserRole.Examiner));

        var countAfter = await db.Examinations.CountAsync();
        Assert.Equal(countBefore, countAfter);
        Assert.False(await db.Examinations.AnyAsync(e => e.Title == "Rollback Verification Test"));
    }
}
