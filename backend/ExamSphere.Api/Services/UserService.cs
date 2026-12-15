using ExamSphere.Api.Data;
using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Users;
using ExamSphere.Api.Middleware;
using ExamSphere.Api.Models.Entities;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.Services;

public class UserService : IUserService
{
    private const int BcryptWorkFactor = 11;

    private readonly AppDbContext _db;
    private readonly TimeProvider _timeProvider;

    public UserService(AppDbContext db, TimeProvider timeProvider)
    {
        _db = db;
        _timeProvider = timeProvider;
    }

    public async Task<PagedResult<UserDto>> GetUsersAsync(UserQueryParams query, CancellationToken ct = default)
    {
        var page = Math.Max(1, query.Page);
        var pageSize = Math.Clamp(query.PageSize, 1, 100);

        var q = _db.Users.AsNoTracking().AsQueryable();

        if (query.Role.HasValue)
        {
            q = q.Where(u => u.Role == query.Role.Value);
        }

        if (query.IsActive.HasValue)
        {
            q = q.Where(u => u.IsActive == query.IsActive.Value);
        }

        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var term = query.Search.Trim().ToLowerInvariant();
            q = q.Where(u => u.FullName.ToLower().Contains(term) || u.Email.Contains(term));
        }

        var totalCount = await q.CountAsync(ct);
        var items = await q
            .OrderByDescending(u => u.CreatedAtUtc)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(u => MapDto(u))
            .ToListAsync(ct);

        return new PagedResult<UserDto>
        {
            Items = items,
            Page = page,
            PageSize = pageSize,
            TotalCount = totalCount
        };
    }

    public async Task<UserDto> GetUserByIdAsync(Guid id, CancellationToken ct = default)
    {
        var user = await _db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id, ct)
            ?? throw new NotFoundException("User not found.");

        return MapDto(user);
    }

    public async Task<UserDto> CreateUserAsync(CreateUserRequest request, CancellationToken ct = default)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email == email, ct))
        {
            throw new ConflictException($"A user with email '{email}' already exists.");
        }

        var now = _timeProvider.GetUtcNow().UtcDateTime;
        var user = new User
        {
            Id = Guid.NewGuid(),
            FullName = request.FullName.Trim(),
            Email = email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password, workFactor: BcryptWorkFactor),
            Role = request.Role,
            IsActive = true,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        _db.Users.Add(user);
        _db.AuditLogs.Add(new AuditLog
        {
            Action = "UserCreated",
            EntityType = "User",
            EntityId = user.Id.ToString(),
            Summary = $"Created {user.Role} account '{user.Email}'.",
            OccurredAtUtc = now
        });
        await _db.SaveChangesAsync(ct);

        return MapDto(user);
    }

    public async Task<UserDto> UpdateUserAsync(Guid id, UpdateUserRequest request, Guid currentUserId, CancellationToken ct = default)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id, ct)
            ?? throw new NotFoundException("User not found.");

        if (id == currentUserId && !request.IsActive)
        {
            throw new BadRequestException("You cannot deactivate your own account.");
        }

        var email = request.Email.Trim().ToLowerInvariant();
        if (await _db.Users.AnyAsync(u => u.Email == email && u.Id != id, ct))
        {
            throw new ConflictException($"A user with email '{email}' already exists.");
        }

        user.FullName = request.FullName.Trim();
        user.Email = email;
        user.Role = request.Role;
        user.IsActive = request.IsActive;
        var updateNow = _timeProvider.GetUtcNow().UtcDateTime;
        user.UpdatedAtUtc = updateNow;

        _db.AuditLogs.Add(new AuditLog
        {
            ActorId = currentUserId,
            Action = "UserUpdated",
            EntityType = "User",
            EntityId = user.Id.ToString(),
            Summary = $"Updated user '{user.Email}' (Role: {user.Role}, Active: {user.IsActive}).",
            OccurredAtUtc = updateNow
        });

        await _db.SaveChangesAsync(ct);
        return MapDto(user);
    }

    public async Task<UserDto> UpdateUserStatusAsync(Guid id, bool isActive, Guid currentUserId, CancellationToken ct = default)
    {
        if (id == currentUserId && !isActive)
        {
            throw new BadRequestException("You cannot deactivate your own account.");
        }

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id, ct)
            ?? throw new NotFoundException("User not found.");

        user.IsActive = isActive;
        var statusNow = _timeProvider.GetUtcNow().UtcDateTime;
        user.UpdatedAtUtc = statusNow;

        _db.AuditLogs.Add(new AuditLog
        {
            ActorId = currentUserId,
            Action = isActive ? "UserActivated" : "UserDeactivated",
            EntityType = "User",
            EntityId = user.Id.ToString(),
            Summary = $"{(isActive ? "Activated" : "Deactivated")} user '{user.Email}'.",
            OccurredAtUtc = statusNow
        });

        await _db.SaveChangesAsync(ct);
        return MapDto(user);
    }

    public async Task<IReadOnlyList<StudentPickerDto>> GetActiveStudentsAsync(string? search, CancellationToken ct = default)
    {
        var q = _db.Users
            .AsNoTracking()
            .Where(u => u.Role == UserRole.Student && u.IsActive);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLowerInvariant();
            q = q.Where(u => u.FullName.ToLower().Contains(term) || u.Email.Contains(term));
        }

        return await q
            .OrderBy(u => u.FullName)
            .Select(u => new StudentPickerDto
            {
                Id = u.Id,
                FullName = u.FullName,
                Email = u.Email
            })
            .ToListAsync(ct);
    }

    private static UserDto MapDto(User user) => new()
    {
        Id = user.Id,
        FullName = user.FullName,
        Email = user.Email,
        Role = user.Role,
        IsActive = user.IsActive,
        CreatedAtUtc = user.CreatedAtUtc,
        UpdatedAtUtc = user.UpdatedAtUtc,
        LastLoginAtUtc = user.LastLoginAtUtc
    };
}
