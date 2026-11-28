using System.ComponentModel.DataAnnotations;

namespace SmartSales.Core.DTOs;

public record LoginRequestDto(
    [Required, EmailAddress] string Email,
    [Required] string Password
);

public record ChangePasswordRequestDto(
    [Required] string CurrentPassword,
    [Required, MinLength(8), MaxLength(100)] string NewPassword
);

public record UserProfileDto(
    Guid UserId,
    string Email,
    string FullName,
    IReadOnlyList<string> Roles
);

public record AuthResponseDto(
    string AccessToken,
    DateTime ExpiresAtUtc,
    UserProfileDto User
);
