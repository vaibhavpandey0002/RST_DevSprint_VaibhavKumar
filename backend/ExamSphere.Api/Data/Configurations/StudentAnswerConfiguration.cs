using ExamSphere.Api.Models.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ExamSphere.Api.Data.Configurations;

public class StudentAnswerConfiguration : IEntityTypeConfiguration<StudentAnswer>
{
    public void Configure(EntityTypeBuilder<StudentAnswer> builder)
    {
        builder.HasKey(sa => sa.Id);

        builder.Property(sa => sa.AnsweredAtUtc).IsRequired();
        builder.Property(sa => sa.UpdatedAtUtc).IsRequired();

        builder.HasIndex(sa => new { sa.AttemptId, sa.QuestionId }).IsUnique();

        builder.HasOne(sa => sa.Attempt)
            .WithMany(a => a.StudentAnswers)
            .HasForeignKey(sa => sa.AttemptId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(sa => sa.Question)
            .WithMany(q => q.StudentAnswers)
            .HasForeignKey(sa => sa.QuestionId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(sa => sa.SelectedOption)
            .WithMany(o => o.SelectedByAnswers)
            .HasForeignKey(sa => sa.SelectedOptionId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
