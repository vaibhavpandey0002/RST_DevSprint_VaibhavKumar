using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ExamSphere.Api.Data.Configurations;

public class ExamAttemptConfiguration : IEntityTypeConfiguration<ExamAttempt>
{
    public void Configure(EntityTypeBuilder<ExamAttempt> builder)
    {
        builder.HasKey(a => a.Id);

        builder.Property(a => a.StartedAtUtc).IsRequired();
        builder.Property(a => a.DeadlineUtc).IsRequired();
        builder.Property(a => a.Status)
            .IsRequired()
            .HasConversion<string>()
            .HasMaxLength(32)
            .HasDefaultValue(AttemptStatus.InProgress);
        builder.Property(a => a.FinalizedReason).HasConversion<string>().HasMaxLength(32);
        builder.Property(a => a.ViolationCount).IsRequired().HasDefaultValue(0);
        builder.Property(a => a.TerminationReason).HasMaxLength(500);

        // One attempt per student per exam (enforces no-retake at the DB level)
        builder.HasIndex(a => new { a.ExamId, a.StudentId }).IsUnique();
        // Supports the background finalization sweeper query
        builder.HasIndex(a => new { a.Status, a.DeadlineUtc });

        builder.HasOne(a => a.Examination)
            .WithMany(e => e.ExamAttempts)
            .HasForeignKey(a => a.ExamId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(a => a.Student)
            .WithMany(u => u.ExamAttempts)
            .HasForeignKey(a => a.StudentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
