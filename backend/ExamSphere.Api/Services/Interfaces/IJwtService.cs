using ExamSphere.Api.Models.Entities;

namespace ExamSphere.Api.Services.Interfaces;

public interface IJwtService
{
    (string Token, DateTime ExpiresAtUtc) GenerateToken(User user, bool rememberMe = false);
}
