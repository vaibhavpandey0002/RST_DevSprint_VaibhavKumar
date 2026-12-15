using ExamSphere.Api.DTOs.Common;
using ExamSphere.Api.DTOs.Notifications;

namespace ExamSphere.Api.Services.Interfaces;

public interface INotificationService
{
    Task<PagedResult<NotificationDto>> GetMyNotificationsAsync(
        Guid userId,
        NotificationQueryParams query,
        CancellationToken ct = default);

    Task<UnreadCountDto> GetUnreadCountAsync(Guid userId, CancellationToken ct = default);

    Task MarkAsReadAsync(Guid id, Guid userId, CancellationToken ct = default);

    Task MarkAllReadAsync(Guid userId, CancellationToken ct = default);
}
