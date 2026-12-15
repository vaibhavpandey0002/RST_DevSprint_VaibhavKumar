using ExamSphere.Api.Models.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ExamSphere.Api.Data.Configurations;

public class QuestionOptionConfiguration : IEntityTypeConfiguration<QuestionOption>
{
    public void Configure(EntityTypeBuilder<QuestionOption> builder)
    {
        builder.HasKey(o => o.Id);

        builder.Property(o => o.Text).IsRequired().HasMaxLength(1000);
        builder.Property(o => o.IsCorrect).IsRequired();
        builder.Property(o => o.DisplayOrder).IsRequired();

        builder.ToTable(t =>
            t.HasCheckConstraint("ck_question_options_display_order", "display_order >= 1 AND display_order <= 4"));

        // Ensure at most one option per question is marked correct at the database level
        builder.HasIndex(o => o.QuestionId)
            .IsUnique()
            .HasFilter("is_correct = true");

        builder.HasIndex(o => new { o.QuestionId, o.DisplayOrder })
            .IsUnique();

        builder.HasOne(o => o.Question)
            .WithMany(q => q.Options)
            .HasForeignKey(o => o.QuestionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
