using ExamSphere.Api.DTOs.Exams;
using ExamSphere.Api.Models.Enums;
using FluentValidation;

namespace ExamSphere.Api.Validators;

public class CreateExamRequestValidator : AbstractValidator<CreateExamRequest>
{
    public CreateExamRequestValidator()
    {
        ConfigureExamRules(this);
    }

    public static void ConfigureExamRules<T>(AbstractValidator<T> validator) where T : CreateExamRequest
    {
        validator.RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        validator.RuleFor(x => x.Description).MaximumLength(2000);
        validator.RuleFor(x => x.Instructions).MaximumLength(4000);
        validator.RuleFor(x => x.SubjectId).NotEmpty();
        validator.RuleFor(x => x.PassingMarks).GreaterThanOrEqualTo(0);
        validator.RuleFor(x => x.EndTimeUtc)
            .GreaterThan(x => x.StartTimeUtc)
            .WithMessage("End time must be strictly after start time.");

        validator.RuleFor(x => x.TimingMode).IsInEnum();
        validator.RuleFor(x => x.DurationMinutes)
            .NotNull().WithMessage("DurationMinutes is required when TimingMode is PerStudentDuration.")
            .GreaterThan(0).WithMessage("DurationMinutes must be greater than 0.")
            .When(x => x.TimingMode == TimingMode.PerStudentDuration);

        validator.RuleFor(x => x.NegativeMarkPerWrong).GreaterThanOrEqualTo(0);
        validator.RuleFor(x => x.MaxViolations).InclusiveBetween(1, 10);
    }
}

public class UpdateExamRequestValidator : AbstractValidator<UpdateExamRequest>
{
    public UpdateExamRequestValidator()
    {
        CreateExamRequestValidator.ConfigureExamRules(this);
    }
}

public class SetExamQuestionsRequestValidator : AbstractValidator<SetExamQuestionsRequest>
{
    public SetExamQuestionsRequestValidator()
    {
        RuleFor(x => x.QuestionIds)
            .NotNull()
            .NotEmpty().WithMessage("At least one question must be selected.")
            .Must(ids => ids.Distinct().Count() == ids.Count)
            .WithMessage("Duplicate question IDs are not allowed.");
    }
}

public class SetExamAssignmentsRequestValidator : AbstractValidator<SetExamAssignmentsRequest>
{
    public SetExamAssignmentsRequestValidator()
    {
        RuleFor(x => x.StudentIds)
            .NotNull()
            .Must(ids => ids.Distinct().Count() == ids.Count)
            .WithMessage("Duplicate student IDs are not allowed.");
    }
}

public class GenerateExamRequestValidator : AbstractValidator<GenerateExamRequest>
{
    public GenerateExamRequestValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Description).MaximumLength(2000);
        RuleFor(x => x.Instructions).MaximumLength(4000);
        RuleFor(x => x.SubjectId).NotEmpty();
        RuleFor(x => x.EasyCount).GreaterThanOrEqualTo(0);
        RuleFor(x => x.MediumCount).GreaterThanOrEqualTo(0);
        RuleFor(x => x.HardCount).GreaterThanOrEqualTo(0);
        RuleFor(x => x)
            .Must(x => x.EasyCount + x.MediumCount + x.HardCount > 0)
            .WithMessage("At least one question must be requested across Easy, Medium, or Hard.");

        RuleFor(x => x.PassingPercentage).InclusiveBetween(0m, 100m);
        RuleFor(x => x.NegativeMarkPerWrong).GreaterThanOrEqualTo(0m);
        RuleFor(x => x.MaxViolations).InclusiveBetween(1, 10);

        RuleFor(x => x.EndTimeUtc)
            .GreaterThan(x => x.StartTimeUtc)
            .WithMessage("End time must be strictly after start time.");

        RuleFor(x => x.TimingMode).IsInEnum();
        RuleFor(x => x.DurationMinutes)
            .NotNull().WithMessage("DurationMinutes is required when TimingMode is PerStudentDuration.")
            .GreaterThan(0).WithMessage("DurationMinutes must be greater than 0.")
            .When(x => x.TimingMode == TimingMode.PerStudentDuration);
    }
}
