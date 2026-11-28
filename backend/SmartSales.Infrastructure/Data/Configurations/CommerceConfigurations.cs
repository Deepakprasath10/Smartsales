using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SmartSales.Core.Entities;

namespace SmartSales.Infrastructure.Data.Configurations;

public class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("products", t =>
        {
            t.HasCheckConstraint("ck_products_default_price_nonnegative", "\"DefaultPrice\" >= 0");
        });

        builder.HasKey(x => x.ProductId);
        builder.Property(x => x.ProductId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.ProductName).HasMaxLength(200).IsRequired();
        builder.Property(x => x.ProductCode).HasMaxLength(50).IsRequired();
        builder.Property(x => x.Description).HasMaxLength(1000);
        builder.Property(x => x.Unit).HasMaxLength(50).IsRequired();
        builder.Property(x => x.DefaultPrice).HasPrecision(18, 2);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DeletedAt).HasColumnType("timestamptz");

        builder.HasIndex(x => x.ProductCode).IsUnique();
        builder.HasIndex(x => x.IsActive);
        builder.HasIndex(x => x.IsDeleted);
        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}

public class PriceListConfiguration : IEntityTypeConfiguration<PriceList>
{
    public void Configure(EntityTypeBuilder<PriceList> builder)
    {
        builder.ToTable("price_lists");
        builder.HasKey(x => x.PriceListId);
        builder.Property(x => x.PriceListId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.Name).HasMaxLength(150).IsRequired();
        builder.Property(x => x.Currency).HasMaxLength(10).IsRequired();
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DeletedAt).HasColumnType("timestamptz");

        builder.HasIndex(x => x.Name).IsUnique();
        builder.HasIndex(x => x.IsDeleted);
        builder.HasQueryFilter(x => !x.IsDeleted);
    }
}

public class PriceListItemConfiguration : IEntityTypeConfiguration<PriceListItem>
{
    public void Configure(EntityTypeBuilder<PriceListItem> builder)
    {
        builder.ToTable("price_list_items", t =>
        {
            t.HasCheckConstraint("ck_price_list_items_unit_price_nonnegative", "\"UnitPrice\" >= 0");
        });

        builder.HasKey(x => x.PriceListItemId);
        builder.Property(x => x.PriceListItemId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.PriceListId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.ProductId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.UnitPrice).HasPrecision(18, 2);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => new { x.PriceListId, x.ProductId }).IsUnique();
        builder.HasQueryFilter(x => !x.PriceList!.IsDeleted && !x.Product!.IsDeleted);

