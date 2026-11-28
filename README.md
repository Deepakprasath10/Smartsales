# SmartSales CRM

Web-based Sales Customer Relationship Management system inspired by Microsoft Dynamics 365 Sales.

## Project Structure

- `frontend/` — React + TypeScript + Vite + Tailwind CSS + React Router + Axios + Recharts + ESLint
- `backend/` — .NET 10 ASP.NET Core Web API solution (`SmartSales.sln`)
  - `SmartSales.API/` — REST API entry point, controllers, middleware, OpenAPI/Swagger, CORS, structured logging
  - `SmartSales.Core/` — Shared base entities, DTOs, service interfaces, business services, domain exceptions
  - `SmartSales.Infrastructure/` — EF Core 10 + Npgsql PostgreSQL `DbContext` and infrastructure services
- `docs/` — Architecture & schema documentation ([docs/architecture.md](docs/architecture.md), [docs/database-schema.md](docs/database-schema.md))

---

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/)
- [Node.js 20+](https://nodejs.org/) and `npm`
- PostgreSQL (local instance or [Neon PostgreSQL](https://neon.tech/))

---

## Running the Backend (`backend/`)

1. Configure your PostgreSQL connection string (either in `backend/SmartSales.API/appsettings.Development.json` or via environment variable):
   ```powershell
   $env:ConnectionStrings__DefaultConnection = "Host=localhost;Port=5432;Database=smartsales;Username=postgres;Password=postgres"
   # Optional initial administrator seed (never hardcoded in source code):
   $env:AdminSeed__Email = "admin@example.com"
   $env:AdminSeed__Password = "YourStrongPassword123!"
   ```
   *(You can also set `DATABASE_URL` in `postgres://...` format.)*

2. Restore, apply EF Core migrations, build, and run the API:
   ```powershell
   cd backend
   dotnet restore SmartSales.sln
   dotnet ef database update -p SmartSales.Infrastructure -s SmartSales.API
   dotnet build SmartSales.sln
   dotnet run --project SmartSales.API
   ```
   - API base URL: `http://localhost:5000`
   - Health check: `GET http://localhost:5000/api/health`
   - Swagger UI (Development): `http://localhost:5000/swagger`

---

## Running the Frontend (`frontend/`)

1. Copy `.env.example` to `.env` if overriding the default proxy:
   ```powershell
   cd frontend
   copy .env.example .env
   ```
2. Install dependencies and start the Vite development server:
   ```powershell
   npm install
   npm run dev
   ```
   - Frontend URL: `http://localhost:5173`
   - Vite proxies `/api/*` requests to `http://localhost:5000` by default.

3. Build and lint:
   ```powershell
   npm run lint
   npm run build
   ```
