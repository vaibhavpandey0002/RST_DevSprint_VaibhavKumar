using System.Net.Mime;
using FluentValidation;
using Microsoft.AspNetCore.Mvc;

namespace ExamSphere.Api.Middleware;

public class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;
    private readonly IHostEnvironment _environment;

    public ExceptionHandlingMiddleware(
        RequestDelegate next,
        ILogger<ExceptionHandlingMiddleware> logger,
        IHostEnvironment environment)
    {
        _next = next;
        _logger = logger;
        _environment = environment;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            await HandleExceptionAsync(context, ex);
        }
    }

    private async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        ProblemDetails problem;

        switch (exception)
        {
            case ValidationException validationEx:
                var validationErrors = validationEx.Errors
                    .GroupBy(e => e.PropertyName)
                    .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).ToArray());

                problem = new ValidationProblemDetails(validationErrors)
                {
                    Status = StatusCodes.Status422UnprocessableEntity,
                    Title = "Validation Error",
                    Detail = "One or more validation failures occurred.",
                    Instance = context.Request.Path
                };
                break;

            case UnprocessableEntityException unprocessableEx when unprocessableEx.Errors is not null:
                problem = new ValidationProblemDetails(unprocessableEx.Errors)
                {
                    Status = unprocessableEx.StatusCode,
                    Title = unprocessableEx.Title,
                    Detail = unprocessableEx.Message,
                    Instance = context.Request.Path
                };
                break;

            case AppException appEx:
                problem = new ProblemDetails
                {
                    Status = appEx.StatusCode,
                    Title = appEx.Title,
                    Detail = appEx.Message,
                    Instance = context.Request.Path
                };
                break;

            case UnauthorizedAccessException unauthorizedEx:
                problem = new ProblemDetails
                {
                    Status = StatusCodes.Status401Unauthorized,
                    Title = "Unauthorized",
                    Detail = unauthorizedEx.Message,
                    Instance = context.Request.Path
                };
                break;

            default:
                _logger.LogError(exception, "Unhandled exception processing {Method} {Path}",
                    context.Request.Method, context.Request.Path);

                problem = new ProblemDetails
                {
                    Status = StatusCodes.Status500InternalServerError,
                    Title = "Internal Server Error",
                    Detail = _environment.IsDevelopment()
                        ? exception.Message
                        : "An unexpected error occurred. Please try again later.",
                    Instance = context.Request.Path
                };
                break;
        }

        problem.Extensions["traceId"] = context.TraceIdentifier;

        context.Response.StatusCode = problem.Status ?? StatusCodes.Status500InternalServerError;
        context.Response.ContentType = MediaTypeNames.Application.ProblemJson;
        await context.Response.WriteAsJsonAsync(problem);
    }
}
