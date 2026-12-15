using ExamSphere.Api.DTOs.Monitoring;
using FluentValidation;

namespace ExamSphere.Api.Validators;

public class MonitoringEventRequestValidator : AbstractValidator<MonitoringEventRequest>
{
    public MonitoringEventRequestValidator()
    {
        RuleFor(x => x.AttemptId).NotEmpty();
        RuleFor(x => x.EventType).IsInEnum();
        RuleFor(x => x.Metadata).MaximumLength(4000);
    }
}

public class HeartbeatRequestValidator : AbstractValidator<HeartbeatRequest>
{
    public HeartbeatRequestValidator()
    {
        RuleFor(x => x.AttemptId).NotEmpty();
    }
}
