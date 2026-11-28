# SmartSales Architecture Foundation

## 1. Repository Layout

```text
SmartSales/
  frontend/                 # React + TypeScript + Vite + Tailwind + Recharts SPA
  backend/
    SmartSales.sln
    SmartSales.API/         # ASP.NET Core 10 Web API (Controllers, Middleware, OpenAPI, CORS)
    SmartSales.Core/        # Entities base, DTOs, Service interfaces, Business services, Exceptions
    SmartSales.Infrastructure/ # EF Core 10, Npgsql PostgreSQL DbContext, DI registration
  docs/                     # Architecture & setup documentation
```

## 2. Backend Layering Rules

- **Controllers (`SmartSales.API`):** Handle HTTP routing, model binding, and HTTP status codes only. No business logic or direct `DbContext` calls.
- **Services (`SmartSales.Core`):** Contain business operations, validation checks, and DTO mapping using `async/await`.
- **Infrastructure (`SmartSales.Infrastructure`):** Implements persistence (`SmartSalesDbContext` with PostgreSQL/Npgsql) and infrastructure interfaces defined in `SmartSales.Core`.
- **Error Handling:** `GlobalExceptionMiddleware` converts `AppException` and unhandled errors into RFC 7807 `ProblemDetails` with `traceId`.
- **Configuration:** PostgreSQL connection string is resolved from `ConnectionStrings__DefaultConnection` or `DATABASE_URL`.

## 3. Frontend Foundation

- **API Configuration:** `src/services/api.ts` creates an Axios instance driven by `VITE_API_BASE_URL` (default `/api`, proxied in Vite dev server to `http://localhost:5000`).
- **Layout:** Responsive `AppLayout` with collapsible mobile `Sidebar`, desktop navigation rail, and `Topbar`.
- **Reusable Primitives:** `Button`, `Card`, `Badge`, `PageHeader`, `EmptyState`.
