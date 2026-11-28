FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY SmartSales.sln ./
COPY SmartSales.Core/SmartSales.Core.csproj SmartSales.Core/
COPY SmartSales.Infrastructure/SmartSales.Infrastructure.csproj SmartSales.Infrastructure/
COPY SmartSales.API/SmartSales.API.csproj SmartSales.API/

RUN dotnet restore SmartSales.API/SmartSales.API.csproj

COPY SmartSales.Core/ SmartSales.Core/
COPY SmartSales.Infrastructure/ SmartSales.Infrastructure/
COPY SmartSales.API/ SmartSales.API/

RUN dotnet publish SmartSales.API/SmartSales.API.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

COPY --from=build /app/publish .

ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "ASPNETCORE_URLS=http://0.0.0.0:${PORT:-8080} dotnet SmartSales.API.dll"]
