namespace SmartSales.Core.DTOs;

public record HealthCheckResponseDto(
    string Status,
    string DatabaseStatus,
    string Environment,
    string Version,
    DateTime TimestampUtc
);
