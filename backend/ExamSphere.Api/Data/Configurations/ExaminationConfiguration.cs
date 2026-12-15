using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ExamSphere.Api.Data.Configurations;

public class ExaminationConfiguration : IEntityTypeConfiguration<Examination>
{
    public void Configure(EntityTypeBuilder<Examination> builder)
    {
        builder.HasKey(e => e.Id);

        builder.Property(e => e.Title).IsRequired().HasMaxLength(200);
        builder.Property(e => e.Description).HasMaxLength(2000);
        builder.Property(e => e.Instructions).HasMaxLength(4000);
        builder.Property(e => e.TotalMarks).IsRequired().HasPrecision(8, 2);
        builder.Property(e => e.PassingMarks).IsRequired().HasPrecision(8, 2);
        builder.Property(e => e.StartTimeUtc).IsRequired();
        builder.Property(e => e.EndTimeUtc).IsRequired();
        builder.Property(e => e.TimingMode)
            .IsRequired()
            .HasConversion<string>()
            .HasMaxLength(32)
            .HasDefaultValue(TimingMode.FixedWindow);
        builder.Property(e => e.NegativeMarkPerWrong).IsRequired().HasPrecision(6, 2).HasDefaultValue(0m);
        builder.Property(e => e.UnansweredMarks).IsRequired().HasPrecision(6, 2).HasDefaultValue(0m);
        builder.Property(e => e.EnforceProctoring).IsRequired().HasDefaultValue(true);
        builder.Property(e => e.MaxViolations).IsRequired().HasDefaultValue(1);
        builder.Property(e => e.RequireFullscreen).IsRequired().HasDefaultValue(true);
        builder.Property(e => e.IsPublished).IsRequired().HasDefaultValue(false);
        builder.Property(e => e.IsResultPublished).IsRequired().HasDefaultValue(false);
        builder.Property(e => e.CreatedAtUtc).IsRequired();
        builder.Property(e => e.UpdatedAtUtc).IsRequired();

        builder.ToTable(t =>
        {
            t.HasCheckConstraint("ck_examinations_time_window", "end_time_utc > start_time_utc");
            t.HasCheckConstraint("ck_examinations_passing_marks", "passing_marks >= 0 AND passing_marks <= total_marks");
            t.HasCheckConstraint("ck_examinations_duration_positive", "duration_minutes IS NULL OR duration_minutes > 0");
            t.HasCheckConstraint(
                "ck_examinations_timing_mode_duration",
                "timing_mode <> 'PerStudentDuration' OR (duration_minutes IS NOT NULL AND duration_minutes > 0)");
            t.HasCheckConstraint("ck_examinations_max_violations", "max_violations >= 1 AND max_violations <= 10");
        });

        builder.HasOne(e => e.Subject)
            .WithMany(s => s.Examinations)
            .HasForeignKey(e => e.SubjectId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(e => e.CreatedBy)
            .WithMany(u => u.CreatedExaminations)
            .HasForeignKey(e => e.CreatedById)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
