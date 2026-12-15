using ExamSphere.Api.Models.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ExamSphere.Api.Data.Configurations;

public class ExamResultConfiguration : IEntityTypeConfiguration<ExamResult>
{
    public void Configure(EntityTypeBuilder<ExamResult> builder)
    {
        builder.HasKey(r => r.Id);

        builder.Property(r => r.TotalMarks).IsRequired().HasPrecision(8, 2);
        builder.Property(r => r.MarksObtained).IsRequired().HasPrecision(8, 2);
        builder.Property(r => r.Percentage).IsRequired().HasPrecision(5, 2);
        builder.Property(r => r.IsPassed).IsRequired();
        builder.Property(r => r.CorrectCount).IsRequired();
        builder.Property(r => r.WrongCount).IsRequired();
        builder.Property(r => r.UnansweredCount).IsRequired();
        builder.Property(r => r.IsTerminated).IsRequired().HasDefaultValue(false);
        builder.Property(r => r.EvaluatedAtUtc).IsRequired();

        builder.HasIndex(r => r.AttemptId).IsUnique();

        builder.HasOne(r => r.Attempt)
            .WithOne(a => a.ExamResult)
            .HasForeignKey<ExamResult>(r => r.AttemptId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(r => r.Examination)
            .WithMany(e => e.ExamResults)
            .HasForeignKey(r => r.ExamId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(r => r.Student)
            .WithMany(u => u.ExamResults)
            .HasForeignKey(r => r.StudentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
