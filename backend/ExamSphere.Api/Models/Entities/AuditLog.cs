namespace ExamSphere.Api.Models.Entities;

public class AuditLog
{
    public long Id { get; set; }
    public Guid? ActorId { get; set; }
    public string? ActorName { get; set; }
    public string? ActorEmail { get; set; }
    public string Action { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public string? EntityId { get; set; }
    public string Summary { get; set; } = string.Empty;
    public DateTime OccurredAtUtc { get; set; }
}
