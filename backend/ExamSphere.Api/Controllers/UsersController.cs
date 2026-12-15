using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Users;
using ExamSphere.Api.Helpers;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Controllers;

[ApiController]
[Route("api")]
public class UsersController : ControllerBase
{
    private readonly IUserService _userService;

    public UsersController(IUserService userService)
    {
        _userService = userService;
    }

    [HttpGet("users")]
    [Authorize(Roles = "Administrator")]
    public async Task<ActionResult<PagedResult<UserDto>>> GetUsers([FromQuery] UserQueryParams query, CancellationToken ct)
    {
        var result = await _userService.GetUsersAsync(query, ct);
        return Ok(result);
    }

    [HttpGet("users/{id:guid}")]
    [Authorize(Roles = "Administrator")]
    public async Task<ActionResult<UserDto>> GetUserById(Guid id, CancellationToken ct)
    {
        var user = await _userService.GetUserByIdAsync(id, ct);
        return Ok(user);
    }

    [HttpPost("users")]
    [Authorize(Roles = "Administrator")]
    public async Task<ActionResult<UserDto>> CreateUser([FromBody] CreateUserRequest request, CancellationToken ct)
    {
        var created = await _userService.CreateUserAsync(request, ct);
        return CreatedAtAction(nameof(GetUserById), new { id = created.Id }, created);
    }

    [HttpPut("users/{id:guid}")]
    [Authorize(Roles = "Administrator")]
    public async Task<ActionResult<UserDto>> UpdateUser(Guid id, [FromBody] UpdateUserRequest request, CancellationToken ct)
    {
        var updated = await _userService.UpdateUserAsync(id, request, User.GetUserId(), ct);
        return Ok(updated);
    }

    [HttpPatch("users/{id:guid}/status")]
    [Authorize(Roles = "Administrator")]
    public async Task<ActionResult<UserDto>> UpdateUserStatus(Guid id, [FromBody] UpdateUserStatusRequest request, CancellationToken ct)
    {
        var updated = await _userService.UpdateUserStatusAsync(id, request.IsActive, User.GetUserId(), ct);
        return Ok(updated);
    }

    [HttpGet("students")]
    [Authorize(Roles = "Administrator,Examiner")]
    public async Task<ActionResult<IReadOnlyList<StudentPickerDto>>> GetStudents([FromQuery] string? search, CancellationToken ct)
    {
        var students = await _userService.GetActiveStudentsAsync(search, ct);
        return Ok(students);
    }
}
