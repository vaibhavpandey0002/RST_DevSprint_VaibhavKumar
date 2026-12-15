using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Data.Seed;

/// <summary>
/// Validates question bank JSON files before database insertion so malformed data fails startup fast.
/// </summary>
public static class QuestionBankValidator
{
    public static IReadOnlyList<string> ValidateFile(string fileName, QuestionBankFile? bank)
    {
        var errors = new List<string>();
        if (bank is null)
        {
            errors.Add($"{fileName}: File deserialized to null.");
            return errors;
        }

        if (string.IsNullOrWhiteSpace(bank.SubjectCode))
            errors.Add($"{fileName}: Missing subjectCode.");

        if (string.IsNullOrWhiteSpace(bank.SubjectName))
            errors.Add($"{fileName}: Missing subjectName.");

        if (bank.Questions is null || bank.Questions.Count == 0)
        {
            errors.Add($"{fileName}: No questions found.");
            return errors;
        }

        var seenQuestionTexts = new HashSet<string>(StringComparer.Ordinal);

        for (int i = 0; i < bank.Questions.Count; i++)
        {
            var q = bank.Questions[i];
            var label = $"{fileName} [Q{i + 1}]";

            if (string.IsNullOrWhiteSpace(q.Text))
            {
                errors.Add($"{label}: Question text is empty.");
            }
            else
            {
                var normalized = NormalizeText(q.Text);
                if (!seenQuestionTexts.Add(normalized))
                    errors.Add($"{label}: Duplicate question text within subject ('{Truncate(q.Text, 60)}').");
            }

            if (!Enum.TryParse<QuestionDifficulty>(q.Difficulty?.Trim(), ignoreCase: true, out var diff)
                || !Enum.IsDefined(typeof(QuestionDifficulty), diff))
            {
                errors.Add($"{label}: Invalid difficulty '{q.Difficulty}'. Expected Easy, Medium, or Hard.");
            }

            if (q.Marks <= 0)
            {
                errors.Add($"{label}: Marks must be > 0 (got {q.Marks}).");
            }

            if (q.Options is null || q.Options.Count != 4)
            {
                errors.Add($"{label}: Must have exactly 4 options (got {q.Options?.Count ?? 0}).");
                continue;
            }

            var correctCount = q.Options.Count(o => o.IsCorrect);
            if (correctCount != 1)
            {
                errors.Add($"{label}: Must have exactly 1 correct option (got {correctCount}).");
            }

            var seenOptions = new HashSet<string>(StringComparer.Ordinal);
            for (int oi = 0; oi < q.Options.Count; oi++)
            {
                var optText = q.Options[oi].Text?.Trim() ?? string.Empty;
                if (string.IsNullOrWhiteSpace(optText))
                {
                    errors.Add($"{label} [Option {oi + 1}]: Option text is empty.");
                    continue;
                }

                if (!seenOptions.Add(optText.ToLowerInvariant()))
                {
                    errors.Add($"{label} [Option {oi + 1}]: Duplicate option text ('{Truncate(optText, 40)}').");
                }
            }
        }

        return errors;
    }

    public static void ValidateOrThrow(IEnumerable<(string FileName, QuestionBankFile? Bank)> files)
    {
        var allErrors = new List<string>();
        var seenCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var (fileName, bank) in files)
        {
            if (bank is not null && !string.IsNullOrWhiteSpace(bank.SubjectCode))
            {
                if (!seenCodes.Add(bank.SubjectCode.Trim()))
                    allErrors.Add($"{fileName}: Duplicate subjectCode '{bank.SubjectCode}' across seed files.");
            }
            allErrors.AddRange(ValidateFile(fileName, bank));
        }

        if (allErrors.Count > 0)
        {
            throw new InvalidOperationException(
                "Question bank validation failed:" + Environment.NewLine + string.Join(Environment.NewLine, allErrors));
        }
    }

    public static string NormalizeText(string text)
    {
        var parts = text.Trim().Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries);
        return string.Join(' ', parts).ToLowerInvariant();
    }

    private static string Truncate(string value, int maxLength)
    {
        var trimmed = value.Trim().Replace('\n', ' ').Replace('\r', ' ');
        return trimmed.Length <= maxLength ? trimmed : trimmed[..maxLength] + "...";
    }
}
