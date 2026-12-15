using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Results;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Services;

public class ResultService : IResultService
{
    private readonly AppDbContext _db;

    public ResultService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<IReadOnlyList<StudentResultViewDto>> GetMyResultsAsync(Guid studentId, CancellationToken ct = default)
    {
        var attempts = await _db.ExamAttempts
            .AsNoTracking()
            .Include(a => a.Examination).ThenInclude(e => e.Subject)
            .Include(a => a.Student)
            .Include(a => a.ExamResult)
            .Where(a => a.StudentId == studentId && a.Status != AttemptStatus.InProgress)
            .OrderByDescending(a => a.SubmittedAtUtc ?? a.StartedAtUtc)
            .ToListAsync(ct);

        return attempts.Select(a => MapStudentView(a)).ToList();
    }

    public async Task<StudentResultViewDto> GetMyResultByAttemptAsync(Guid attemptId, Guid studentId, CancellationToken ct = default)
    {
        var attempt = await _db.ExamAttempts
            .AsNoTracking()
            .Include(a => a.Examination).ThenInclude(e => e.Subject)
            .Include(a => a.Student)
            .Include(a => a.ExamResult)
            .FirstOrDefaultAsync(a => a.Id == attemptId, ct)
            ?? throw new NotFoundException("Attempt not found.");

        if (attempt.StudentId != studentId)
        {
            throw new ForbiddenException("You cannot view another student's result.");
        }

        if (attempt.Status == AttemptStatus.InProgress)
        {
            throw new ConflictException("This attempt is still in progress.");
        }

        return MapStudentView(attempt);
    }

    public async Task<IReadOnlyList<ExamResultDto>> GetExamResultsAsync(
        Guid examId,
        Guid actorId,
        UserRole actorRole,
        CancellationToken ct = default)
    {
        var exam = await _db.Examinations
            .AsNoTracking()
            .FirstOrDefaultAsync(e => e.Id == examId, ct)
            ?? throw new NotFoundException("Examination not found.");

        if (actorRole != UserRole.Administrator && exam.CreatedById != actorId)
        {
            throw new ForbiddenException("You can only view results for examinations you created.");
        }

        return await _db.ExamResults
            .AsNoTracking()
            .Where(r => r.ExamId == examId)
            .OrderByDescending(r => r.MarksObtained)
            .Select(r => new ExamResultDto
            {
                Id = r.Id,
                AttemptId = r.AttemptId,
                ExamId = r.ExamId,
                ExamTitle = r.Examination.Title,
                SubjectName = r.Examination.Subject.Name,
                StudentId = r.StudentId,
                StudentName = r.Student.FullName,
                StudentEmail = r.Student.Email,
                TotalMarks = r.TotalMarks,
                PassingMarks = r.Examination.PassingMarks,
                MarksObtained = r.MarksObtained,
                Percentage = r.Percentage,
                IsPassed = r.IsPassed,
                CorrectCount = r.CorrectCount,
                WrongCount = r.WrongCount,
                UnansweredCount = r.UnansweredCount,
                IsTerminated = r.IsTerminated,
                TerminationReason = r.Attempt.TerminationReason,
                AttemptStatus = r.Attempt.Status,
                FinalizedReason = r.Attempt.FinalizedReason,
                ViolationCount = r.Attempt.ViolationCount,
                StartedAtUtc = r.Attempt.StartedAtUtc,
                SubmittedAtUtc = r.Attempt.SubmittedAtUtc,
                EvaluatedAtUtc = r.EvaluatedAtUtc
            })
            .ToListAsync(ct);
    }

    public async Task<PagedResult<ExamResultDto>> GetAllResultsAsync(int page, int pageSize, Guid? examId, CancellationToken ct = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);

        var q = _db.ExamResults.AsNoTracking().AsQueryable();
        if (examId.HasValue)
        {
            q = q.Where(r => r.ExamId == examId.Value);
        }

        var totalCount = await q.CountAsync(ct);

