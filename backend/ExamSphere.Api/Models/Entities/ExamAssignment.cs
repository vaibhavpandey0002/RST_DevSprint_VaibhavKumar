namespace ExamSphere.Api.Models.Entities;

public class ExamAssignment
{
    public Guid Id { get; set; }
    public Guid ExamId { get; set; }
    public Guid StudentId { get; set; }
    public DateTime AssignedAtUtc { get; set; }

    public Examination Examination { get; set; } = null!;
    public User Student { get; set; } = null!;
}
