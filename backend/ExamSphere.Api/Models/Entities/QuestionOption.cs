namespace ExamSphere.Api.Models.Entities;

public class QuestionOption
{
    public Guid Id { get; set; }
    public Guid QuestionId { get; set; }
    public string Text { get; set; } = string.Empty;
    public bool IsCorrect { get; set; }
    public int DisplayOrder { get; set; }

    public Question Question { get; set; } = null!;
    public ICollection<StudentAnswer> SelectedByAnswers { get; set; } = new List<StudentAnswer>();
}
