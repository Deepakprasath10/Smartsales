namespace SmartSales.Core.Common;

public class AppException : Exception
{
    public int StatusCode { get; }

    public AppException(string message, int statusCode = 400) : base(message)
    {
        StatusCode = statusCode;
    }
}

public class NotFoundException : AppException
{
    public NotFoundException(string resource, object key)
        : base($"{resource} ({key}) was not found.", 404) { }
}

public class BusinessRuleException : AppException
{
    public BusinessRuleException(string message) : base(message, 422) { }
}

public class UnauthorizedException : AppException
{
    public UnauthorizedException(string message = "Invalid credentials or unauthorized session.")
        : base(message, 401) { }
}

public class ConflictException : AppException
{
    public ConflictException(string message) : base(message, 409) { }
}
