using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Users;

namespace ExamSphere.Api.Services.Interfaces;

public interface IUserService
{
    Task<PagedResult<UserDto>> GetUsersAsync(UserQueryParams query, CancellationToken ct = default);
    Task<UserDto> GetUserByIdAsync(Guid id, CancellationToken ct = default);
    Task<UserDto> CreateUserAsync(CreateUserRequest request, CancellationToken ct = default);
    Task<UserDto> UpdateUserAsync(Guid id, UpdateUserRequest request, Guid currentUserId, CancellationToken ct = default);
    Task<UserDto> UpdateUserStatusAsync(Guid id, bool isActive, Guid currentUserId, CancellationToken ct = default);
    Task<IReadOnlyList<StudentPickerDto>> GetActiveStudentsAsync(string? search, CancellationToken ct = default);
}