        var items = await q
            .OrderByDescending(r => r.EvaluatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(r => new ExamResultDto
            {
                Id = r.Id,
                AttemptId = r.AttemptId,
                ExamId = r.ExamId,
                ExamTitle = r.Examination.Title,
                SubjectName = r.Examination.Subject.Name,
                StudentId = r.StudentId,
                StudentName = r.Student.FullName,
                StudentEmail = r.Student.Email,
                TotalMarks = r.TotalMarks,
                PassingMarks = r.Examination.PassingMarks,
                MarksObtained = r.MarksObtained,
                Percentage = r.Percentage,
                IsPassed = r.IsPassed,
                CorrectCount = r.CorrectCount,
                WrongCount = r.WrongCount,
                UnansweredCount = r.UnansweredCount,
                IsTerminated = r.IsTerminated,
                TerminationReason = r.Attempt.TerminationReason,
                AttemptStatus = r.Attempt.Status,
                FinalizedReason = r.Attempt.FinalizedReason,
                ViolationCount = r.Attempt.ViolationCount,
                StartedAtUtc = r.Attempt.StartedAtUtc,
                SubmittedAtUtc = r.Attempt.SubmittedAtUtc,
                EvaluatedAtUtc = r.EvaluatedAtUtc
            })
            .ToListAsync(ct);

        return new PagedResult<ExamResultDto>
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount
        };
    }

    public async Task<ExamResultDto> GetResultByIdAsync(Guid id, Guid actorId, UserRole actorRole, CancellationToken ct = default)
    {
        var result = await _db.ExamResults
            .AsNoTracking()
            .Include(r => r.Examination).ThenInclude(e => e.Subject)
            .Include(r => r.Student)
            .Include(r => r.Attempt)
            .FirstOrDefaultAsync(r => r.Id == id, ct)
            ?? throw new NotFoundException("Result not found.");

        if (actorRole != UserRole.Administrator && result.Examination.CreatedById != actorId)
        {
            throw new ForbiddenException("You can only view results for examinations you created.");
        }

        return new ExamResultDto
        {
            Id = result.Id,
            AttemptId = result.AttemptId,
            ExamId = result.ExamId,
            ExamTitle = result.Examination.Title,
            SubjectName = result.Examination.Subject.Name,
            StudentId = result.StudentId,
            StudentName = result.Student.FullName,
            StudentEmail = result.Student.Email,
            TotalMarks = result.TotalMarks,
            PassingMarks = result.Examination.PassingMarks,
            MarksObtained = result.MarksObtained,
            Percentage = result.Percentage,
            IsPassed = result.IsPassed,
            CorrectCount = result.CorrectCount,
            WrongCount = result.WrongCount,
            UnansweredCount = result.UnansweredCount,
            IsTerminated = result.IsTerminated,
            TerminationReason = result.Attempt.TerminationReason,
            AttemptStatus = result.Attempt.Status,
            FinalizedReason = result.Attempt.FinalizedReason,
            ViolationCount = result.Attempt.ViolationCount,
            StartedAtUtc = result.Attempt.StartedAtUtc,
            SubmittedAtUtc = result.Attempt.SubmittedAtUtc,
            EvaluatedAtUtc = result.EvaluatedAtUtc
        };
    }

    private static StudentResultViewDto MapStudentView(Models.Entities.ExamAttempt a)
    {
        var published = a.Examination.IsResultPublished;
        ExamResultDto? resultDto = null;

        if (published && a.ExamResult is not null)
        {
            var r = a.ExamResult;
            resultDto = new ExamResultDto
            {
                Id = r.Id,
                AttemptId = r.AttemptId,
                ExamId = r.ExamId,
                ExamTitle = a.Examination.Title,
                SubjectName = a.Examination.Subject.Name,
                StudentId = r.StudentId,
                StudentName = a.Student.FullName,
                StudentEmail = a.Student.Email,
                TotalMarks = r.TotalMarks,
                PassingMarks = a.Examination.PassingMarks,
                MarksObtained = r.MarksObtained,
                Percentage = r.Percentage,
                IsPassed = r.IsPassed,
                CorrectCount = r.CorrectCount,
                WrongCount = r.WrongCount,
                UnansweredCount = r.UnansweredCount,
                IsTerminated = r.IsTerminated,
                TerminationReason = a.TerminationReason,
                AttemptStatus = a.Status,
                FinalizedReason = a.FinalizedReason,
                ViolationCount = a.ViolationCount,
                StartedAtUtc = a.StartedAtUtc,
                SubmittedAtUtc = a.SubmittedAtUtc,
                EvaluatedAtUtc = r.EvaluatedAtUtc
            };
        }

        return new StudentResultViewDto
        {
            AttemptId = a.Id,
            ExamId = a.ExamId,
            ExamTitle = a.Examination.Title,
            SubjectName = a.Examination.Subject.Name,
            AttemptStatus = a.Status,
            FinalizedReason = a.FinalizedReason,
            IsTerminated = a.Status == AttemptStatus.Terminated,
            TerminationReason = a.TerminationReason,
            IsResultPublished = published,
            StartedAtUtc = a.StartedAtUtc,
            SubmittedAtUtc = a.SubmittedAtUtc,
            Result = resultDto
        };
    }
}
