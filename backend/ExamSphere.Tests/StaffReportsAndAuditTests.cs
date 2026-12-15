using System.Text;
using ExamSphere.Api.DTOs.Attempts;
using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.DTOs.Reports;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services;
using ExamSphere.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace ExamSphere.Tests;

public class StaffReportsAndAuditTests
{
    [Fact]
    public async Task LiveMonitorAndAnalytics_RespectExaminerOwnership_AndComputeQuestionDifficultyAndCsv()
    {
        using var testDb = new SqliteTestDb();
        var now = new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc);
        var clock = new FakeTimeProvider(now);

        await using var db = testDb.CreateContext();

        var ex1 = new User { Id = Guid.NewGuid(), FullName = "Ex1", Email = "ex1@t.com", PasswordHash = "h", Role = UserRole.Examiner, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now };
        var ex2 = new User { Id = Guid.NewGuid(), FullName = "Ex2", Email = "ex2@t.com", PasswordHash = "h", Role = UserRole.Examiner, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now };
        var s1 = new User { Id = Guid.NewGuid(), FullName = "Student One", Email = "s1@t.com", PasswordHash = "h", Role = UserRole.Student, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now };
        var s2 = new User { Id = Guid.NewGuid(), FullName = "Student Two", Email = "s2@t.com", PasswordHash = "h", Role = UserRole.Student, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now };
        var sub = new Subject { Id = Guid.NewGuid(), Name = "CS", Code = "CS", CreatedById = ex1.Id, IsActive = true, CreatedAtUtc = now };

        var q1 = new Question
        {
            Id = Guid.NewGuid(), SubjectId = sub.Id, Text = "Q1", Difficulty = QuestionDifficulty.Easy, Marks = 2m, IsActive = true, CreatedById = ex1.Id, CreatedAtUtc = now, UpdatedAtUtc = now,
            Options = Enumerable.Range(1, 4).Select(i => new QuestionOption { Id = Guid.NewGuid(), Text = $"O{i}", IsCorrect = i == 1, DisplayOrder = i }).ToList()
        };

        var exam = new Examination
        {
            Id = Guid.NewGuid(), Title = "Ex1 Analytics Exam", SubjectId = sub.Id, CreatedById = ex1.Id,
            TotalMarks = 2m, PassingMarks = 1m, StartTimeUtc = now.AddMinutes(-10), EndTimeUtc = now.AddHours(2),
            TimingMode = TimingMode.PerStudentDuration, DurationMinutes = 30, IsPublished = true, CreatedAtUtc = now, UpdatedAtUtc = now
        };
        exam.ExamQuestions.Add(new ExamQuestion { ExamId = exam.Id, QuestionId = q1.Id, DisplayOrder = 1 });
        exam.ExamAssignments.Add(new ExamAssignment { Id = Guid.NewGuid(), ExamId = exam.Id, StudentId = s1.Id, AssignedAtUtc = now });
        exam.ExamAssignments.Add(new ExamAssignment { Id = Guid.NewGuid(), ExamId = exam.Id, StudentId = s2.Id, AssignedAtUtc = now });

        db.Users.AddRange(ex1, ex2, s1, s2);
        db.Subjects.Add(sub);
        db.Questions.Add(q1);
        db.Examinations.Add(exam);
        await db.SaveChangesAsync();

        var attemptSvc = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);
        var reportsSvc = new StaffReportsService(db, clock);
        var examSvc = new ExamService(db, clock);

        // s1 starts and stays InProgress; s2 submits right answer
        await attemptSvc.StartOrResumeAsync(exam.Id, s1.Id);
        var (a2, _) = await attemptSvc.StartOrResumeAsync(exam.Id, s2.Id);
        await attemptSvc.SaveAnswerAsync(a2.AttemptId, q1.Id, new SaveAnswerRequest { SelectedOptionId = q1.Options.First(o => o.IsCorrect).Id }, s2.Id);
        await attemptSvc.SubmitAsync(a2.AttemptId, s2.Id);

        var liveEx1 = await reportsSvc.GetLiveAttemptsAsync(ex1.Id, UserRole.Examiner);
        var liveEx2 = await reportsSvc.GetLiveAttemptsAsync(ex2.Id, UserRole.Examiner);
        Assert.Single(liveEx1);
        Assert.Equal(s1.Id, liveEx1[0].StudentId);
        Assert.Empty(liveEx2);

        // Ownership enforced on analytics & export
        await Assert.ThrowsAsync<ForbiddenException>(() => reportsSvc.GetExamAnalyticsAsync(exam.Id, ex2.Id, UserRole.Examiner));
        await Assert.ThrowsAsync<ForbiddenException>(() => reportsSvc.ExportExamResultsCsvAsync(exam.Id, ex2.Id, UserRole.Examiner));

        var analytics = await reportsSvc.GetExamAnalyticsAsync(exam.Id, ex1.Id, UserRole.Examiner);
        Assert.Equal(1, analytics.TotalEvaluated);
        Assert.Equal(100m, analytics.AveragePercentage);
        Assert.Single(analytics.QuestionStats);
        Assert.Equal(100m, analytics.QuestionStats[0].CorrectRatePercentage);

        var (csvBytes, fileName) = await reportsSvc.ExportExamResultsCsvAsync(exam.Id, ex1.Id, UserRole.Examiner);
        var csvText = Encoding.UTF8.GetString(csvBytes);
        Assert.EndsWith(".csv", fileName);
        Assert.Contains("Student Two,s2@t.com,Submitted,2,2,100", csvText);

        // Duplicate exam + AuditLogs
        var dup = await examSvc.DuplicateExamAsync(exam.Id, ex1.Id, UserRole.Examiner);
        Assert.Equal("Copy of Ex1 Analytics Exam", dup.Title);
        Assert.False(dup.IsPublished);
        Assert.Single(dup.Questions);

        var audits = await reportsSvc.GetAuditLogsAsync(new AuditLogQueryParams());
        Assert.Contains(audits.Items, a => a.Action == "ExamDuplicated");
    }
}
