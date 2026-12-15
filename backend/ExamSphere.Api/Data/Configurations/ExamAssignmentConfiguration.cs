using ExamSphere.Api.Models.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ExamSphere.Api.Data.Configurations;

public class ExamAssignmentConfiguration : IEntityTypeConfiguration<ExamAssignment>
{
    public void Configure(EntityTypeBuilder<ExamAssignment> builder)
    {
        builder.HasKey(ea => ea.Id);

        builder.Property(ea => ea.AssignedAtUtc).IsRequired();

        builder.HasIndex(ea => new { ea.ExamId, ea.StudentId }).IsUnique();

        builder.HasOne(ea => ea.Examination)
            .WithMany(e => e.ExamAssignments)
            .HasForeignKey(ea => ea.ExamId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(ea => ea.Student)
            .WithMany(u => u.ExamAssignments)
            .HasForeignKey(ea => ea.StudentId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
