using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Services;

public class ExamService : IExamService
{
    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public ExamService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public async Task<PagedResult<ExamSummaryDto>> GetExamsAsync(
        ExamQueryParams query,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 100);

        var q = _db.Examinations.AsNoTracking().AsQueryable();

        if (actorRole == UserRole.Examiner)
        {
            q = q.Where(e => e.CreatedById == actorId);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(e => e.Title.ToLower().Contains(term) || e.Subject.Name.ToLower().Contains(term));
        }

        if (!string.IsNullOrWhiteSpace(query.Status))
        {
            switch (query.Status.Trim().ToLowerInvariant())
            {
                case "upcoming":
                    q = q.Where(e => now < e.StartTimeUtc);
                    break;
                case "active":
                    q = q.Where(e => now >= e.StartTimeUtc && now < e.EndTimeUtc);
                    break;
                case "completed":
                    q = q.Where(e => now >= e.EndTimeUtc);
                    break;
            }
        }

        var totalCount = await q.CountAsync(ct);

        var items = await q
            .OrderByDescending(e => e.CreatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(e => new ExamSummaryDto
            {
                Id = e.Id,
                Title = e.Title,
                Description = e.Description,
                SubjectId = e.SubjectId,
                SubjectName = e.Subject.Name,
                SubjectCode = e.Subject.Code,
                CreatedById = e.CreatedById,
                CreatedByName = e.CreatedBy.FullName,
                TotalMarks = e.TotalMarks,
                PassingMarks = e.PassingMarks,
                StartTimeUtc = e.StartTimeUtc,
                EndTimeUtc = e.EndTimeUtc,
                TimingMode = e.TimingMode,
                DurationMinutes = e.DurationMinutes,
                EnforceProctoring = e.EnforceProctoring,
                MaxViolations = e.MaxViolations,
                RequireFullscreen = e.RequireFullscreen,
                IsPublished = e.IsPublished,
                IsResultPublished = e.IsResultPublished,
                Status = ComputeLifecycleStatus(e.StartTimeUtc, e.EndTimeUtc, now),
                QuestionCount = e.ExamQuestions.Count,
                AssignedCount = e.ExamAssignments.Count,
                AttemptCount = e.ExamAttempts.Count,
                HasAttempts = e.ExamAttempts.Any(),
                CreatedAtUtc = e.CreatedAtUtc
            })
            .ToListAsync(ct);

        return new PagedResult<ExamSummaryDto>
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount
        };
    }

    public async Task<ExamDetailDto> GetExamByIdAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var exam = await _db.Examinations
            .AsNoTracking()
            .Include(e => e.Subject)
            .Include(e => e.CreatedBy)
            .Include(e => e.ExamQuestions).ThenInclude(eq => eq.Question)
            .Include(e => e.ExamAssignments).ThenInclude(ea => ea.Student)
            .Include(e => e.ExamAttempts)
            .FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("Examination not found.");

        EnsureOwnership(exam, actorId, actorRole);

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        return MapDetail(exam, now);
    }

    public async Task<ExamDetailDto> CreateExamAsync(CreateExamRequest request, Guid actorId, CancellationToken ct = default)
    {
        if (!await _db.Subjects.AnyAsync(s => s.Id == request.SubjectId && s.IsActive, ct))
        {
            throw new NotFoundException("Subject not found or inactive.");
        }

        var startUtc = TimeHelper.EnsureUtc(request.StartTimeUtc);
        var endUtc = TimeHelper.EnsureUtc(request.EndTimeUtc);
        if (endUtc <= startUtc)
        {
            throw new UnprocessableEntityException("EndTimeUtc must be strictly after StartTimeUtc.");
        }

        var duration = request.TimingMode == TimingMode.FixedWindow ? null : request.DurationMinutes;
        if (request.TimingMode == TimingMode.PerStudentDuration && (duration is null || duration <= 0))
        {
            throw new UnprocessableEntityException("DurationMinutes must be > 0 for PerStudentDuration timing mode.");
        }

        if (request.PassingMarks > 0)
        {
            // Initial exam has TotalMarks = 0 until questions are attached;
            // to satisfy passing_marks <= total_marks DB constraint, require 0 on create and update passing marks after questions are selected.
            throw new UnprocessableEntityException("Set PassingMarks to 0 initially and update it after adding questions.");
        }

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var exam = new Examination
        {
            Id = Guid.NewGuid(),
            Title = request.Title.Trim(),
            Description = request.Description?.Trim(),
            Instructions = request.Instructions?.Trim(),
            SubjectId = request.SubjectId,
            CreatedById = actorId,
            TotalMarks = 0m,
            PassingMarks = request.PassingMarks,
            StartTimeUtc = startUtc,
            EndTimeUtc = endUtc,
            TimingMode = request.TimingMode,
            DurationMinutes = duration,
            NegativeMarkPerWrong = request.NegativeMarkPerWrong,
            UnansweredMarks = request.UnansweredMarks,
            EnforceProctoring = request.EnforceProctoring,
            MaxViolations = request.MaxViolations,
            RequireFullscreen = request.RequireFullscreen,
            IsPublished = false,
            IsResultPublished = request.IsResultPublished,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        _db.Examinations.Add(exam);
        await AddAuditAsync(actorId, "ExamCreated", "Examination", exam.Id.ToString(), $"Created examination '{exam.Title}'.", now, ct);
        await _db.SaveChangesAsync(ct);

        return await GetExamByIdAsync(exam.Id, actorId, UserRole.Administrator, ct);
    }

    public async Task<ExamDetailDto> DuplicateExamAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var source = await _db.Examinations
            .AsNoTracking()
            .Include(e => e.ExamQuestions)
            .Include(e => e.ExamAssignments)
            .FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("Examination not found.");

        EnsureOwnership(source, actorId, actorRole);

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var windowDuration = source.EndTimeUtc - source.StartTimeUtc;
        if (windowDuration <= TimeSpan.Zero) windowDuration = TimeSpan.FromDays(7);

        var startUtc = source.EndTimeUtc > now ? source.StartTimeUtc : now.AddMinutes(5);
        var endUtc = startUtc.Add(windowDuration);

        var copyTitle = source.Title.StartsWith("Copy of ", StringComparison.OrdinalIgnoreCase)
            ? source.Title
            : $"Copy of {source.Title}";
        if (copyTitle.Length > 200) copyTitle = copyTitle[..200];

        var copy = new Examination
        {
            Id = Guid.NewGuid(),
            Title = copyTitle,
            Description = source.Description,
            Instructions = source.Instructions,
            SubjectId = source.SubjectId,
            CreatedById = actorId,
            TotalMarks = source.TotalMarks,
            PassingMarks = source.PassingMarks,
            StartTimeUtc = startUtc,
            EndTimeUtc = endUtc,
            TimingMode = source.TimingMode,
            DurationMinutes = source.DurationMinutes,
            NegativeMarkPerWrong = source.NegativeMarkPerWrong,
            UnansweredMarks = source.UnansweredMarks,
            EnforceProctoring = source.EnforceProctoring,
            MaxViolations = source.MaxViolations,
            RequireFullscreen = source.RequireFullscreen,
            IsPublished = false,
            IsResultPublished = source.IsResultPublished,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        foreach (var eq in source.ExamQuestions.OrderBy(q => q.DisplayOrder))
        {
            copy.ExamQuestions.Add(new ExamQuestion
            {
                ExamId = copy.Id,
                QuestionId = eq.QuestionId,
                DisplayOrder = eq.DisplayOrder,
                MarksOverride = eq.MarksOverride
            });
        }

        foreach (var ea in source.ExamAssignments)
        {
            copy.ExamAssignments.Add(new ExamAssignment
            {
                Id = Guid.NewGuid(),
                ExamId = copy.Id,
                StudentId = ea.StudentId,
                AssignedAtUtc = now
            });
        }

        _db.Examinations.Add(copy);
        await AddAuditAsync(actorId, "ExamDuplicated", "Examination", copy.Id.ToString(), $"Duplicated '{source.Title}' into '{copy.Title}'.", now, ct);
        await _db.SaveChangesAsync(ct);

        return await GetExamByIdAsync(copy.Id, actorId, actorRole, ct);
    }

    public async Task<ExamDetailDto> GenerateExamAsync(
        GenerateExamRequest request,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        if (request.EasyCount < 0 || request.MediumCount < 0 || request.HardCount < 0)
            throw new UnprocessableEntityException("Question counts cannot be negative.");

        if (request.EasyCount + request.MediumCount + request.HardCount <= 0)
            throw new UnprocessableEntityException("At least one question must be requested.");

        if (request.PassingPercentage is < 0m or > 100m)
            throw new UnprocessableEntityException("PassingPercentage must be between 0 and 100.");

        if (!await _db.Subjects.AnyAsync(s => s.Id == request.SubjectId && s.IsActive, ct))
            throw new NotFoundException("Subject not found or inactive.");

        var startUtc = TimeHelper.EnsureUtc(request.StartTimeUtc);
        var endUtc = TimeHelper.EnsureUtc(request.EndTimeUtc);
        if (endUtc <= startUtc)
            throw new UnprocessableEntityException("EndTimeUtc must be strictly after StartTimeUtc.");

        var duration = request.TimingMode == TimingMode.FixedWindow ? null : request.DurationMinutes;
        if (request.TimingMode == TimingMode.PerStudentDuration && (duration is null || duration <= 0))
            throw new UnprocessableEntityException("DurationMinutes must be > 0 for PerStudentDuration timing mode.");

        var questionQuery = _db.Questions
            .AsNoTracking()
            .Where(q => q.SubjectId == request.SubjectId && q.IsActive);

        // Examiners can only generate exams using their own question bank items; Administrators see all.
        if (actorRole == UserRole.Examiner)
            questionQuery = questionQuery.Where(q => q.CreatedById == actorId);

        var candidates = await questionQuery
            .Select(q => new { q.Id, q.Difficulty, q.Marks })
            .ToListAsync(ct);

        var easyPool = candidates.Where(q => q.Difficulty == QuestionDifficulty.Easy).ToList();
        var mediumPool = candidates.Where(q => q.Difficulty == QuestionDifficulty.Medium).ToList();
        var hardPool = candidates.Where(q => q.Difficulty == QuestionDifficulty.Hard).ToList();

        var shortfalls = new List<string>();
        if (request.EasyCount > easyPool.Count)
            shortfalls.Add($"Easy: requested {request.EasyCount}, available {easyPool.Count}");
        if (request.MediumCount > mediumPool.Count)
            shortfalls.Add($"Medium: requested {request.MediumCount}, available {mediumPool.Count}");
        if (request.HardCount > hardPool.Count)
            shortfalls.Add($"Hard: requested {request.HardCount}, available {hardPool.Count}");

        if (shortfalls.Count > 0)
        {
            throw new UnprocessableEntityException(
                "Not enough questions in the subject bank for the requested difficulty distribution (" +
                string.Join("; ", shortfalls) + ").");
        }

        var selected = new List<(Guid Id, decimal Marks)>();
        selected.AddRange(easyPool.OrderBy(_ => Random.Shared.Next()).Take(request.EasyCount).Select(q => (q.Id, q.Marks)));
        selected.AddRange(mediumPool.OrderBy(_ => Random.Shared.Next()).Take(request.MediumCount).Select(q => (q.Id, q.Marks)));
        selected.AddRange(hardPool.OrderBy(_ => Random.Shared.Next()).Take(request.HardCount).Select(q => (q.Id, q.Marks)));

        var totalMarks = selected.Sum(q => q.Marks);
        var passingMarks = Math.Min(
            Math.Round(totalMarks * (request.PassingPercentage / 100m), 2, MidpointRounding.AwayFromZero),
            totalMarks);

        var now = _timeProvider.GetUtcNow().UtcDateTime;

        await using var transaction = await _db.Database.BeginTransactionAsync(ct);

        var exam = new Examination
        {
            Id = Guid.NewGuid(),
            Title = request.Title.Trim(),
            Description = request.Description?.Trim(),
            Instructions = string.IsNullOrWhiteSpace(request.Instructions)
                ? "Read each question carefully. Only one option is correct. Your answers are auto-saved as you progress."
                : request.Instructions.Trim(),
            SubjectId = request.SubjectId,
            CreatedById = actorId,
            TotalMarks = totalMarks,
            PassingMarks = passingMarks,
            StartTimeUtc = startUtc,
            EndTimeUtc = endUtc,
            TimingMode = request.TimingMode,
            DurationMinutes = duration,
            NegativeMarkPerWrong = request.NegativeMarkPerWrong,
            UnansweredMarks = request.UnansweredMarks,
            EnforceProctoring = request.EnforceProctoring,
            MaxViolations = request.MaxViolations,
            RequireFullscreen = request.RequireFullscreen,
            IsPublished = request.Publish,
            IsResultPublished = request.IsResultPublished,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        for (int i = 0; i < selected.Count; i++)
        {
            exam.ExamQuestions.Add(new ExamQuestion
            {
                ExamId = exam.Id,
                QuestionId = selected[i].Id,
                DisplayOrder = i + 1
            });
        }

        _db.Examinations.Add(exam);
        await _db.SaveChangesAsync(ct);

        List<Guid> targetStudentIds;
        if (request.AssignToAllStudents)
        {
            targetStudentIds = await _db.Users
                .Where(u => u.Role == UserRole.Student && u.IsActive)
                .Select(u => u.Id)
                .ToListAsync(ct);
        }
        else
        {
            var distinctIds = request.StudentIds.Distinct().ToList();
            targetStudentIds = await _db.Users
                .Where(u => distinctIds.Contains(u.Id) && u.Role == UserRole.Student && u.IsActive)
                .Select(u => u.Id)
                .ToListAsync(ct);

            if (targetStudentIds.Count != distinctIds.Count)
            {
                throw new NotFoundException("One or more specified student accounts were not found or are inactive.");
            }
        }

        foreach (var studentId in targetStudentIds)
        {
            _db.ExamAssignments.Add(new ExamAssignment
            {
                Id = Guid.NewGuid(),
                ExamId = exam.Id,
                StudentId = studentId,
                AssignedAtUtc = now
            });

            _db.Notifications.Add(new Notification
            {
                Id = Guid.NewGuid(),
                UserId = studentId,
                Type = exam.IsPublished ? NotificationType.ExamPublished : NotificationType.ExamAssigned,
                Title = exam.IsPublished ? $"New exam available: {exam.Title}" : $"Assigned to {exam.Title}",
                Message = exam.IsPublished
                    ? $"You have been assigned to '{exam.Title}'. Review instructions when ready."
                    : $"You have been assigned to '{exam.Title}'. It will appear once published.",
                ExamId = exam.Id,
                IsRead = false,
                CreatedAtUtc = now
            });
        }

        await AddAuditAsync(actorId, "ExamGenerated", "Examination", exam.Id.ToString(), $"Generated '{exam.Title}' ({selected.Count} questions).", now, ct);
        await _db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        return await GetExamByIdAsync(exam.Id, actorId, actorRole, ct);
    }

    public async Task<ExamDetailDto> UpdateExamAsync(Guid id, UpdateExamRequest request, Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var exam = await _db.Examinations.FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("Examination not found.");

        EnsureOwnership(exam, actorId, actorRole);

        if (await _db.ExamAttempts.AnyAsync(a => a.ExamId == id, ct))
        {
            throw new ConflictException("Examination schedule and settings cannot be modified once student attempts exist.");
        }

        if (!await _db.Subjects.AnyAsync(s => s.Id == request.SubjectId && s.IsActive, ct))
        {
            throw new NotFoundException("Subject not found or inactive.");
        }

        var startUtc = TimeHelper.EnsureUtc(request.StartTimeUtc);
        var endUtc = TimeHelper.EnsureUtc(request.EndTimeUtc);
        if (endUtc <= startUtc)
        {
            throw new UnprocessableEntityException("EndTimeUtc must be strictly after StartTimeUtc.");
        }

        if (request.PassingMarks > exam.TotalMarks)
        {
            throw new UnprocessableEntityException($"PassingMarks ({request.PassingMarks}) cannot exceed TotalMarks ({exam.TotalMarks}).");
        }

        var duration = request.TimingMode == TimingMode.FixedWindow ? null : request.DurationMinutes;
        if (request.TimingMode == TimingMode.PerStudentDuration && (duration is null || duration <= 0))
        {
            throw new UnprocessableEntityException("DurationMinutes must be > 0 for PerStudentDuration timing mode.");
        }

        exam.Title = request.Title.Trim();
        exam.Description = request.Description?.Trim();
        exam.Instructions = request.Instructions?.Trim();
        exam.SubjectId = request.SubjectId;
        exam.PassingMarks = request.PassingMarks;
        exam.StartTimeUtc = startUtc;
        exam.EndTimeUtc = endUtc;
        exam.TimingMode = request.TimingMode;
        exam.DurationMinutes = duration;
        exam.NegativeMarkPerWrong = request.NegativeMarkPerWrong;
        exam.UnansweredMarks = request.UnansweredMarks;
        exam.EnforceProctoring = request.EnforceProctoring;
        exam.MaxViolations = request.MaxViolations;
        exam.RequireFullscreen = request.RequireFullscreen;
        exam.IsResultPublished = request.IsResultPublished;
        exam.UpdatedAtUtc = _timeProvider.GetUtcNow().UtcDateTime;

        await _db.SaveChangesAsync(ct);

        return await GetExamByIdAsync(id, actorId, actorRole, ct);
    }

    public async Task DeleteExamAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var exam = await _db.Examinations.FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("Examination not found.");

        EnsureOwnership(exam, actorId, actorRole);

        if (await _db.ExamAttempts.AnyAsync(a => a.ExamId == id, ct))
        {
            throw new ConflictException("An examination with existing attempts cannot be deleted. Unpublish it instead.");
        }

        _db.Examinations.Remove(exam);
        await AddAuditAsync(actorId, "ExamDeleted", "Examination", exam.Id.ToString(), $"Deleted examination '{exam.Title}'.", _timeProvider.GetUtcNow().UtcDateTime, ct);
        await _db.SaveChangesAsync(ct);
    }

    public async Task<ExamDetailDto> SetExamQuestionsAsync(
        Guid id,
        SetExamQuestionsRequest request,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var exam = await _db.Examinations
            .Include(e => e.ExamQuestions)
            .FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("Examination not found.");

        EnsureOwnership(exam, actorId, actorRole);

        if (await _db.ExamAttempts.AnyAsync(a => a.ExamId == id, ct))
        {
            throw new ConflictException("Questions cannot be changed once student attempts exist.");
        }

        var distinctIds = request.QuestionIds.Distinct().ToList();
        var questions = await _db.Questions
            .Where(q => distinctIds.Contains(q.Id) && q.IsActive)
            .ToListAsync(ct);

        if (questions.Count != distinctIds.Count)
        {
            throw new NotFoundException("One or more selected questions were not found or are inactive.");
        }

        if (actorRole == UserRole.Examiner && questions.Any(q => q.CreatedById != actorId))
        {
            throw new ForbiddenException("Examiners can only add their own questions to an examination.");
        }

        var questionLookup = questions.ToDictionary(q => q.Id);
        decimal totalMarks = 0m;

        _db.ExamQuestions.RemoveRange(exam.ExamQuestions);
        var newExamQuestions = new List<ExamQuestion>();

        for (var i = 0; i < request.QuestionIds.Count; i++)
        {
            var qId = request.QuestionIds[i];
            var q = questionLookup[qId];
            decimal? overrideMarks = null;

            if (request.MarksOverrides is not null && request.MarksOverrides.TryGetValue(qId, out var mo) && mo.HasValue)
            {
                if (mo.Value <= 0)
                {
                    throw new UnprocessableEntityException("MarksOverride must be greater than 0.");
                }
                overrideMarks = mo.Value;
            }

            totalMarks += overrideMarks ?? q.Marks;

            newExamQuestions.Add(new ExamQuestion
            {
                ExamId = exam.Id,
                QuestionId = qId,
                DisplayOrder = i + 1,
                MarksOverride = overrideMarks
            });
        }

        if (exam.PassingMarks > totalMarks)
        {
            // Keep DB check constraint valid; examiner can refine PassingMarks via UpdateExam
            exam.PassingMarks = totalMarks;
        }

        exam.TotalMarks = totalMarks;
        exam.UpdatedAtUtc = _timeProvider.GetUtcNow().UtcDateTime;
        _db.ExamQuestions.AddRange(newExamQuestions);

        await _db.SaveChangesAsync(ct);
        return await GetExamByIdAsync(id, actorId, actorRole, ct);
    }

    public async Task<ExamDetailDto> SetExamAssignmentsAsync(
        Guid id,
        SetExamAssignmentsRequest request,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var exam = await _db.Examinations
            .Include(e => e.ExamAssignments)
            .FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("Examination not found.");

        EnsureOwnership(exam, actorId, actorRole);

        if (await _db.ExamAttempts.AnyAsync(a => a.ExamId == id, ct))
        {
            throw new ConflictException("Student assignments cannot be changed once student attempts exist.");
        }

        var distinctIds = request.StudentIds.Distinct().ToList();
        if (distinctIds.Count > 0)
        {
            var validStudentCount = await _db.Users
                .CountAsync(u => distinctIds.Contains(u.Id) && u.Role == UserRole.Student && u.IsActive, ct);

            if (validStudentCount != distinctIds.Count)
            {
                throw new UnprocessableEntityException("All assigned users must be active Student accounts.");
            }
        }

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var existingAssignedIds = exam.ExamAssignments.Select(ea => ea.StudentId).ToHashSet();
        _db.ExamAssignments.RemoveRange(exam.ExamAssignments);
        var assignments = distinctIds.Select(studentId => new ExamAssignment
        {
            Id = Guid.NewGuid(),
            ExamId = exam.Id,
            StudentId = studentId,
            AssignedAtUtc = now
        });
        _db.ExamAssignments.AddRange(assignments);

        foreach (var newlyAssignedId in distinctIds.Where(sid => !existingAssignedIds.Contains(sid)))
        {
            _db.Notifications.Add(new Notification
            {
                Id = Guid.NewGuid(),
                UserId = newlyAssignedId,
                Type = exam.IsPublished ? NotificationType.ExamPublished : NotificationType.ExamAssigned,
                Title = exam.IsPublished ? $"Exam assigned & live: {exam.Title}" : $"Assigned to {exam.Title}",
                Message = $"You were assigned to '{exam.Title}'.",
                ExamId = exam.Id,
                IsRead = false,
                CreatedAtUtc = now
            });
        }

        exam.UpdatedAtUtc = now;

        await _db.SaveChangesAsync(ct);
        return await GetExamByIdAsync(id, actorId, actorRole, ct);
    }

    public async Task<ExamDetailDto> PublishExamAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var exam = await _db.Examinations
            .Include(e => e.ExamQuestions)
            .FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("Examination not found.");

        EnsureOwnership(exam, actorId, actorRole);

        if (exam.ExamQuestions.Count == 0 || exam.TotalMarks <= 0)
        {
            throw new UnprocessableEntityException("Cannot publish an examination without at least one question.");
        }

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var wasPublished = exam.IsPublished;
        exam.IsPublished = true;
        exam.UpdatedAtUtc = now;

        if (!wasPublished)
        {
            var assignedIds = await _db.ExamAssignments
                .Where(ea => ea.ExamId == id)
                .Select(ea => ea.StudentId)
                .ToListAsync(ct);

            foreach (var studentId in assignedIds)
            {
                _db.Notifications.Add(new Notification
                {
                    Id = Guid.NewGuid(),
                    UserId = studentId,
                    Type = NotificationType.ExamPublished,
                    Title = $"Exam published: {exam.Title}",
                    Message = $"'{exam.Title}' is now published. Check the schedule window to start.",
                    ExamId = exam.Id,
                    IsRead = false,
                    CreatedAtUtc = now
                });
            }
        }

        await AddAuditAsync(actorId, "ExamPublished", "Examination", exam.Id.ToString(), $"Published examination '{exam.Title}'.", now, ct);
        await _db.SaveChangesAsync(ct);

        return await GetExamByIdAsync(id, actorId, actorRole, ct);
    }

    public async Task<ExamDetailDto> UnpublishExamAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var exam = await _db.Examinations.FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("Examination not found.");

        EnsureOwnership(exam, actorId, actorRole);

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        exam.IsPublished = false;
        exam.UpdatedAtUtc = now;
        await AddAuditAsync(actorId, "ExamUnpublished", "Examination", exam.Id.ToString(), $"Unpublished examination '{exam.Title}'.", now, ct);
        await _db.SaveChangesAsync(ct);

        return await GetExamByIdAsync(id, actorId, actorRole, ct);
    }

    public async Task<ExamDetailDto> PublishResultsAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var exam = await _db.Examinations.FirstOrDefaultAsync(e => e.Id == id, ct)
            ?? throw new NotFoundException("Examination not found.");

        EnsureOwnership(exam, actorId, actorRole);

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var wasPublished = exam.IsResultPublished;
        exam.IsResultPublished = true;
        exam.UpdatedAtUtc = now;

        if (!wasPublished)
        {
            var participantIds = await _db.ExamAttempts
                .Where(a => a.ExamId == id && a.Status != AttemptStatus.InProgress)
                .Select(a => a.StudentId)
                .Distinct()
                .ToListAsync(ct);

            foreach (var studentId in participantIds)
            {
                _db.Notifications.Add(new Notification
                {
                    Id = Guid.NewGuid(),
                    UserId = studentId,
                    Type = NotificationType.ResultPublished,
                    Title = $"Results published: {exam.Title}",
                    Message = $"Your evaluated result for '{exam.Title}' is now available to view.",
                    ExamId = exam.Id,
                    IsRead = false,
                    CreatedAtUtc = now
                });
            }
        }

        await AddAuditAsync(actorId, "ResultsPublished", "Examination", exam.Id.ToString(), $"Published results for '{exam.Title}'.", now, ct);
        await _db.SaveChangesAsync(ct);

        return await GetExamByIdAsync(id, actorId, actorRole, ct);
    }

    public async Task<IReadOnlyList<StudentExamListItemDto>> GetStudentExamsAsync(Guid studentId, CancellationToken ct = default)
    {
        var now = _timeProvider.GetUtcNow().UtcDateTime;

        var assignedExams = await _db.ExamAssignments
            .AsNoTracking()
            .Where(ea => ea.StudentId == studentId && ea.Examination.IsPublished)
            .Select(ea => new
            {
                Exam = ea.Examination,
                SubjectName = ea.Examination.Subject.Name,
                SubjectCode = ea.Examination.Subject.Code,
                QuestionCount = ea.Examination.ExamQuestions.Count,
                Attempt = ea.Examination.ExamAttempts
                    .Where(a => a.StudentId == studentId)
                    .Select(a => new
                    {
                        a.Id,
                        a.Status,
                        a.DeadlineUtc,
                        a.TerminationReason,
                        Result = a.ExamResult
                    })
                    .FirstOrDefault()
            })
            .OrderByDescending(x => x.Exam.StartTimeUtc)
            .ToListAsync(ct);

        var examIds = assignedExams.Select(x => x.Exam.Id).ToList();
        var difficultyCounts = await _db.ExamQuestions
            .AsNoTracking()
            .Where(eq => examIds.Contains(eq.ExamId))
            .GroupBy(eq => eq.ExamId)
            .Select(g => new
            {
                ExamId = g.Key,
                Easy = g.Count(x => x.Question.Difficulty == QuestionDifficulty.Easy),
                Medium = g.Count(x => x.Question.Difficulty == QuestionDifficulty.Medium),
                Hard = g.Count(x => x.Question.Difficulty == QuestionDifficulty.Hard)
            })
            .ToDictionaryAsync(x => x.ExamId, ct);

        return assignedExams.Select(x =>
        {
            difficultyCounts.TryGetValue(x.Exam.Id, out var mix);
            var status = ComputeStudentStatus(x.Exam.StartTimeUtc, x.Exam.EndTimeUtc, x.Attempt?.Status, x.Attempt?.DeadlineUtc, now);
            StudentPublishedResultSummaryDto? publishedResult = null;
            if (x.Exam.IsResultPublished && x.Attempt?.Result is not null)
            {
                var r = x.Attempt.Result;
                publishedResult = new StudentPublishedResultSummaryDto
                {
                    ResultId = r.Id,
                    AttemptId = r.AttemptId,
                    TotalMarks = r.TotalMarks,
                    MarksObtained = r.MarksObtained,
                    Percentage = r.Percentage,
                    IsPassed = r.IsPassed,
                    IsTerminated = r.IsTerminated,
                    EvaluatedAtUtc = r.EvaluatedAtUtc
                };
            }

            return new StudentExamListItemDto
            {
                Id = x.Exam.Id,
                Title = x.Exam.Title,
                Description = x.Exam.Description,
                SubjectName = x.SubjectName,
                SubjectCode = x.SubjectCode,
                TotalMarks = x.Exam.TotalMarks,
                PassingMarks = x.Exam.PassingMarks,
                QuestionCount = x.QuestionCount,
                StartTimeUtc = x.Exam.StartTimeUtc,
                EndTimeUtc = x.Exam.EndTimeUtc,
                TimingMode = x.Exam.TimingMode,
                DurationMinutes = x.Exam.DurationMinutes,
                EnforceProctoring = x.Exam.EnforceProctoring,
                MaxViolations = x.Exam.MaxViolations,
                RequireFullscreen = x.Exam.RequireFullscreen,
                IsResultPublished = x.Exam.IsResultPublished,
                Status = status,
                AttemptId = x.Attempt?.Id,
                AttemptStatus = x.Attempt?.Status,
                DeadlineUtc = x.Attempt?.DeadlineUtc,
                TerminationReason = x.Attempt?.TerminationReason,
                ServerNowUtc = now,
                Result = publishedResult,
                EasyCount = mix?.Easy ?? 0,
                MediumCount = mix?.Medium ?? 0,
                HardCount = mix?.Hard ?? 0
            };
        }).ToList();
    }

    public async Task<StudentExamInstructionDto> GetStudentExamInstructionsAsync(Guid examId, Guid studentId, CancellationToken ct = default)
    {
        var now = _timeProvider.GetUtcNow().UtcDateTime;

        var exam = await _db.Examinations
            .AsNoTracking()
            .Include(e => e.Subject)
            .Include(e => e.ExamQuestions)
            .FirstOrDefaultAsync(e => e.Id == examId && e.IsPublished, ct)
            ?? throw new NotFoundException("Examination not found or not published.");

        var isAssigned = await _db.ExamAssignments.AnyAsync(ea => ea.ExamId == examId && ea.StudentId == studentId, ct);
        if (!isAssigned)
        {
            throw new ForbiddenException("You are not assigned to this examination.");
        }

        var attempt = await _db.ExamAttempts
            .AsNoTracking()
            .Include(a => a.ExamResult)
            .FirstOrDefaultAsync(a => a.ExamId == examId && a.StudentId == studentId, ct);

        var status = ComputeStudentStatus(exam.StartTimeUtc, exam.EndTimeUtc, attempt?.Status, attempt?.DeadlineUtc, now);

        var computedDeadline = exam.TimingMode == TimingMode.FixedWindow
            ? exam.EndTimeUtc
            : (now.AddMinutes(exam.DurationMinutes ?? 0) < exam.EndTimeUtc
                ? now.AddMinutes(exam.DurationMinutes ?? 0)
                : exam.EndTimeUtc);

        StudentPublishedResultSummaryDto? publishedResult = null;
        if (exam.IsResultPublished && attempt?.ExamResult is not null)
        {
            var r = attempt.ExamResult;
            publishedResult = new StudentPublishedResultSummaryDto
            {
                ResultId = r.Id,
                AttemptId = r.AttemptId,
                TotalMarks = r.TotalMarks,
                MarksObtained = r.MarksObtained,
                Percentage = r.Percentage,
                IsPassed = r.IsPassed,
                IsTerminated = r.IsTerminated,
                EvaluatedAtUtc = r.EvaluatedAtUtc
            };
        }

        return new StudentExamInstructionDto
        {
            Id = exam.Id,
            Title = exam.Title,
            Description = exam.Description,
            Instructions = exam.Instructions,
            SubjectName = exam.Subject.Name,
            SubjectCode = exam.Subject.Code,
            TotalMarks = exam.TotalMarks,
            PassingMarks = exam.PassingMarks,
            NegativeMarkPerWrong = exam.NegativeMarkPerWrong,
            UnansweredMarks = exam.UnansweredMarks,
            QuestionCount = exam.ExamQuestions.Count,
            StartTimeUtc = exam.StartTimeUtc,
            EndTimeUtc = exam.EndTimeUtc,
            TimingMode = exam.TimingMode,
            DurationMinutes = exam.DurationMinutes,
            EnforceProctoring = exam.EnforceProctoring,
            MaxViolations = exam.MaxViolations,
            RequireFullscreen = exam.RequireFullscreen,
            IsResultPublished = exam.IsResultPublished,
            Status = status,
            AttemptId = attempt?.Id,
            AttemptStatus = attempt?.Status,
            DeadlineUtc = attempt?.DeadlineUtc,
            TerminationReason = attempt?.TerminationReason,
            ServerNowUtc = now,
            ComputedEffectiveDeadlineIfStartedNowUtc = computedDeadline,
            Result = publishedResult
        };
    }

    public static ExamLifecycleStatus ComputeLifecycleStatus(DateTime startUtc, DateTime endUtc, DateTime nowUtc)
    {
        if (nowUtc < startUtc) return ExamLifecycleStatus.Upcoming;
        if (nowUtc < endUtc) return ExamLifecycleStatus.Active;
        return ExamLifecycleStatus.Completed;
    }

    public static StudentExamStatus ComputeStudentStatus(
        DateTime startUtc,
        DateTime endUtc,
        AttemptStatus? attemptStatus,
        DateTime? deadlineUtc,
        DateTime nowUtc)
    {
        if (attemptStatus == AttemptStatus.Terminated)
            return StudentExamStatus.Terminated;

        if (attemptStatus is AttemptStatus.Submitted or AttemptStatus.AutoSubmitted)
            return StudentExamStatus.Completed;

        if (attemptStatus == AttemptStatus.InProgress)
        {
            return deadlineUtc.HasValue && nowUtc >= deadlineUtc.Value
                ? StudentExamStatus.Completed
                : StudentExamStatus.InProgress;
        }

        if (nowUtc < startUtc) return StudentExamStatus.Upcoming;
        if (nowUtc < endUtc) return StudentExamStatus.Available;
        return StudentExamStatus.Missed;
    }

    private static void EnsureOwnership(Examination exam, Guid actorId, UserRole actorRole)
    {
        if (actorRole != UserRole.Administrator && exam.CreatedById != actorId)
        {
            throw new ForbiddenException("You can only access or modify examinations that you created.");
        }
    }

    private static ExamDetailDto MapDetail(Examination exam, DateTime now)
    {
        var attemptsByStudent = exam.ExamAttempts.ToDictionary(a => a.StudentId);

        return new ExamDetailDto
        {
            Id = exam.Id,
            Title = exam.Title,
            Description = exam.Description,
            Instructions = exam.Instructions,
            SubjectId = exam.SubjectId,
            SubjectName = exam.Subject.Name,
            SubjectCode = exam.Subject.Code,
            CreatedById = exam.CreatedById,
            CreatedByName = exam.CreatedBy.FullName,
            TotalMarks = exam.TotalMarks,
            PassingMarks = exam.PassingMarks,
            StartTimeUtc = exam.StartTimeUtc,
            EndTimeUtc = exam.EndTimeUtc,
            TimingMode = exam.TimingMode,
            DurationMinutes = exam.DurationMinutes,
            NegativeMarkPerWrong = exam.NegativeMarkPerWrong,
            UnansweredMarks = exam.UnansweredMarks,
            EnforceProctoring = exam.EnforceProctoring,
            MaxViolations = exam.MaxViolations,
            RequireFullscreen = exam.RequireFullscreen,
            IsPublished = exam.IsPublished,
            IsResultPublished = exam.IsResultPublished,
            Status = ComputeLifecycleStatus(exam.StartTimeUtc, exam.EndTimeUtc, now),
            QuestionCount = exam.ExamQuestions.Count,
            AssignedCount = exam.ExamAssignments.Count,
            AttemptCount = exam.ExamAttempts.Count,
            HasAttempts = exam.ExamAttempts.Count > 0,
            CreatedAtUtc = exam.CreatedAtUtc,
            Questions = exam.ExamQuestions
                .OrderBy(eq => eq.DisplayOrder)
                .Select(eq => new ExamQuestionItemDto
                {
                    QuestionId = eq.QuestionId,
                    DisplayOrder = eq.DisplayOrder,
                    Text = eq.Question.Text,
                    Difficulty = eq.Question.Difficulty,
                    DefaultMarks = eq.Question.Marks,
                    MarksOverride = eq.MarksOverride
                })
                .ToList(),
            Participants = exam.ExamAssignments
                .OrderBy(ea => ea.Student.FullName)
                .Select(ea =>
                {
                    attemptsByStudent.TryGetValue(ea.StudentId, out var attempt);
                    return new ExamParticipantDto
                    {
                        StudentId = ea.StudentId,
                        FullName = ea.Student.FullName,
                        Email = ea.Student.Email,
                        AssignedAtUtc = ea.AssignedAtUtc,
                        AttemptId = attempt?.Id,
                        AttemptStatus = attempt?.Status,
                        StartedAtUtc = attempt?.StartedAtUtc,
                        SubmittedAtUtc = attempt?.SubmittedAtUtc,
                        ViolationCount = attempt?.ViolationCount ?? 0,
                        TerminationReason = attempt?.TerminationReason
                    };
                })
                .ToList()
        };
    }

    private async Task AddAuditAsync(Guid actorId, string action, string entityType, string entityId, string summary, DateTime nowUtc, CancellationToken ct)
    {
        var actor = await _db.Users
            .AsNoTracking()
            .Where(u => u.Id == actorId)
            .Select(u => new { u.FullName, u.Email })
            .FirstOrDefaultAsync(ct);

        _db.AuditLogs.Add(new AuditLog
        {
            ActorId = actorId,
            ActorName = actor?.FullName,
            ActorEmail = actor?.Email,
            Action = action,
            EntityType = entityType,
            EntityId = entityId,
            Summary = summary.Length > 500 ? summary[..500] : summary,
            OccurredAtUtc = nowUtc
        });
    }
}
