# SmartSales PostgreSQL Database Schema

SmartSales uses **PostgreSQL** via **Entity Framework Core 10 (`Npgsql.EntityFrameworkCore.PostgreSQL`)** combined with **ASP.NET Core Identity** (`IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>`).

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    Account ||--o{ Contact : "has"
    Account ||--o{ Opportunity : "has"
    Account ||--o{ Quote : "receives"
    Account ||--o{ SalesOrder : "places"
    Account ||--o{ Invoice : "billed to"

    Contact ||--o{ Opportunity : "primary contact"

    Opportunity ||--o{ Quote : "generates"

    Product ||--o{ PriceListItem : "priced in"
    PriceList ||--o{ PriceListItem : "contains"
    PriceList ||--o{ Quote : "optional pricing"

    Quote ||--o{ QuoteDetail : "contains"
    Quote ||--o{ SalesOrder : "converts to"
    Product ||--o{ QuoteDetail : "referenced by"

    SalesOrder ||--o{ SalesOrderDetail : "contains"
    SalesOrder ||--o{ Invoice : "generates"
    Product ||--o{ SalesOrderDetail : "referenced by"

    Invoice ||--o{ InvoiceDetail : "contains"
    Product ||--o{ InvoiceDetail : "referenced by"

    Lead ||..o{ Activity : "regarding"
    Account ||..o{ Activity : "regarding"
    Contact ||..o{ Activity : "regarding"
    Opportunity ||..o{ Activity : "regarding"
    Quote ||..o{ Activity : "regarding"
    SalesOrder ||..o{ Activity : "regarding"
    Invoice ||..o{ Activity : "regarding"
```

---

## 2. Core Tables & Columns

All tables use `uuid` primary keys, UTC `timestamptz` audit timestamps (`CreatedAt`, `ModifiedAt`), and `numeric(18,2)` for monetary columns (`numeric(18,4)` for line quantities).

| Table | Primary Key | Key Columns | Unique / Check Constraints |
|---|---|---|---|
| `leads` | `LeadId` (`uuid`) | `FirstName`, `LastName`, `CompanyName`, `Email`, `Phone`, `Website`, `Industry`, `LeadSource`, `EstimatedBudget`, `Rating`, `Status` | `EstimatedBudget >= 0`; soft-delete (`IsDeleted`, `DeletedAt`) |
| `accounts` | `AccountId` (`uuid`) | `AccountName`, `Industry`, `Website`, `Phone`, `Email`, `Address` | Indexed on `AccountName`; soft-delete |
| `contacts` | `ContactId` (`uuid`) | `FirstName`, `LastName`, `Email`, `Phone`, `JobTitle`, `AccountId` (FK) | Indexed on `AccountId`, `Email`; soft-delete |
| `opportunities` | `OpportunityId` (`uuid`) | `Name`, `AccountId` (FK), `PrimaryContactId` (nullable FK), `EstimatedRevenue`, `Probability`, `ExpectedCloseDate`, `SalesStage`, `Status`, `Description` | `EstimatedRevenue >= 0`, `Probability BETWEEN 0 AND 100`; soft-delete |
| `activities` | `ActivityId` (`uuid`) | `Subject`, `ActivityType`, `Description`, `DueDate`, `Status`, `RegardingEntityType`, `RegardingEntityId` | Composite index on `(RegardingEntityType, RegardingEntityId)`; soft-delete |
| `products` | `ProductId` (`uuid`) | `ProductName`, `ProductCode`, `Description`, `Unit`, `DefaultPrice`, `IsActive` | Unique index on `ProductCode`; `DefaultPrice >= 0`; soft-delete |
| `price_lists` | `PriceListId` (`uuid`) | `Name`, `Currency`, `IsActive` | Unique index on `Name`; soft-delete |
| `price_list_items` | `PriceListItemId` (`uuid`) | `PriceListId` (FK), `ProductId` (FK), `UnitPrice` | Unique index on `(PriceListId, ProductId)`; `UnitPrice >= 0` |
| `quotes` | `QuoteId` (`uuid`) | `QuoteNumber`, `OpportunityId` (FK), `AccountId` (FK), `PriceListId` (nullable FK), `QuoteDate`, `ExpiryDate`, `Status`, `Subtotal`, `Discount`, `Tax`, `TotalAmount` | Unique index on `QuoteNumber`; non-negative money checks; soft-delete |
| `quote_details` | `QuoteDetailId` (`uuid`) | `QuoteId` (FK), `ProductId` (FK), `ProductNameSnapshot`, `Quantity`, `UnitPrice`, `Discount`, `Tax`, `LineTotal` | `Quantity > 0`, non-negative price/discount/tax/total checks |
| `sales_orders` | `SalesOrderId` (`uuid`) | `OrderNumber`, `QuoteId` (nullable FK), `AccountId` (FK), `OrderDate`, `Status`, `TotalAmount` | Unique index on `OrderNumber`; `TotalAmount >= 0`; soft-delete |
| `sales_order_details` | `SalesOrderDetailId` (`uuid`) | `SalesOrderId` (FK), `ProductId` (FK), `ProductNameSnapshot`, `Quantity`, `UnitPrice`, `Discount`, `Tax`, `LineTotal` | `Quantity > 0`, non-negative price/discount/tax/total checks |
| `invoices` | `InvoiceId` (`uuid`) | `InvoiceNumber`, `SalesOrderId` (FK), `AccountId` (FK), `InvoiceDate`, `DueDate`, `Status`, `Subtotal`, `Tax`, `TotalAmount`, `AmountPaid`, `BalanceDue` | Unique index on `InvoiceNumber`; non-negative totals/paid/balance checks; soft-delete |
| `invoice_details` | `InvoiceDetailId` (`uuid`) | `InvoiceId` (FK), `ProductId` (FK), `ProductNameSnapshot`, `Quantity`, `UnitPrice`, `Tax`, `LineTotal` | `Quantity > 0`, non-negative price/tax/total checks |
| `AspNet*` | `Id` (`uuid`) | Standard ASP.NET Core Identity tables (`ApplicationUser` with `FullName`, `CreatedAt`, `ModifiedAt`) | Unique normalized email/username |

---

## 3. Foreign Keys & Delete Behaviors

| Relationship | Delete Behavior | Rationale |
|---|---|---|
| `Account → Contact` | `Restrict` | Prevents accidental removal of contacts tied to an account; use soft delete on `Account`. |
| `Account → Opportunity / Quote / SalesOrder / Invoice` | `Restrict` | Protects commercial and financial history from cascading deletion. |
| `Contact → Opportunity (PrimaryContactId)` | `SetNull` | Allows removing/unlinking a primary contact without breaking the opportunity. |
| `Opportunity → Quote` | `Restrict` | Quotes linked to an opportunity cannot be silently wiped. |
| `PriceList → Quote` | `SetNull` | Quotes retain snapshot prices if an optional price list link is cleared. |
| `PriceList → PriceListItem` | `Cascade` | Price list entries belong strictly to their parent price list. |
| `Product → PriceListItem / *Detail` | `Restrict` | Products referenced by price lists or transactions cannot be hard-deleted (use `IsActive = false` or soft delete). |
| `Quote → QuoteDetail` | `Cascade` | Quote lines belong strictly to their parent quote. |
| `Quote → SalesOrder` | `SetNull` | Sales orders remain intact if the originating quote reference is cleared. |
| `SalesOrder → SalesOrderDetail` | `Cascade` | Order lines belong strictly to their parent order. |
| `SalesOrder → Invoice` | `Restrict` | Billed/invoiced orders cannot be deleted while invoices exist. |
| `Invoice → InvoiceDetail` | `Cascade` | Invoice lines belong strictly to their parent invoice. |

---

## 4. Soft Deletion, Snapshots & Transactions

- **Soft Deletion:** `Lead`, `Account`, `Contact`, `Opportunity`, `Activity`, `Product`, `PriceList`, `Quote`, `SalesOrder`, and `Invoice` implement `ISoftDeletable`. `SmartSalesDbContext.SaveChangesAsync` intercepts `EntityState.Deleted`, sets `IsDeleted = true` and `DeletedAt = DateTime.UtcNow`, and global EF Core query filters exclude soft-deleted rows by default.
- **Price Snapshots:** `QuoteDetail`, `SalesOrderDetail`, and `InvoiceDetail` store `ProductNameSnapshot` and `UnitPrice` at transaction time so catalog updates to `Product.DefaultPrice` or `PriceListItem.UnitPrice` never alter historical quotes, orders, or invoices.
- **Transactions:** Multi-step workflows and database seeding execute inside `IUnitOfWork.ExecuteInTransactionAsync(...)` (`BeginTransactionAsync` / `CommitAsync` / `RollbackAsync`).
