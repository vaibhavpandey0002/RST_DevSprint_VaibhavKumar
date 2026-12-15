using ExamSphere.Api.DTOs.Questions;
using ExamSphere.Api.DTOs.Subjects;
using FluentValidation;

namespace ExamSphere.Api.Validators;

public class CreateSubjectRequestValidator : AbstractValidator<CreateSubjectRequest>
{
    public CreateSubjectRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Code).NotEmpty().MaximumLength(32);
        RuleFor(x => x.Description).MaximumLength(1000);
    }
}

public class UpdateSubjectRequestValidator : AbstractValidator<UpdateSubjectRequest>
{
    public UpdateSubjectRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(150);
        RuleFor(x => x.Code).NotEmpty().MaximumLength(32);
        RuleFor(x => x.Description).MaximumLength(1000);
    }
}

public static class QuestionValidationExtensions
{
    public static void ConfigureQuestionOptionsRules<T>(
        AbstractValidator<T> validator,
        Func<T, List<QuestionOptionInputDto>> getOptions)
    {
        validator.RuleFor(x => getOptions(x))
            .NotNull().WithMessage("Options are required.")
            .Must(opts => opts != null && opts.Count == 4)
            .WithMessage("Each question must have exactly 4 options.")
            .Must(opts => opts != null && opts.Count(o => o.IsCorrect) == 1)
            .WithMessage("Each question must have exactly 1 correct option.")
            .Must(opts => opts != null && opts.Select(o => o.DisplayOrder).OrderBy(d => d).SequenceEqual([1, 2, 3, 4]))
            .WithMessage("Option display orders must be 1, 2, 3, and 4.");

        validator.RuleForEach(x => getOptions(x)).ChildRules(opt =>
        {
            opt.RuleFor(o => o.Text).NotEmpty().WithMessage("Option text is required.").MaximumLength(1000);
            opt.RuleFor(o => o.DisplayOrder).InclusiveBetween(1, 4);
        });
    }
}

public class CreateQuestionRequestValidator : AbstractValidator<CreateQuestionRequest>
{
    public CreateQuestionRequestValidator()
    {
        RuleFor(x => x.SubjectId).NotEmpty();
        RuleFor(x => x.Text).NotEmpty().MaximumLength(4000);
        RuleFor(x => x.Difficulty).IsInEnum();
        RuleFor(x => x.Marks).GreaterThan(0).LessThanOrEqualTo(1000);
        RuleFor(x => x.Explanation).MaximumLength(2000);
        QuestionValidationExtensions.ConfigureQuestionOptionsRules(this, x => x.Options);
    }
}

public class UpdateQuestionRequestValidator : AbstractValidator<UpdateQuestionRequest>
{
    public UpdateQuestionRequestValidator()
    {
        RuleFor(x => x.SubjectId).NotEmpty();
        RuleFor(x => x.Text).NotEmpty().MaximumLength(4000);
        RuleFor(x => x.Difficulty).IsInEnum();
        RuleFor(x => x.Marks).GreaterThan(0).LessThanOrEqualTo(1000);
        RuleFor(x => x.Explanation).MaximumLength(2000);
        QuestionValidationExtensions.ConfigureQuestionOptionsRules(this, x => x.Options);
    }
}