        builder.HasOne(x => x.PriceList)
            .WithMany(p => p.Items)
            .HasForeignKey(x => x.PriceListId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Product)
            .WithMany(p => p.PriceListItems)
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class QuoteConfiguration : IEntityTypeConfiguration<Quote>
{
    public void Configure(EntityTypeBuilder<Quote> builder)
    {
        builder.ToTable("quotes", t =>
        {
            t.HasCheckConstraint("ck_quotes_subtotal_nonnegative", "\"Subtotal\" >= 0");
            t.HasCheckConstraint("ck_quotes_header_discount_nonnegative", "\"QuoteLevelDiscount\" >= 0");
            t.HasCheckConstraint("ck_quotes_discount_nonnegative", "\"Discount\" >= 0");
            t.HasCheckConstraint("ck_quotes_tax_nonnegative", "\"Tax\" >= 0");
            t.HasCheckConstraint("ck_quotes_total_nonnegative", "\"TotalAmount\" >= 0");
        });

        builder.HasKey(x => x.QuoteId);
        builder.Property(x => x.QuoteId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.QuoteNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.OpportunityId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.AccountId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.ContactId).HasColumnType("uuid");
        builder.Property(x => x.PriceListId).HasColumnType("uuid");
        builder.Property(x => x.QuoteDate).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ExpiryDate).HasColumnType("timestamptz");
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.Subtotal).HasPrecision(18, 2);
        builder.Property(x => x.QuoteLevelDiscount).HasPrecision(18, 2).HasDefaultValue(0m);
        builder.Property(x => x.Discount).HasPrecision(18, 2);
        builder.Property(x => x.Tax).HasPrecision(18, 2);
        builder.Property(x => x.TotalAmount).HasPrecision(18, 2);
        builder.Property(x => x.Notes).HasMaxLength(2000);
        builder.Property(x => x.RejectionReason).HasMaxLength(500);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DeletedAt).HasColumnType("timestamptz");

        builder.HasIndex(x => x.QuoteNumber).IsUnique();
        builder.HasIndex(x => x.OpportunityId);
        builder.HasIndex(x => x.AccountId);
        builder.HasIndex(x => x.ContactId);
        builder.HasIndex(x => x.Status);
        builder.HasIndex(x => x.IsDeleted);
        builder.HasQueryFilter(x => !x.IsDeleted);

        builder.HasOne(x => x.Opportunity)
            .WithMany(o => o.Quotes)
            .HasForeignKey(x => x.OpportunityId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Account)
            .WithMany(a => a.Quotes)
            .HasForeignKey(x => x.AccountId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Contact)
            .WithMany()
            .HasForeignKey(x => x.ContactId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(x => x.PriceList)
            .WithMany()
            .HasForeignKey(x => x.PriceListId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public class QuoteDetailConfiguration : IEntityTypeConfiguration<QuoteDetail>
{
    public void Configure(EntityTypeBuilder<QuoteDetail> builder)
    {
        builder.ToTable("quote_details", t =>
        {
            t.HasCheckConstraint("ck_quote_details_qty_positive", "\"Quantity\" > 0");
            t.HasCheckConstraint("ck_quote_details_price_nonnegative", "\"UnitPrice\" >= 0");
            t.HasCheckConstraint("ck_quote_details_discount_nonnegative", "\"Discount\" >= 0");
            t.HasCheckConstraint("ck_quote_details_tax_nonnegative", "\"Tax\" >= 0");
            t.HasCheckConstraint("ck_quote_details_total_nonnegative", "\"LineTotal\" >= 0");
        });

        builder.HasKey(x => x.QuoteDetailId);
        builder.Property(x => x.QuoteDetailId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.QuoteId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.ProductId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.ProductNameSnapshot).HasMaxLength(200).IsRequired();
        builder.Property(x => x.ProductCodeSnapshot).HasMaxLength(50).HasDefaultValue(string.Empty).IsRequired();
        builder.Property(x => x.UnitSnapshot).HasMaxLength(50).HasDefaultValue("Unit").IsRequired();
        builder.Property(x => x.Quantity).HasPrecision(18, 4);
        builder.Property(x => x.UnitPrice).HasPrecision(18, 2);
        builder.Property(x => x.Discount).HasPrecision(18, 2);
        builder.Property(x => x.Tax).HasPrecision(18, 2);
        builder.Property(x => x.LineTotal).HasPrecision(18, 2);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.QuoteId);
        builder.HasQueryFilter(x => !x.Quote!.IsDeleted && !x.Product!.IsDeleted);

        builder.HasOne(x => x.Quote)
            .WithMany(q => q.QuoteDetails)
            .HasForeignKey(x => x.QuoteId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Product)
            .WithMany()
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class SalesOrderConfiguration : IEntityTypeConfiguration<SalesOrder>
{
    public void Configure(EntityTypeBuilder<SalesOrder> builder)
    {
        builder.ToTable("sales_orders", t =>
        {
            t.HasCheckConstraint("ck_sales_orders_subtotal_nonnegative", "\"Subtotal\" >= 0");
            t.HasCheckConstraint("ck_sales_orders_discount_nonnegative", "\"Discount\" >= 0");
            t.HasCheckConstraint("ck_sales_orders_tax_nonnegative", "\"Tax\" >= 0");
            t.HasCheckConstraint("ck_sales_orders_total_nonnegative", "\"TotalAmount\" >= 0");
        });

        builder.HasKey(x => x.SalesOrderId);
        builder.Property(x => x.SalesOrderId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.OrderNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.QuoteId).HasColumnType("uuid");
        builder.Property(x => x.AccountId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.ContactId).HasColumnType("uuid");
        builder.Property(x => x.Currency).HasMaxLength(10).HasDefaultValue("USD").IsRequired();
        builder.Property(x => x.OrderDate).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.Subtotal).HasPrecision(18, 2).HasDefaultValue(0m);
        builder.Property(x => x.Discount).HasPrecision(18, 2).HasDefaultValue(0m);
        builder.Property(x => x.Tax).HasPrecision(18, 2).HasDefaultValue(0m);
        builder.Property(x => x.TotalAmount).HasPrecision(18, 2);
        builder.Property(x => x.Notes).HasMaxLength(2000);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DeletedAt).HasColumnType("timestamptz");

        builder.HasIndex(x => x.OrderNumber).IsUnique();
        builder.HasIndex(x => x.QuoteId);
        builder.HasIndex(x => x.AccountId);
        builder.HasIndex(x => x.ContactId);
        builder.HasIndex(x => x.Status);
        builder.HasIndex(x => x.IsDeleted);
        builder.HasQueryFilter(x => !x.IsDeleted);

        builder.HasOne(x => x.Quote)
            .WithMany(q => q.SalesOrders)
            .HasForeignKey(x => x.QuoteId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.HasOne(x => x.Account)
            .WithMany(a => a.SalesOrders)
            .HasForeignKey(x => x.AccountId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Contact)
            .WithMany()
            .HasForeignKey(x => x.ContactId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public class SalesOrderDetailConfiguration : IEntityTypeConfiguration<SalesOrderDetail>
{
    public void Configure(EntityTypeBuilder<SalesOrderDetail> builder)
    {
        builder.ToTable("sales_order_details", t =>
        {
            t.HasCheckConstraint("ck_sales_order_details_qty_positive", "\"Quantity\" > 0");
            t.HasCheckConstraint("ck_sales_order_details_price_nonnegative", "\"UnitPrice\" >= 0");
            t.HasCheckConstraint("ck_sales_order_details_discount_nonnegative", "\"Discount\" >= 0");
            t.HasCheckConstraint("ck_sales_order_details_tax_nonnegative", "\"Tax\" >= 0");
            t.HasCheckConstraint("ck_sales_order_details_total_nonnegative", "\"LineTotal\" >= 0");
        });

        builder.HasKey(x => x.SalesOrderDetailId);
        builder.Property(x => x.SalesOrderDetailId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.SalesOrderId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.ProductId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.ProductNameSnapshot).HasMaxLength(200).IsRequired();
        builder.Property(x => x.ProductCodeSnapshot).HasMaxLength(50).HasDefaultValue(string.Empty).IsRequired();
        builder.Property(x => x.UnitSnapshot).HasMaxLength(50).HasDefaultValue("Unit").IsRequired();
        builder.Property(x => x.Quantity).HasPrecision(18, 4);
        builder.Property(x => x.UnitPrice).HasPrecision(18, 2);
        builder.Property(x => x.Discount).HasPrecision(18, 2);
        builder.Property(x => x.Tax).HasPrecision(18, 2);
        builder.Property(x => x.LineTotal).HasPrecision(18, 2);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.SalesOrderId);
        builder.HasQueryFilter(x => !x.SalesOrder!.IsDeleted && !x.Product!.IsDeleted);

        builder.HasOne(x => x.SalesOrder)
            .WithMany(o => o.SalesOrderDetails)
            .HasForeignKey(x => x.SalesOrderId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Product)
            .WithMany()
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class InvoiceConfiguration : IEntityTypeConfiguration<Invoice>
{
    public void Configure(EntityTypeBuilder<Invoice> builder)
    {
        builder.ToTable("invoices", t =>
        {
            t.HasCheckConstraint("ck_invoices_subtotal_nonnegative", "\"Subtotal\" >= 0");
            t.HasCheckConstraint("ck_invoices_discount_nonnegative", "\"Discount\" >= 0");
            t.HasCheckConstraint("ck_invoices_tax_nonnegative", "\"Tax\" >= 0");
            t.HasCheckConstraint("ck_invoices_total_nonnegative", "\"TotalAmount\" >= 0");
            t.HasCheckConstraint("ck_invoices_paid_nonnegative", "\"AmountPaid\" >= 0");
            t.HasCheckConstraint("ck_invoices_balance_nonnegative", "\"BalanceDue\" >= 0");
        });

        builder.HasKey(x => x.InvoiceId);
        builder.Property(x => x.InvoiceId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.InvoiceNumber).HasMaxLength(50).IsRequired();
        builder.Property(x => x.SalesOrderId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.AccountId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.ContactId).HasColumnType("uuid");
        builder.Property(x => x.Currency).HasMaxLength(10).HasDefaultValue("USD").IsRequired();
        builder.Property(x => x.InvoiceDate).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DueDate).HasColumnType("timestamptz");
        builder.Property(x => x.Status).HasConversion<string>().HasMaxLength(50).IsRequired();
        builder.Property(x => x.Subtotal).HasPrecision(18, 2);
        builder.Property(x => x.Discount).HasPrecision(18, 2).HasDefaultValue(0m);
        builder.Property(x => x.Tax).HasPrecision(18, 2);
        builder.Property(x => x.TotalAmount).HasPrecision(18, 2);
        builder.Property(x => x.AmountPaid).HasPrecision(18, 2);
        builder.Property(x => x.BalanceDue).HasPrecision(18, 2);
        builder.Property(x => x.Notes).HasMaxLength(2000);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.DeletedAt).HasColumnType("timestamptz");

        builder.HasIndex(x => x.InvoiceNumber).IsUnique();
        builder.HasIndex(x => x.SalesOrderId);
        builder.HasIndex(x => x.AccountId);
        builder.HasIndex(x => x.ContactId);
        builder.HasIndex(x => x.Status);
        builder.HasIndex(x => x.DueDate);
        builder.HasIndex(x => x.IsDeleted);
        builder.HasQueryFilter(x => !x.IsDeleted);

        builder.HasOne(x => x.SalesOrder)
            .WithMany(o => o.Invoices)
            .HasForeignKey(x => x.SalesOrderId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Account)
            .WithMany(a => a.Invoices)
            .HasForeignKey(x => x.AccountId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Contact)
            .WithMany()
            .HasForeignKey(x => x.ContactId)
            .OnDelete(DeleteBehavior.SetNull);
    }
}

public class InvoiceDetailConfiguration : IEntityTypeConfiguration<InvoiceDetail>
{
    public void Configure(EntityTypeBuilder<InvoiceDetail> builder)
    {
        builder.ToTable("invoice_details", t =>
        {
            t.HasCheckConstraint("ck_invoice_details_qty_positive", "\"Quantity\" > 0");
            t.HasCheckConstraint("ck_invoice_details_price_nonnegative", "\"UnitPrice\" >= 0");
            t.HasCheckConstraint("ck_invoice_details_discount_nonnegative", "\"Discount\" >= 0");
            t.HasCheckConstraint("ck_invoice_details_tax_nonnegative", "\"Tax\" >= 0");
            t.HasCheckConstraint("ck_invoice_details_total_nonnegative", "\"LineTotal\" >= 0");
        });

        builder.HasKey(x => x.InvoiceDetailId);
        builder.Property(x => x.InvoiceDetailId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.InvoiceId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.ProductId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.ProductNameSnapshot).HasMaxLength(200).IsRequired();
        builder.Property(x => x.ProductCodeSnapshot).HasMaxLength(50).HasDefaultValue(string.Empty).IsRequired();
        builder.Property(x => x.UnitSnapshot).HasMaxLength(50).HasDefaultValue("Unit").IsRequired();
        builder.Property(x => x.Quantity).HasPrecision(18, 4);
        builder.Property(x => x.UnitPrice).HasPrecision(18, 2);
        builder.Property(x => x.Discount).HasPrecision(18, 2).HasDefaultValue(0m);
        builder.Property(x => x.Tax).HasPrecision(18, 2);
        builder.Property(x => x.LineTotal).HasPrecision(18, 2);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.InvoiceId);
        builder.HasQueryFilter(x => !x.Invoice!.IsDeleted && !x.Product!.IsDeleted);

        builder.HasOne(x => x.Invoice)
            .WithMany(i => i.InvoiceDetails)
            .HasForeignKey(x => x.InvoiceId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Product)
            .WithMany()
            .HasForeignKey(x => x.ProductId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

public class InvoicePaymentConfiguration : IEntityTypeConfiguration<InvoicePayment>
{
    public void Configure(EntityTypeBuilder<InvoicePayment> builder)
    {
        builder.ToTable("invoice_payments", t =>
        {
            t.HasCheckConstraint("ck_invoice_payments_amount_positive", "\"Amount\" > 0");
        });

        builder.HasKey(x => x.InvoicePaymentId);
        builder.Property(x => x.InvoicePaymentId).HasColumnType("uuid").ValueGeneratedNever();
        builder.Property(x => x.InvoiceId).HasColumnType("uuid").IsRequired();
        builder.Property(x => x.Amount).HasPrecision(18, 2);
        builder.Property(x => x.PaymentDate).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.PaymentMethod).HasMaxLength(60).IsRequired();
        builder.Property(x => x.ReferenceNumber).HasMaxLength(120);
        builder.Property(x => x.Notes).HasMaxLength(500);
        builder.Property(x => x.CreatedAt).HasColumnType("timestamptz").IsRequired();
        builder.Property(x => x.ModifiedAt).HasColumnType("timestamptz").IsRequired();

        builder.HasIndex(x => x.InvoiceId);
        builder.HasIndex(x => x.PaymentDate);
        builder.HasQueryFilter(x => !x.Invoice!.IsDeleted);

        builder.HasOne(x => x.Invoice)
            .WithMany(i => i.Payments)
            .HasForeignKey(x => x.InvoiceId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
