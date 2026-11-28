using SmartSales.Core.Common;
using SmartSales.Core.Enums;

namespace SmartSales.Core.Entities;

public class Product : SoftDeletableEntity
{
    public Guid ProductId { get; set; } = Guid.NewGuid();
    public string ProductName { get; set; } = string.Empty;
    public string ProductCode { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Unit { get; set; } = "Unit";
    public decimal DefaultPrice { get; set; }
    public bool IsActive { get; set; } = true;

    public ICollection<PriceListItem> PriceListItems { get; set; } = new List<PriceListItem>();
}

public class PriceList : SoftDeletableEntity
{
    public Guid PriceListId { get; set; } = Guid.NewGuid();
    public string Name { get; set; } = string.Empty;
    public string Currency { get; set; } = "USD";
    public bool IsActive { get; set; } = true;

    public ICollection<PriceListItem> Items { get; set; } = new List<PriceListItem>();
}

public class PriceListItem : AuditableEntity
{
    public Guid PriceListItemId { get; set; } = Guid.NewGuid();

    public Guid PriceListId { get; set; }
    public PriceList? PriceList { get; set; }

    public Guid ProductId { get; set; }
    public Product? Product { get; set; }

    public decimal UnitPrice { get; set; }
}

public class Quote : SoftDeletableEntity
{
    public Guid QuoteId { get; set; } = Guid.NewGuid();
    public string QuoteNumber { get; set; } = string.Empty;

    public Guid OpportunityId { get; set; }
    public Opportunity? Opportunity { get; set; }

    public Guid AccountId { get; set; }
    public Account? Account { get; set; }

    public Guid? ContactId { get; set; }
    public Contact? Contact { get; set; }

    public Guid? PriceListId { get; set; }
    public PriceList? PriceList { get; set; }

    public DateTime QuoteDate { get; set; } = DateTime.UtcNow;
    public DateTime? ExpiryDate { get; set; }
    public QuoteStatus Status { get; set; } = QuoteStatus.Draft;
    public decimal Subtotal { get; set; }
    public decimal QuoteLevelDiscount { get; set; }
    public decimal Discount { get; set; }
    public decimal Tax { get; set; }
    public decimal TotalAmount { get; set; }
    public string? Notes { get; set; }
    public string? RejectionReason { get; set; }

    public ICollection<QuoteDetail> QuoteDetails { get; set; } = new List<QuoteDetail>();
    public ICollection<SalesOrder> SalesOrders { get; set; } = new List<SalesOrder>();
}

public class QuoteDetail : AuditableEntity
{
    public Guid QuoteDetailId { get; set; } = Guid.NewGuid();

    public Guid QuoteId { get; set; }
    public Quote? Quote { get; set; }

    public Guid ProductId { get; set; }
    public Product? Product { get; set; }

    // Snapshot fields preserve historical transaction values even if Product or PriceListItem changes later.
    public string ProductNameSnapshot { get; set; } = string.Empty;
    public string ProductCodeSnapshot { get; set; } = string.Empty;
    public string UnitSnapshot { get; set; } = "Unit";
    public decimal Quantity { get; set; } = 1m;
    public decimal UnitPrice { get; set; }
    public decimal Discount { get; set; }
    public decimal Tax { get; set; }
    public decimal LineTotal { get; set; }
}

public class SalesOrder : SoftDeletableEntity
{
    public Guid SalesOrderId { get; set; } = Guid.NewGuid();
    public string OrderNumber { get; set; } = string.Empty;

    public Guid? QuoteId { get; set; }
    public Quote? Quote { get; set; }

    public Guid AccountId { get; set; }
    public Account? Account { get; set; }

    public Guid? ContactId { get; set; }
    public Contact? Contact { get; set; }

    public string Currency { get; set; } = "USD";
    public DateTime OrderDate { get; set; } = DateTime.UtcNow;
    public SalesOrderStatus Status { get; set; } = SalesOrderStatus.Draft;
    public decimal Subtotal { get; set; }
    public decimal Discount { get; set; }
    public decimal Tax { get; set; }
    public decimal TotalAmount { get; set; }
    public string? Notes { get; set; }

    public ICollection<SalesOrderDetail> SalesOrderDetails { get; set; } = new List<SalesOrderDetail>();
    public ICollection<Invoice> Invoices { get; set; } = new List<Invoice>();
}

public class SalesOrderDetail : AuditableEntity
{
    public Guid SalesOrderDetailId { get; set; } = Guid.NewGuid();

    public Guid SalesOrderId { get; set; }
    public SalesOrder? SalesOrder { get; set; }

    public Guid ProductId { get; set; }
    public Product? Product { get; set; }

    public string ProductNameSnapshot { get; set; } = string.Empty;
    public string ProductCodeSnapshot { get; set; } = string.Empty;
    public string UnitSnapshot { get; set; } = "Unit";
    public decimal Quantity { get; set; } = 1m;
    public decimal UnitPrice { get; set; }
    public decimal Discount { get; set; }
    public decimal Tax { get; set; }
    public decimal LineTotal { get; set; }
}

public class Invoice : SoftDeletableEntity
{
    public Guid InvoiceId { get; set; } = Guid.NewGuid();
    public string InvoiceNumber { get; set; } = string.Empty;

    public Guid SalesOrderId { get; set; }
    public SalesOrder? SalesOrder { get; set; }

    public Guid AccountId { get; set; }
    public Account? Account { get; set; }

    public Guid? ContactId { get; set; }
    public Contact? Contact { get; set; }

    public string Currency { get; set; } = "USD";
    public DateTime InvoiceDate { get; set; } = DateTime.UtcNow;
    public DateTime? DueDate { get; set; }
    public InvoiceStatus Status { get; set; } = InvoiceStatus.Draft;
    public decimal Subtotal { get; set; }
    public decimal Discount { get; set; }
    public decimal Tax { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal AmountPaid { get; set; }
    public decimal BalanceDue { get; set; }
    public string? Notes { get; set; }

    public ICollection<InvoiceDetail> InvoiceDetails { get; set; } = new List<InvoiceDetail>();
    public ICollection<InvoicePayment> Payments { get; set; } = new List<InvoicePayment>();
}

public class InvoiceDetail : AuditableEntity
{
    public Guid InvoiceDetailId { get; set; } = Guid.NewGuid();

    public Guid InvoiceId { get; set; }
    public Invoice? Invoice { get; set; }

    public Guid ProductId { get; set; }
    public Product? Product { get; set; }

    public string ProductNameSnapshot { get; set; } = string.Empty;
    public string ProductCodeSnapshot { get; set; } = string.Empty;
    public string UnitSnapshot { get; set; } = "Unit";
    public decimal Quantity { get; set; } = 1m;
    public decimal UnitPrice { get; set; }
    public decimal Discount { get; set; }
    public decimal Tax { get; set; }
    public decimal LineTotal { get; set; }
}

public class InvoicePayment : AuditableEntity
{
    public Guid InvoicePaymentId { get; set; } = Guid.NewGuid();

    public Guid InvoiceId { get; set; }
    public Invoice? Invoice { get; set; }

    public decimal Amount { get; set; }
    public DateTime PaymentDate { get; set; } = DateTime.UtcNow;
    public string PaymentMethod { get; set; } = "Bank Transfer";
    public string? ReferenceNumber { get; set; }
    public string? Notes { get; set; }
}
