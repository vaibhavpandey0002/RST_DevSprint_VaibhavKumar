namespace ExamSphere.Api.Data.Seed;

public sealed class QuestionBankFile
{
    public string SubjectCode { get; set; } = string.Empty;
    public string SubjectName { get; set; } = string.Empty;
    public List<QuestionBankItem> Questions { get; set; } = new();
}

public sealed class QuestionBankItem
{
    public string Text { get; set; } = string.Empty;
    public string Difficulty { get; set; } = string.Empty;
    public decimal Marks { get; set; }
    public string? Explanation { get; set; }
    public List<QuestionBankOption> Options { get; set; } = new();
}

public sealed class QuestionBankOption
{
    public string Text { get; set; } = string.Empty;
    public bool IsCorrect { get; set; }
}
