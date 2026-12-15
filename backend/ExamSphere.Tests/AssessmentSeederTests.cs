using ExamSphere.Api.Data.Seed;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace ExamSphere.Tests;

public class AssessmentSeederTests
{
    [Fact]
    public async Task AssessmentSeeder_SeedsAllAssessmentsWithExpectedDurationsAndIsIdempotent()
    {
        using var testDb = new SqliteTestDb();
        using var db = testDb.CreateContext();
        var clock = new FakeTimeProvider(DateTime.UtcNow);

        await DatabaseSeeder.SeedAsync(db, clock);
        await QuestionBankSeeder.SeedFromDirectoryAsync(db, clock, QuestionBankSeeder.ResolveQuestionsDirectory());
        await AssessmentSeeder.SeedAsync(db, clock, windowDays: 14);

        var countAfterFirst = await db.Examinations.CountAsync();

        // Add an attempt to Python Fundamentals Assessment and mutate a field check to ensure seeder never alters exams with attempts
        var pythonFund = await db.Examinations.SingleAsync(e => e.Title == "Python Fundamentals Assessment");
        var student = await db.Users.FirstAsync(u => u.Role == UserRole.Student);
        db.ExamAttempts.Add(new ExamAttempt
        {
            Id = Guid.NewGuid(),
            ExamId = pythonFund.Id,
            StudentId = student.Id,
            StartedAtUtc = clock.GetUtcNow().UtcDateTime,
            DeadlineUtc = clock.GetUtcNow().UtcDateTime.AddMinutes(30),
            Status = AttemptStatus.InProgress
        });
        await db.SaveChangesAsync();

        await AssessmentSeeder.SeedAsync(db, clock, windowDays: 14);
        var countAfterSecond = await db.Examinations.CountAsync();

        Assert.Equal(countAfterFirst, countAfterSecond);

        // Fundamentals assessments (30 min, 20 questions, strict MaxViolations=1)
        foreach (var name in new[] { "Python", "Java", "C#", "JavaScript", "C++", "SQL & Databases", "HTML & CSS", "Data Structures & Algorithms", "React" })
        {
            var exam = await db.Examinations.Include(e => e.ExamQuestions).Include(e => e.ExamAssignments)
                .SingleOrDefaultAsync(e => e.Title == $"{name} Fundamentals Assessment");
            Assert.NotNull(exam);
            Assert.Equal(20, exam!.ExamQuestions.Count);
            Assert.Equal(30, exam.DurationMinutes);
            Assert.Equal(TimingMode.PerStudentDuration, exam.TimingMode);
            Assert.True(exam.EnforceProctoring);
            Assert.True(exam.RequireFullscreen);
            Assert.Equal(1, exam.MaxViolations);
            Assert.Equal(8, exam.ExamAssignments.Count);
            Assert.Equal(Math.Round(exam.TotalMarks * 0.40m, 2, MidpointRounding.AwayFromZero), exam.PassingMarks);
        }

        // Advanced challenges (45 min, 15 questions, negative marking on Python)
        foreach (var name in new[] { "Python", "Java", "C#", "JavaScript" })
        {
            var exam = await db.Examinations.Include(e => e.ExamQuestions)
                .SingleOrDefaultAsync(e => e.Title == $"{name} Advanced Challenge");
            Assert.NotNull(exam);
            Assert.Equal(15, exam!.ExamQuestions.Count);
            Assert.Equal(45, exam.DurationMinutes);
            Assert.Equal(name == "Python" ? 0.5m : 0m, exam.NegativeMarkPerWrong);
        }

        var fullStack = await db.Examinations.Include(e => e.ExamQuestions)
            .SingleOrDefaultAsync(e => e.Title == "Full Stack Mock Test");
        Assert.NotNull(fullStack);
        Assert.Equal(30, fullStack!.ExamQuestions.Count);
        Assert.Equal(60, fullStack.DurationMinutes);

        var quickQuiz = await db.Examinations.Include(e => e.ExamQuestions)
            .SingleOrDefaultAsync(e => e.Title == "Quick Quiz (Fixed Window Demo)");
        Assert.NotNull(quickQuiz);
        Assert.Equal(10, quickQuiz!.ExamQuestions.Count);
        Assert.Equal(TimingMode.FixedWindow, quickQuiz.TimingMode);
        Assert.Null(quickQuiz.DurationMinutes);
        Assert.Equal(3, quickQuiz.MaxViolations);
    }
}
