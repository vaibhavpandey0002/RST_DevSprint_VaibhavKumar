using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Subjects;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Services;

public class SubjectService : ISubjectService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public SubjectService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public async Task<IReadOnlyList<SubjectDto>> GetSubjectsAsync(string? search, bool includeInactive, CancellationToken ct = default)
    {
        var q = _db.Subjects.AsNoTracking().AsQueryable();

        if (!includeInactive)
        {
            q = q.Where(s => s.IsActive);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            q = q.Where(s => s.Name.ToLower().Contains(term) || s.Code.ToLower().Contains(term));
        }

        return await q
            .OrderBy(s => s.Name)
            .Select(s => new SubjectDto
            {
                Id = s.Id,
                Name = s.Name,
                Code = s.Code,
                Description = s.Description,
                IsActive = s.IsActive,
                CreatedById = s.CreatedById,
                CreatedByName = s.CreatedBy.FullName,
                CreatedAtUtc = s.CreatedAtUtc,
                QuestionCount = s.Questions.Count(qn => qn.IsActive)
            })
            .ToListAsync(ct);
    }

    public async Task<SubjectDto> GetSubjectByIdAsync(Guid id, CancellationToken ct = default)
    {
        return await _db.Subjects
            .AsNoTracking()
            .Where(s => s.Id == id)
            .Select(s => new SubjectDto
            {
                Id = s.Id,
                Name = s.Name,
                Code = s.Code,
                Description = s.Description,
                IsActive = s.IsActive,
                CreatedById = s.CreatedById,
                CreatedByName = s.CreatedBy.FullName,
                CreatedAtUtc = s.CreatedAtUtc,
                QuestionCount = s.Questions.Count(qn => qn.IsActive)
            })
            .FirstOrDefaultAsync(ct)
            ?? throw new NotFoundException("Subject not found.");
    }

    public async Task<SubjectDto> CreateSubjectAsync(CreateSubjectRequest request, Guid actorId, CancellationToken ct = default)
    {
        var name = request.Name.Trim();
        var code = request.Code.Trim().ToUpperInvariant();

        if (await _db.Subjects.AnyAsync(s => s.Name.ToLower() == name.ToLower(), ct))
        {
            throw new ConflictException($"A subject named '{name}' already exists.");
        }

        if (await _db.Subjects.AnyAsync(s => s.Code.ToLower() == code.ToLower(), ct))
        {
            throw new ConflictException($"A subject with code '{code}' already exists.");
        }

        var subject = new Subject
        {
            Id = Guid.NewGuid(),
            Name = name,
            Code = code,
            Description = request.Description?.Trim(),
            IsActive = true,
            CreatedById = actorId,
            CreatedAtUtc = _timeProvider.GetUtcNow().UtcDateTime
        };

        _db.Subjects.Add(subject);
        await _db.SaveChangesAsync(ct);

        return await GetSubjectByIdAsync(subject.Id, ct);
    }

    public async Task<SubjectDto> UpdateSubjectAsync(Guid id, UpdateSubjectRequest request, CancellationToken ct = default)
    {
        var subject = await _db.Subjects.FirstOrDefaultAsync(s => s.Id == id, ct)
            ?? throw new NotFoundException("Subject not found.");

        var name = request.Name.Trim();
        var code = request.Code.Trim().ToUpperInvariant();

        if (await _db.Subjects.AnyAsync(s => s.Id != id && s.Name.ToLower() == name.ToLower(), ct))
        {
            throw new ConflictException($"A subject named '{name}' already exists.");
        }

        if (await _db.Subjects.AnyAsync(s => s.Id != id && s.Code.ToLower() == code.ToLower(), ct))
        {
            throw new ConflictException($"A subject with code '{code}' already exists.");
        }

        subject.Name = name;
        subject.Code = code;
        subject.Description = request.Description?.Trim();
        subject.IsActive = request.IsActive;

        await _db.SaveChangesAsync(ct);
        return await GetSubjectByIdAsync(id, ct);
    }

    public async Task DeleteSubjectAsync(Guid id, CancellationToken ct = default)
    {
        var subject = await _db.Subjects.FirstOrDefaultAsync(s => s.Id == id, ct)
            ?? throw new NotFoundException("Subject not found.");

        var isReferenced = await _db.Questions.AnyAsync(q => q.SubjectId == id, ct)
                           || await _db.Examinations.AnyAsync(e => e.SubjectId == id, ct);

        if (isReferenced)
        {
            subject.IsActive = false;
        }
        else
        {
            _db.Subjects.Remove(subject);
        }

        await _db.SaveChangesAsync(ct);
    }
}
