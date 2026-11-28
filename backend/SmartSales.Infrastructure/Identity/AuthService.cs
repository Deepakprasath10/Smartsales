using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using SmartSales.Core.Common;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.Infrastructure.Identity;

public class AuthService : IAuthService
{
    private readonly UserManager<ApplicationUser> _userManager;
    private readonly IJwtTokenGenerator _jwtTokenGenerator;
    private readonly ILogger<AuthService> _logger;

    public AuthService(
        UserManager<ApplicationUser> userManager,
        IJwtTokenGenerator jwtTokenGenerator,
        ILogger<AuthService> logger)
    {
        _userManager = userManager;
        _jwtTokenGenerator = jwtTokenGenerator;
        _logger = logger;
    }

    public async Task<AuthResponseDto> LoginAsync(LoginRequestDto request, CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var user = await _userManager.FindByEmailAsync(normalizedEmail);

        if (user is null)
        {
            _logger.LogWarning("Failed login attempt for unknown email {Email}", normalizedEmail);
            throw new UnauthorizedException("Invalid email or password.");
        }

        if (await _userManager.IsLockedOutAsync(user))
        {
            _logger.LogWarning("Locked out account login attempt for {UserId}", user.Id);
            throw new UnauthorizedException("Account is temporarily locked due to multiple failed login attempts.");
        }

        var passwordValid = await _userManager.CheckPasswordAsync(user, request.Password);
        if (!passwordValid)
        {
            await _userManager.AccessFailedAsync(user);
            _logger.LogWarning("Invalid password attempt for user {UserId}", user.Id);
            throw new UnauthorizedException("Invalid email or password.");
        }

        await _userManager.ResetAccessFailedCountAsync(user);

        var roles = (await _userManager.GetRolesAsync(user)).ToList();
        var (token, expiresAtUtc) = _jwtTokenGenerator.GenerateToken(user.Id, user.Email!, user.FullName, roles);

        _logger.LogInformation("User {UserId} signed in successfully", user.Id);

        return new AuthResponseDto(
            AccessToken: token,
            ExpiresAtUtc: expiresAtUtc,
            User: new UserProfileDto(user.Id, user.Email!, user.FullName, roles)
        );
    }

    public async Task<UserProfileDto> GetProfileAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString())
            ?? throw new UnauthorizedException("User session is no longer valid.");

        var roles = (await _userManager.GetRolesAsync(user)).ToList();
        return new UserProfileDto(user.Id, user.Email!, user.FullName, roles);
    }

    public async Task ChangePasswordAsync(Guid userId, ChangePasswordRequestDto request, CancellationToken cancellationToken = default)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString())
            ?? throw new UnauthorizedException("User session is no longer valid.");

        var result = await _userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!result.Succeeded)
        {
            var errors = string.Join("; ", result.Errors.Select(e => e.Description));
            throw new BusinessRuleException(errors);
        }

        user.ModifiedAt = DateTime.UtcNow;
        await _userManager.UpdateAsync(user);
        _logger.LogInformation("Password changed for user {UserId}", userId);
    }

    public Task LogoutAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        _logger.LogInformation("User {UserId} signed out", userId);
        return Task.CompletedTask;
    }
}
