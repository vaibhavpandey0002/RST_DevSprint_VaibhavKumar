using ExamSphere.Api.DTOs.Attempts;
using ExamSphere.Api.DTOs.Auth;
using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.DTOs.Monitoring;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services;
using ExamSphere.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace ExamSphere.Tests;

public class SettingsAndAuthorizationTests
{
    [Fact]
    public async Task DeactivatedUserAndPasswordChange_TakeEffectImmediately()
    {
        using var testDb = new SqliteTestDb();
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc));
        var now = clock.GetUtcNow().UtcDateTime;

        var userId = Guid.NewGuid();
        var adminId = Guid.NewGuid();
        var initialHash = BCrypt.Net.BCrypt.HashPassword("Initial@123", workFactor: 4);

        await using (var seedDb = testDb.CreateContext())
        {
            seedDb.Users.AddRange(
                new User
                {
                    Id = adminId,
                    FullName = "Admin",
                    Email = "admin@test.com",
                    PasswordHash = initialHash,
                    Role = UserRole.Administrator,
                    IsActive = true,
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now
                },
                new User
                {
                    Id = userId,
                    FullName = "Student User",
                    Email = "student@test.com",
                    PasswordHash = initialHash,
                    Role = UserRole.Student,
                    IsActive = true,
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now
                });
            await seedDb.SaveChangesAsync();
        }

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:SecretKey"] = "Super_Secret_Unit_Test_Signing_Key_32_Chars!",
                ["Jwt:Issuer"] = "ExamSphere",
                ["Jwt:Audience"] = "ExamSphereUsers",
                ["Jwt:ExpiryMinutes"] = "60"
            })
            .Build();

        await using var db = testDb.CreateContext();
        var jwtService = new JwtService(config, clock);
        var authService = new AuthService(db, jwtService, clock);
        var userService = new UserService(db, clock);

        // Initial login succeeds
        var login1 = await authService.LoginAsync(new LoginRequest { Email = "student@test.com", Password = "Initial@123" });
        Assert.False(string.IsNullOrWhiteSpace(login1.AccessToken));

        // Change password -> old password stops working, new password succeeds
        await authService.ChangePasswordAsync(userId, new ChangePasswordRequest
        {
            CurrentPassword = "Initial@123",
            NewPassword = "Updated@456"
        });

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            authService.LoginAsync(new LoginRequest { Email = "student@test.com", Password = "Initial@123" }));

        var login2 = await authService.LoginAsync(new LoginRequest { Email = "student@test.com", Password = "Updated@456" });
        Assert.Equal(userId, login2.User.Id);

        // Deactivate user -> login fails immediately
        await userService.UpdateUserStatusAsync(userId, false, adminId);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() =>
            authService.LoginAsync(new LoginRequest { Email = "student@test.com", Password = "Updated@456" }));
    }

    [Fact]
    public async Task SelfRegistration_CreatesStudentAndRespectsRememberMeExpiry()
    {
        using var testDb = new SqliteTestDb();
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc));

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:SecretKey"] = "Super_Secret_Unit_Test_Signing_Key_32_Chars!",
                ["Jwt:Issuer"] = "ExamSphere",
                ["Jwt:Audience"] = "ExamSphereUsers",
                ["Jwt:ExpiryMinutes"] = "60",
                ["Jwt:RememberMeExpiryDays"] = "7"
            })
            .Build();

        await using var db = testDb.CreateContext();
        var jwtService = new JwtService(config, clock);
        var authService = new AuthService(db, jwtService, clock);

        var reg = await authService.RegisterAsync(new RegisterRequest
        {
            FullName = "Custom User",
            Email = "custom@example.com",
            Password = "MyPassword@99",
            RememberMe = true
        });

        Assert.Equal("Custom User", reg.User.FullName);
        Assert.Equal(UserRole.Student, reg.User.Role);
        Assert.Equal(clock.GetUtcNow().UtcDateTime.AddDays(7), reg.ExpiresAtUtc);

        await Assert.ThrowsAsync<ConflictException>(() => authService.RegisterAsync(new RegisterRequest
        {
            FullName = "Duplicate",
            Email = "custom@example.com",
            Password = "MyPassword@99"
        }));

        var shortLogin = await authService.LoginAsync(new LoginRequest
        {
            Email = "custom@example.com",
            Password = "MyPassword@99",
            RememberMe = false
        });
        Assert.Equal(clock.GetUtcNow().UtcDateTime.AddMinutes(60), shortLogin.ExpiresAtUtc);
    }

    [Fact]
    public async Task PublishAndPublishResultsSettings_ControlStudentVisibility()
    {
        using var testDb = new SqliteTestDb();
        var clock = new FakeTimeProvider(new DateTime(2026, 12, 15, 10, 0, 0, DateTimeKind.Utc));
        var now = clock.GetUtcNow().UtcDateTime;

        var examiner1Id = Guid.NewGuid();
        var examiner2Id = Guid.NewGuid();
        var studentId = Guid.NewGuid();
        var subjectId = Guid.NewGuid();
        var questionId = Guid.NewGuid();
        var correctOptionId = Guid.NewGuid();
        var examId = Guid.NewGuid();

        await using (var seedDb = testDb.CreateContext())
        {
            seedDb.Users.AddRange(
                new User { Id = examiner1Id, FullName = "Examiner 1", Email = "ex1@test.com", PasswordHash = "h", Role = UserRole.Examiner, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now },
                new User { Id = examiner2Id, FullName = "Examiner 2", Email = "ex2@test.com", PasswordHash = "h", Role = UserRole.Examiner, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now },
                new User { Id = studentId, FullName = "Student", Email = "st@test.com", PasswordHash = "h", Role = UserRole.Student, IsActive = true, CreatedAtUtc = now, UpdatedAtUtc = now }
            );
            seedDb.Subjects.Add(new Subject { Id = subjectId, Name = "Sub", Code = "SUB1", CreatedById = examiner1Id, IsActive = true, CreatedAtUtc = now });
            seedDb.Questions.Add(new Question
            {
                Id = questionId,
                SubjectId = subjectId,
                Text = "Q1",
                Difficulty = QuestionDifficulty.Easy,
                Marks = 5m,
                IsActive = true,
                CreatedById = examiner1Id,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
                Options = new List<QuestionOption>
                {
                    new() { Id = correctOptionId, Text = "A", IsCorrect = true, DisplayOrder = 1 },
                    new() { Id = Guid.NewGuid(), Text = "B", IsCorrect = false, DisplayOrder = 2 },
                    new() { Id = Guid.NewGuid(), Text = "C", IsCorrect = false, DisplayOrder = 3 },
                    new() { Id = Guid.NewGuid(), Text = "D", IsCorrect = false, DisplayOrder = 4 }
                }
            });
            seedDb.Examinations.Add(new Examination
            {
                Id = examId,
                Title = "Visibility Exam",
                SubjectId = subjectId,
                CreatedById = examiner1Id,
                TotalMarks = 5m,
                PassingMarks = 3m,
                StartTimeUtc = now.AddMinutes(-10),
                EndTimeUtc = now.AddHours(2),
                TimingMode = TimingMode.FixedWindow,
                IsPublished = false,
                IsResultPublished = false,
                CreatedAtUtc = now,
                UpdatedAtUtc = now,
                ExamQuestions = new List<ExamQuestion> { new() { ExamId = examId, QuestionId = questionId, DisplayOrder = 1 } },
                ExamAssignments = new List<ExamAssignment> { new() { Id = Guid.NewGuid(), ExamId = examId, StudentId = studentId, AssignedAtUtc = now } }
            });
            await seedDb.SaveChangesAsync();
        }

        await using var db = testDb.CreateContext();
        var examService = new ExamService(db, clock);
        var attemptService = new AttemptService(db, clock, NullLogger<AttemptService>.Instance);
        var resultService = new ResultService(db);
        var proctoringService = new ProctoringService(db, attemptService, clock);

        // Ownership isolation: Examiner 2 cannot read Examiner 1's exam, results, or logs
        await Assert.ThrowsAsync<ForbiddenException>(() => examService.GetExamByIdAsync(examId, examiner2Id, UserRole.Examiner));
        await Assert.ThrowsAsync<ForbiddenException>(() => resultService.GetExamResultsAsync(examId, examiner2Id, UserRole.Examiner));
        await Assert.ThrowsAsync<ForbiddenException>(() => proctoringService.GetExamSummaryAsync(examId, examiner2Id, UserRole.Examiner));

        // Unpublished exam is hidden from student
        Assert.Empty(await examService.GetStudentExamsAsync(studentId));

        // Publish exam -> student sees it, starts, answers, submits
        await examService.PublishExamAsync(examId, examiner1Id, UserRole.Examiner);
        var visible = await examService.GetStudentExamsAsync(studentId);
        Assert.Single(visible);

        var (attempt, _) = await attemptService.StartOrResumeAsync(examId, studentId);
        await attemptService.SaveAnswerAsync(attempt.AttemptId, questionId, new SaveAnswerRequest { SelectedOptionId = correctOptionId }, studentId);
        var submission = await attemptService.SubmitAsync(attempt.AttemptId, studentId);
        Assert.False(submission.IsResultPublished);

        // Unpublished results are hidden from student
        var hiddenResult = await resultService.GetMyResultByAttemptAsync(attempt.AttemptId, studentId);
        Assert.False(hiddenResult.IsResultPublished);
        Assert.Null(hiddenResult.Result);

        // Publish results -> student sees score
        await examService.PublishResultsAsync(examId, examiner1Id, UserRole.Examiner);
        var shownResult = await resultService.GetMyResultByAttemptAsync(attempt.AttemptId, studentId);
        Assert.True(shownResult.IsResultPublished);
        Assert.NotNull(shownResult.Result);
        Assert.Equal(5m, shownResult.Result!.MarksObtained);
        Assert.True(shownResult.Result.IsPassed);
    }
}
