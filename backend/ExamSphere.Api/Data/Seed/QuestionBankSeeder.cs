using System.Text.Json;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Data.Seed;

/// <summary>
/// Loads, validates, and idempotently seeds subject-wise MCQ question banks from JSON files.
/// </summary>
public static class QuestionBankSeeder
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public static string ResolveQuestionsDirectory(string? contentRootPath = null)
    {
        var baseDirCandidate = Path.Combine(AppContext.BaseDirectory, "Data", "Seed", "questions");
        if (Directory.Exists(baseDirCandidate))
            return baseDirCandidate;

        if (!string.IsNullOrWhiteSpace(contentRootPath))
        {
            var contentCandidate = Path.Combine(contentRootPath, "Data", "Seed", "questions");
            if (Directory.Exists(contentCandidate))
                return contentCandidate;
        }

        return baseDirCandidate;
    }

    public static async Task SeedFromDirectoryAsync(
        AppDbContext db,
        TimeProvider timeProvider,
        string? questionsDirectory = null,
        CancellationToken ct = default)
    {
        var dir = questionsDirectory ?? ResolveQuestionsDirectory();
        if (!Directory.Exists(dir))
            throw new InvalidOperationException($"Question bank seed directory not found: {dir}");

        var jsonPaths = Directory.GetFiles(dir, "*.json", SearchOption.TopDirectoryOnly)
            .OrderBy(p => p, StringComparer.OrdinalIgnoreCase)
            .ToArray();

        if (jsonPaths.Length == 0)
            throw new InvalidOperationException($"No question bank JSON files found in: {dir}");

        var parsed = new List<(string FileName, QuestionBankFile? Bank)>(jsonPaths.Length);
        foreach (var path in jsonPaths)
        {
            var fileName = Path.GetFileName(path);
            await using var stream = File.OpenRead(path);
            QuestionBankFile? bank;
            try
            {
                bank = await JsonSerializer.DeserializeAsync<QuestionBankFile>(stream, JsonOptions, ct);
            }
            catch (JsonException ex)
            {
                throw new InvalidOperationException($"{fileName}: Invalid JSON format ({ex.Message}).", ex);
            }
            parsed.Add((fileName, bank));
        }

        QuestionBankValidator.ValidateOrThrow(parsed);

        var owner = await db.Users
            .OrderBy(u => u.Email == "examiner@examsphere.com" ? 0 : (u.Role == UserRole.Examiner ? 1 : 2))
            .ThenBy(u => u.CreatedAtUtc)
            .FirstOrDefaultAsync(u => u.Role == UserRole.Examiner || u.Role == UserRole.Administrator, ct);

        if (owner is null)
            throw new InvalidOperationException("Cannot seed question bank: no Examiner or Administrator user exists.");

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var existingSubjects = await db.Subjects.ToListAsync(ct);

        foreach (var (_, bank) in parsed)
        {
            if (bank is null) continue;

            var targetCode = bank.SubjectCode.Trim().ToUpperInvariant();
            var targetName = bank.SubjectName.Trim();

            var subject = existingSubjects.FirstOrDefault(s =>
                string.Equals(s.Code, targetCode, StringComparison.OrdinalIgnoreCase))
                ?? existingSubjects.FirstOrDefault(s =>
                string.Equals(s.Name, targetName, StringComparison.OrdinalIgnoreCase));

            if (subject is null)
            {
                subject = new Subject
                {
                    Id = Guid.NewGuid(),
                    Code = targetCode,
                    Name = targetName,
                    Description = $"{targetName} technical assessment bank.",
                    IsActive = true,
                    CreatedById = owner.Id,
                    CreatedAtUtc = now
                };
                db.Subjects.Add(subject);
                existingSubjects.Add(subject);
            }
            else if (!string.Equals(subject.Code, targetCode, StringComparison.OrdinalIgnoreCase)
                     && !existingSubjects.Any(s => s.Id != subject.Id && string.Equals(s.Code, targetCode, StringComparison.OrdinalIgnoreCase)))
            {
                subject.Code = targetCode;
            }

            var existingQuestions = await db.Questions
                .Where(q => q.SubjectId == subject.Id)
                .Select(q => q.Text)
                .ToListAsync(ct);

            var existingNormalized = new HashSet<string>(
                existingQuestions.Select(QuestionBankValidator.NormalizeText),
                StringComparer.Ordinal);

            foreach (var item in bank.Questions)
            {
                var norm = QuestionBankValidator.NormalizeText(item.Text);
                if (!existingNormalized.Add(norm))
                    continue;

                var question = new Question
                {
                    Id = Guid.NewGuid(),
                    SubjectId = subject.Id,
                    Text = item.Text.Trim(),
                    Difficulty = Enum.Parse<QuestionDifficulty>(item.Difficulty.Trim(), ignoreCase: true),
                    Marks = item.Marks,
                    Explanation = string.IsNullOrWhiteSpace(item.Explanation) ? null : item.Explanation.Trim(),
                    IsActive = true,
                    CreatedById = owner.Id,
                    CreatedAtUtc = now,
                    UpdatedAtUtc = now
                };

                for (int order = 0; order < item.Options.Count; order++)
                {
                    var opt = item.Options[order];
                    question.Options.Add(new QuestionOption
                    {
                        Id = Guid.NewGuid(),
                        QuestionId = question.Id,
                        Text = opt.Text.Trim(),
                        IsCorrect = opt.IsCorrect,
                        DisplayOrder = order + 1
                    });
                }

                db.Questions.Add(question);
            }
        }

        await db.SaveChangesAsync(ct);
    }
}
