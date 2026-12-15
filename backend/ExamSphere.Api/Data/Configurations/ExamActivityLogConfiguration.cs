using ExamSphere.Api.Models.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ExamSphere.Api.Data.Configurations;

public class ExamActivityLogConfiguration : IEntityTypeConfiguration<ExamActivityLog>
{
    public void Configure(EntityTypeBuilder<ExamActivityLog> builder)
    {
        builder.HasKey(l => l.Id);

        builder.Property(l => l.Id).UseIdentityByDefaultColumn();
        builder.Property(l => l.EventType).IsRequired().HasConversion<string>().HasMaxLength(40);
        builder.Property(l => l.CountedAsViolation).IsRequired();
        builder.Property(l => l.TriggeredTermination).IsRequired();
        builder.Property(l => l.OccurredAtUtc).IsRequired();
        builder.Property(l => l.WarningMessage).IsRequired().HasMaxLength(500);
        builder.Property(l => l.WarningShown).IsRequired();
        builder.Property(l => l.Metadata).HasColumnType("jsonb");

        builder.HasIndex(l => l.ExamId);
        builder.HasIndex(l => l.AttemptId);
        builder.HasIndex(l => l.StudentId);

        builder.HasOne(l => l.Attempt)
            .WithMany(a => a.ActivityLogs)
            .HasForeignKey(l => l.AttemptId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(l => l.Examination)
            .WithMany(e => e.ActivityLogs)
            .HasForeignKey(l => l.ExamId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(l => l.Student)
            .WithMany(u => u.ActivityLogs)
            .HasForeignKey(l => l.StudentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
