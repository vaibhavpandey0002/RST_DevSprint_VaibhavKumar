namespace ExamSphere.Api.Middleware;

public abstract class AppException : Exception
{
    protected AppException(string message, int statusCode, string title) : base(message)
    {
        StatusCode = statusCode;
        Title = title;
    }

    public int StatusCode { get; }
    public string Title { get; }
}

public class BadRequestException : AppException
{
    public BadRequestException(string message)
        : base(message, StatusCodes.Status400BadRequest, "Bad Request") { }
}

public class ForbiddenException : AppException
{
    public ForbiddenException(string message = "You do not have permission to perform this action.")
        : base(message, StatusCodes.Status403Forbidden, "Forbidden") { }
}

public class NotFoundException : AppException
{
    public NotFoundException(string message)
        : base(message, StatusCodes.Status404NotFound, "Not Found") { }
}

public class ConflictException : AppException
{
    public ConflictException(string message)
        : base(message, StatusCodes.Status409Conflict, "Conflict") { }
}

public class UnprocessableEntityException : AppException
{
    public UnprocessableEntityException(string message, IDictionary<string, string[]>? errors = null)
        : base(message, StatusCodes.Status422UnprocessableEntity, "Validation Error")
    {
        Errors = errors;
    }

    public IDictionary<string, string[]>? Errors { get; }
}
