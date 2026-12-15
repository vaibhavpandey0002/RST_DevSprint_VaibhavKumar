using ExamSphere.Api.Data;
using ExamSphere.Api.Models.Enums;
using ExamSphere.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace ExamSphere.Api.BackgroundServices;

public class ExamFinalizationWorker : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<ExamFinalizationWorker> _logger;

    public ExamFinalizationWorker(
        IServiceScopeFactory scopeFactory,
        TimeProvider timeProvider,
        ILogger<ExamFinalizationWorker> logger)
    {
        _scopeFactory = scopeFactory;
        _timeProvider = timeProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Run immediately at startup to catch up on any attempts that expired during downtime
        await SweepExpiredAttemptsAsync(stoppingToken);

        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(15));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            await SweepExpiredAttemptsAsync(stoppingToken);
        }
    }

    public async Task SweepExpiredAttemptsAsync(CancellationToken ct)
    {
        try
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var attemptService = scope.ServiceProvider.GetRequiredService<IAttemptService>();

            var now = _timeProvider.GetUtcNow().UtcDateTime;

            var expired = await db.ExamAttempts
                .AsNoTracking()
                .Where(a => a.Status == AttemptStatus.InProgress && a.DeadlineUtc <= now)
                .Select(a => new
                {
                    a.Id,
                    a.DeadlineUtc,
                    a.Examination.TimingMode,
                    a.Examination.EndTimeUtc
                })
                .ToListAsync(ct);

            foreach (var item in expired)
            {
                try
                {
                    var reason = item.TimingMode == TimingMode.FixedWindow || item.DeadlineUtc >= item.EndTimeUtc
                        ? FinalizedReason.ExamEnded
                        : FinalizedReason.DurationExpired;

                    await attemptService.FinalizeAttemptAsync(
                        item.Id,
                        AttemptStatus.AutoSubmitted,
                        reason,
                        null,
                        ct);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Failed to auto-finalize expired attempt {AttemptId}", item.Id);
                }
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(ex, "Error occurred during ExamFinalizationWorker sweep.");
        }
    }
}
