using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Data.Seed;

public static class DatabaseSeeder
{
    private const int BcryptWorkFactor = 11;

    public static async Task SeedAsync(AppDbContext db, TimeProvider timeProvider, CancellationToken ct = default)
    {
        if (await db.Users.AnyAsync(ct))
        {
            return;
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;

        var admin = new User
        {
            Id = Guid.Parse("11111111-1111-1111-1111-111111111101"),
            FullName = "System Administrator",
            Email = "admin@examsphere.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin@123", workFactor: BcryptWorkFactor),
            Role = UserRole.Administrator,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var examiner1 = new User
        {
            Id = Guid.Parse("22222222-2222-2222-2222-222222222201"),
            FullName = "Dr. Aarav Sharma",
            Email = "examiner@examsphere.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("Examiner@123", workFactor: BcryptWorkFactor),
            Role = UserRole.Examiner,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var examiner2 = new User
        {
            Id = Guid.Parse("22222222-2222-2222-2222-222222222202"),
            FullName = "Prof. Meera Nair",
            Email = "examiner2@examsphere.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("Examiner@123", workFactor: BcryptWorkFactor),
            Role = UserRole.Examiner,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        var studentPasswordHash = BCrypt.Net.BCrypt.HashPassword("Student@123", workFactor: BcryptWorkFactor);
        var studentNames = new[]
        {
            "Riya Verma", "Kabir Patel", "Ananya Iyer", "Rohan Gupta",
            "Sneha Joshi", "Arjun Mehta", "Priya Nair", "Vikram Singh"
        };

        var students = studentNames.Select((name, idx) => new User
        {
            Id = Guid.Parse($"33333333-3333-3333-3333-33333333330{idx + 1}"),
            FullName = name,
            Email = $"student{idx + 1}@examsphere.com",
            PasswordHash = studentPasswordHash,
            Role = UserRole.Student,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        }).ToList();

        db.Users.AddRange(admin, examiner1, examiner2);
        db.Users.AddRange(students);

        await db.SaveChangesAsync(ct);
    }
}
