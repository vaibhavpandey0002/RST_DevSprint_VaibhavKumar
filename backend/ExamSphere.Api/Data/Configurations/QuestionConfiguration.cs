using ExamSphere.Api.Models.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ExamSphere.Api.Data.Configurations;

public class QuestionConfiguration : IEntityTypeConfiguration<Question>
{
    public void Configure(EntityTypeBuilder<Question> builder)
    {
        builder.HasKey(q => q.Id);

        builder.Property(q => q.Text).IsRequired().HasMaxLength(4000);
        builder.Property(q => q.Difficulty).IsRequired().HasConversion<string>().HasMaxLength(32);
        builder.Property(q => q.Marks).IsRequired().HasPrecision(6, 2);
        builder.Property(q => q.Explanation).HasMaxLength(2000);
        builder.Property(q => q.IsActive).IsRequired().HasDefaultValue(true);
        builder.Property(q => q.CreatedAtUtc).IsRequired();
        builder.Property(q => q.UpdatedAtUtc).IsRequired();

        builder.ToTable(t =>
            t.HasCheckConstraint("ck_questions_marks", "marks > 0"));

        builder.HasOne(q => q.Subject)
            .WithMany(s => s.Questions)
            .HasForeignKey(q => q.SubjectId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(q => q.CreatedBy)
            .WithMany(u => u.CreatedQuestions)
            .HasForeignKey(q => q.CreatedById)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
