using System.Security.Claims;
using ExamSphere.Api.Models.Enums;

namespace ExamSphere.Api.Helpers;

public static class ClaimsPrincipalExtensions
{
    public static Guid GetUserId(this ClaimsPrincipal principal)
    {
        var raw = principal.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? principal.FindFirstValue("sub");

        if (!Guid.TryParse(raw, out var userId))
        {
            throw new UnauthorizedAccessException("User identifier claim is missing or invalid.");
        }

        return userId;
    }

    public static UserRole GetRole(this ClaimsPrincipal principal)
    {
        var raw = principal.FindFirstValue(ClaimTypes.Role)
                  ?? principal.FindFirstValue("role");

        if (!Enum.TryParse<UserRole>(raw, ignoreCase: true, out var role))
        {
            throw new UnauthorizedAccessException("User role claim is missing or invalid.");
        }

        return role;
    }
}
