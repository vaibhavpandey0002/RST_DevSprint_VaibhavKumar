namespace ExamSphere.Api.Models.Entities;

public class ExamQuestion
{
    public Guid ExamId { get; set; }
    public Guid QuestionId { get; set; }
    public int DisplayOrder { get; set; }
    public decimal? MarksOverride { get; set; }

    public Examination Examination { get; set; } = null!;
    public Question Question { get; set; } = null!;
}
