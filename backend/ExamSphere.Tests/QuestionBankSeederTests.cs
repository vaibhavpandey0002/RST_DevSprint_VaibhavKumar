using ExamSphere.Api.Data.Seed;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Tests.Helpers;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace ExamSphere.Tests;

public class QuestionBankSeederTests
{
    private static readonly string[] ExpectedCodes =
        ["PY", "JAVA", "CS", "JS", "CPP", "SQL", "WEB", "DSA", "REACT"];

    [Fact]
    public void Validator_RejectsMalformedQuestionsWithReadableMessages()
    {
        var badBank = new QuestionBankFile
        {
            SubjectCode = "BAD",
            SubjectName = "Bad Subject",
            Questions =
            [
                new QuestionBankItem
                {
                    Text = "",
                    Difficulty = "Unknown",
                    Marks = 0,
                    Options =
                    [
                        new() { Text = "A", IsCorrect = true },
                        new() { Text = "A", IsCorrect = true },
                        new() { Text = "C", IsCorrect = false }
                    ]
                },
                new QuestionBankItem
                {
                    Text = "Valid Question",
                    Difficulty = "Easy",
                    Marks = 1,
                    Options =
                    [
                        new() { Text = "One", IsCorrect = true },
                        new() { Text = "Two", IsCorrect = false },
                        new() { Text = "Three", IsCorrect = false },
                        new() { Text = "Four", IsCorrect = false }
                    ]
                },
                new QuestionBankItem
                {
                    Text = "  valid   question ",
                    Difficulty = "Medium",
                    Marks = 2,
                    Options =
                    [
                        new() { Text = "One", IsCorrect = true },
                        new() { Text = "Two", IsCorrect = false },
                        new() { Text = "Three", IsCorrect = false },
                        new() { Text = "Four", IsCorrect = false }
                    ]
                }
            ]
        };

        var ex = Assert.Throws<InvalidOperationException>(() =>
            QuestionBankValidator.ValidateOrThrow([("bad.json", badBank)]));

        Assert.Contains("bad.json [Q1]", ex.Message);
        Assert.Contains("Question text is empty", ex.Message);
        Assert.Contains("Invalid difficulty", ex.Message);
        Assert.Contains("Marks must be > 0", ex.Message);
        Assert.Contains("Must have exactly 4 options", ex.Message);
        Assert.Contains("bad.json [Q3]", ex.Message);
        Assert.Contains("Duplicate question text", ex.Message);
    }

    [Fact]
    public void Validator_RejectsZeroOrMultipleCorrectOptionsAndDuplicateOptionTexts()
    {
        var bank = new QuestionBankFile
        {
            SubjectCode = "TST",
            SubjectName = "Test",
            Questions =
            [
                new QuestionBankItem
                {
                    Text = "Q1?",
                    Difficulty = "Easy",
                    Marks = 1,
                    Options =
                    [
                        new() { Text = "Same", IsCorrect = false },
                        new() { Text = "same", IsCorrect = false },
                        new() { Text = "C", IsCorrect = false },
                        new() { Text = "D", IsCorrect = false }
                    ]
                }
            ]
        };

        var errors = QuestionBankValidator.ValidateFile("test.json", bank);
        Assert.Contains(errors, e => e.Contains("exactly 1 correct option"));
        Assert.Contains(errors, e => e.Contains("Duplicate option text"));
    }

    [Fact]
    public async Task Seeder_IsIdempotent_AndPopulatesAll9SubjectsWith30QuestionsAndBalancedSlots()
    {
        using var testDb = new SqliteTestDb();
        using var db = testDb.CreateContext();
        var clock = new FakeTimeProvider(DateTime.UtcNow);

        db.Users.Add(new User
        {
            Id = Guid.NewGuid(),
            FullName = "Examiner One",
            Email = "examiner@examsphere.com",
            PasswordHash = "hash",
            Role = UserRole.Examiner,
            IsActive = true,
            CreatedAtUtc = clock.GetUtcNow().UtcDateTime,
            UpdatedAtUtc = clock.GetUtcNow().UtcDateTime
        });
        await db.SaveChangesAsync();

        var questionsDir = QuestionBankSeeder.ResolveQuestionsDirectory();
        await QuestionBankSeeder.SeedFromDirectoryAsync(db, clock, questionsDir);
        var countAfterFirst = await db.Questions.CountAsync();
        var subjectCountAfterFirst = await db.Subjects.CountAsync();

        await QuestionBankSeeder.SeedFromDirectoryAsync(db, clock, questionsDir);
        var countAfterSecond = await db.Questions.CountAsync();
        var subjectCountAfterSecond = await db.Subjects.CountAsync();

        Assert.Equal(270, countAfterFirst);
        Assert.Equal(9, subjectCountAfterFirst);
        Assert.Equal(countAfterFirst, countAfterSecond);
        Assert.Equal(subjectCountAfterFirst, subjectCountAfterSecond);

        foreach (var code in ExpectedCodes)
        {
            var subject = await db.Subjects.SingleOrDefaultAsync(s => s.Code == code);
            Assert.NotNull(subject);

            var questions = await db.Questions
                .Include(q => q.Options)
                .Where(q => q.SubjectId == subject!.Id)
                .ToListAsync();

            Assert.Equal(30, questions.Count);
            Assert.Equal(10, questions.Count(q => q.Difficulty == QuestionDifficulty.Easy));
            Assert.Equal(12, questions.Count(q => q.Difficulty == QuestionDifficulty.Medium));
            Assert.Equal(8, questions.Count(q => q.Difficulty == QuestionDifficulty.Hard));

            var slots = new int[4];
            foreach (var q in questions)
            {
                Assert.Equal(4, q.Options.Count);
                var correct = q.Options.Single(o => o.IsCorrect);
                Assert.InRange(correct.DisplayOrder, 1, 4);
                slots[correct.DisplayOrder - 1]++;
            }

            foreach (var slotCount in slots)
            {
                var ratio = (double)slotCount / questions.Count;
                Assert.InRange(ratio, 0.15, 0.35);
            }
        }
    }

    [Fact]
    public async Task Seeder_AfterDatabaseSeeder_MergesDsaWithoutDuplicateConflict()
    {
        using var testDb = new SqliteTestDb();
        using var db = testDb.CreateContext();
        var clock = new FakeTimeProvider(DateTime.UtcNow);

        await DatabaseSeeder.SeedAsync(db, clock);
        var questionsDir = QuestionBankSeeder.ResolveQuestionsDirectory();
        await QuestionBankSeeder.SeedFromDirectoryAsync(db, clock, questionsDir);
        var count1 = await db.Questions.CountAsync();

        await QuestionBankSeeder.SeedFromDirectoryAsync(db, clock, questionsDir);
        var count2 = await db.Questions.CountAsync();

        Assert.Equal(count1, count2);
        foreach (var code in ExpectedCodes)
        {
            Assert.True(await db.Subjects.AnyAsync(s => s.Code == code));
        }
    }
}
