# SmartSales CRM

Web-based Sales Customer Relationship Management system inspired by Microsoft Dynamics 365 Sales, built with React, TypeScript, ASP.NET Core 10, Entity Framework Core, and PostgreSQL.

## Project Structure

- `frontend/` — React + TypeScript + Vite + Tailwind CSS + React Router + Axios + Recharts + ESLint + Vitest
- `backend/` — .NET 10 ASP.NET Core Web API solution (`SmartSales.sln`)
  - `SmartSales.API/` — REST API controllers, JWT authentication, middleware, OpenAPI/Swagger, CORS
  - `SmartSales.Core/` — Domain entities, enums, DTOs, service interfaces, business exceptions
  - `SmartSales.Infrastructure/` — EF Core 10 + Npgsql PostgreSQL `DbContext`, Identity, migrations, services, PDF/CSV export, seeders
  - `SmartSales.UnitTests/` — Isolated unit tests
  - `SmartSales.IntegrationTests/` — End-to-end HTTP + PostgreSQL integration tests
- `docs/` — Architecture & schema documentation ([docs/architecture.md](docs/architecture.md), [docs/database-schema.md](docs/database-schema.md))

---

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/)
- [Node.js 20+](https://nodejs.org/) and `npm`
- [PostgreSQL](https://www.postgresql.org/) (local instance or [Neon PostgreSQL](https://neon.tech/))
- Optional for CLI migrations: `dotnet tool install --global dotnet-ef`

---

## Local Setup Instructions

### 1. Backend (`backend/`)

1. Review [backend/.env.example](backend/.env.example) and configure environment variables or create an untracked `backend/SmartSales.API/appsettings.Development.json`:
   ```powershell
   $env:ConnectionStrings__DefaultConnection = "Host=localhost;Port=5432;Database=smartsales;Username=<db-user>;Password=<db-password>"
   # Or use DATABASE_URL in postgres:// or postgresql:// URI format

   # Initial administrator seed (never commit real credentials):
   $env:AdminSeed__Email = "admin@example.com"
   $env:AdminSeed__Password = "<your-strong-admin-password>"
   $env:AdminSeed__FullName = "SmartSales Administrator"
   ```

2. Restore packages, apply database migrations, build, and run:
   ```powershell
   cd backend
   dotnet restore SmartSales.sln
   dotnet ef database update -p SmartSales.Infrastructure -s SmartSales.API
   dotnet build SmartSales.sln
   dotnet run --project SmartSales.API --urls http://localhost:5000
   ```
   - API base URL: `http://localhost:5000`
   - Health check: `GET http://localhost:5000/api/health`
   - Swagger UI (Development only): `http://localhost:5000/swagger`

3. Optional demo dataset (Development/non-Production only):
   ```powershell
   cd backend/SmartSales.API
   dotnet run -- --seed-demo
   ```

### 2. Frontend (`frontend/`)

1. Copy `.env.example` to `.env` if you need to override the default Vite proxy:
   ```powershell
   cd frontend
   copy .env.example .env
   ```
2. Install dependencies and start the Vite dev server:
   ```powershell
   npm install
   npm run dev
   ```
   - Frontend URL: `http://localhost:5173`
   - In local development, Vite proxies `/api/*` requests to `http://localhost:5000` (see `frontend/vite.config.ts`).

---

## Running Tests & Builds

### Backend
```powershell
cd backend
dotnet test SmartSales.sln
dotnet build SmartSales.sln -c Release
```

### Frontend
```powershell
cd frontend
npm test
npm run lint
npm run build
```

---

## Database Migration Commands (`backend/`)

Run all Entity Framework Core commands from the `backend/` directory:

- **List applied and pending migrations:**
  ```powershell
  dotnet ef migrations list -p SmartSales.Infrastructure -s SmartSales.API
  ```
- **Verify no un-migrated model changes exist:**
  ```powershell
  dotnet ef migrations has-pending-model-changes -p SmartSales.Infrastructure -s SmartSales.API
  ```
- **Create a new migration after editing entities or configurations:**
  ```powershell
  dotnet ef migrations add <MigrationName> -p SmartSales.Infrastructure -s SmartSales.API
  ```
- **Apply pending migrations to the configured database:**
  ```powershell
  dotnet ef database update -p SmartSales.Infrastructure -s SmartSales.API
  ```
- **Generate an idempotent SQL migration script for Production review/deployment:**
  ```powershell
  dotnet ef migrations script --idempotent -p SmartSales.Infrastructure -s SmartSales.API -o migrations.sql
  ```

---

## Production Deployment Checklist

- **Secrets & Environment Configuration:**
  - Confirm `appsettings.Development.json`, `.env`, and `.env.*.local` are untracked and not present in Git history.
  - Set `ASPNETCORE_ENVIRONMENT=Production`.
  - Configure a strong, unique `Jwt__Key` (minimum 32 UTF-8 bytes; startup fails fast in non-Development if missing or too short).
  - Configure production PostgreSQL/Neon connection via `ConnectionStrings__DefaultConnection` or `DATABASE_URL` with TLS/SSL enabled (`SslMode=Require`).
- **Database & Initial Admin:**
  - Keep `Database__AutoMigrate=false` and `Database__SeedOnStartup=false` in steady-state Production; apply migrations intentionally via `dotnet ef migrations script --idempotent` or controlled release job.
  - Provision the initial Admin user via `AdminSeed__Email` / `AdminSeed__Password`, sign in once, change password if needed, and clear `AdminSeed__*` variables afterward.
  - Never run `--seed-demo` in Production (blocked by `app.Environment.IsProduction()`).
- **CORS, API URL & Hosting:**
  - Set `Cors__AllowedOrigins__0` to your exact HTTPS frontend origin (e.g., `https://your-site.netlify.app`).
  - Set `VITE_API_BASE_URL` in your frontend host (e.g., Netlify) to your deployed backend `/api` URL (e.g., `https://api.your-domain.com/api`).
  - Verify `frontend/netlify.toml` SPA fallback redirect (`/* -> /index.html`, status `200`) works for deep links.
  - Verify Swagger UI is disabled in Production (`app.Environment.IsDevelopment()` guard in `Program.cs`) and monitor `GET /api/health`.
