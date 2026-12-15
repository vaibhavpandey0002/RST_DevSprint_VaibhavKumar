namespace ExamSphere.Api.Models.Entities;

public class StudentAnswer
{
    public Guid Id { get; set; }
    public Guid AttemptId { get; set; }
    public Guid QuestionId { get; set; }
    public Guid? SelectedOptionId { get; set; }
    public DateTime AnsweredAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }

    public ExamAttempt Attempt { get; set; } = null!;
    public Question Question { get; set; } = null!;
    public QuestionOption? SelectedOption { get; set; }
}
