using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Models.Entities;

public class User
{
    public Guid Id { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAtUtc { get; set; }
    public DateTime UpdatedAtUtc { get; set; }
    public DateTime? LastLoginAtUtc { get; set; }

    public ICollection<Subject> CreatedSubjects { get; set; } = new List<Subject>();
    public ICollection<Question> CreatedQuestions { get; set; } = new List<Question>();
    public ICollection<Examination> CreatedExaminations { get; set; } = new List<Examination>();
    public ICollection<ExamAssignment> ExamAssignments { get; set; } = new List<ExamAssignment>();
    public ICollection<ExamAttempt> ExamAttempts { get; set; } = new List<ExamAttempt>();
    public ICollection<ExamResult> ExamResults { get; set; } = new List<ExamResult>();
    public ICollection<ExamActivityLog> ActivityLogs { get; set; } = new List<ExamActivityLog>();
}
