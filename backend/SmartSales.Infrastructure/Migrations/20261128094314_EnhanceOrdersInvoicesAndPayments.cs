using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartSales.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class EnhanceOrdersInvoicesAndPayments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ContactId",
                table: "sales_orders",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Currency",
                table: "sales_orders",
                type: "character varying(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "USD");

            migrationBuilder.AddColumn<decimal>(
                name: "Discount",
                table: "sales_orders",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "Notes",
                table: "sales_orders",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Subtotal",
                table: "sales_orders",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "Tax",
                table: "sales_orders",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "ProductCodeSnapshot",
                table: "sales_order_details",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "UnitSnapshot",
                table: "sales_order_details",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "Unit");

            migrationBuilder.AddColumn<Guid>(
                name: "ContactId",
                table: "invoices",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Currency",
                table: "invoices",
                type: "character varying(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "USD");

            migrationBuilder.AddColumn<decimal>(
                name: "Discount",
                table: "invoices",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "Notes",
                table: "invoices",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "Discount",
                table: "invoice_details",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "ProductCodeSnapshot",
                table: "invoice_details",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "UnitSnapshot",
                table: "invoice_details",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "Unit");

            migrationBuilder.CreateTable(
                name: "invoice_payments",
                columns: table => new
                {
                    InvoicePaymentId = table.Column<Guid>(type: "uuid", nullable: false),
                    InvoiceId = table.Column<Guid>(type: "uuid", nullable: false),
                    Amount = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    PaymentDate = table.Column<DateTime>(type: "timestamptz", nullable: false),
                    PaymentMethod = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    ReferenceNumber = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: true),
                    Notes = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamptz", nullable: false),
                    ModifiedAt = table.Column<DateTime>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_invoice_payments", x => x.InvoicePaymentId);
                    table.CheckConstraint("ck_invoice_payments_amount_positive", "\"Amount\" > 0");
                    table.ForeignKey(
                        name: "FK_invoice_payments_invoices_InvoiceId",
                        column: x => x.InvoiceId,
                        principalTable: "invoices",
                        principalColumn: "InvoiceId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_sales_orders_ContactId",
                table: "sales_orders",
                column: "ContactId");

            migrationBuilder.AddCheckConstraint(
                name: "ck_sales_orders_discount_nonnegative",
                table: "sales_orders",
                sql: "\"Discount\" >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "ck_sales_orders_subtotal_nonnegative",
                table: "sales_orders",
                sql: "\"Subtotal\" >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "ck_sales_orders_tax_nonnegative",
                table: "sales_orders",
                sql: "\"Tax\" >= 0");

            migrationBuilder.CreateIndex(
                name: "IX_invoices_ContactId",
                table: "invoices",
                column: "ContactId");

            migrationBuilder.AddCheckConstraint(
                name: "ck_invoices_discount_nonnegative",
                table: "invoices",
                sql: "\"Discount\" >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "ck_invoice_details_discount_nonnegative",
                table: "invoice_details",
                sql: "\"Discount\" >= 0");

            migrationBuilder.CreateIndex(
                name: "IX_invoice_payments_InvoiceId",
                table: "invoice_payments",
                column: "InvoiceId");

            migrationBuilder.CreateIndex(
                name: "IX_invoice_payments_PaymentDate",
                table: "invoice_payments",
                column: "PaymentDate");

            migrationBuilder.AddForeignKey(
                name: "FK_invoices_contacts_ContactId",
                table: "invoices",
                column: "ContactId",
                principalTable: "contacts",
                principalColumn: "ContactId",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_sales_orders_contacts_ContactId",
                table: "sales_orders",
                column: "ContactId",
                principalTable: "contacts",
                principalColumn: "ContactId",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.Sql(@"
                UPDATE sales_orders SET ""Status"" = 'Draft' WHERE ""Status"" = 'New';
                UPDATE sales_orders SET ""Status"" = 'Confirmed' WHERE ""Status"" = 'Processing';
                UPDATE invoices SET ""Status"" = 'Issued' WHERE ""Status"" = 'Billed';

                UPDATE sales_order_details sod
                SET ""ProductCodeSnapshot"" = p.""ProductCode"",
                    ""UnitSnapshot"" = p.""Unit""
                FROM products p
                WHERE sod.""ProductId"" = p.""ProductId"" AND sod.""ProductCodeSnapshot"" = '';

                UPDATE invoice_details idet
                SET ""ProductCodeSnapshot"" = p.""ProductCode"",
                    ""UnitSnapshot"" = p.""Unit""
                FROM products p
                WHERE idet.""ProductId"" = p.""ProductId"" AND idet.""ProductCodeSnapshot"" = '';

                UPDATE sales_orders so
                SET ""Subtotal"" = agg.sub,
                    ""Discount"" = agg.disc,
                    ""Tax"" = agg.tax
                FROM (
                    SELECT ""SalesOrderId"",
                           COALESCE(SUM(ROUND(""Quantity"" * ""UnitPrice"", 2)), 0) AS sub,
                           COALESCE(SUM(""Discount""), 0) AS disc,
                           COALESCE(SUM(""Tax""), 0) AS tax
                    FROM sales_order_details
                    GROUP BY ""SalesOrderId""
                ) agg
                WHERE so.""SalesOrderId"" = agg.""SalesOrderId"" AND so.""Subtotal"" = 0;

                INSERT INTO invoice_payments (
                    ""InvoicePaymentId"",
                    ""InvoiceId"",
                    ""Amount"",
                    ""PaymentDate"",
                    ""PaymentMethod"",
                    ""ReferenceNumber"",
                    ""Notes"",
                    ""CreatedAt"",
                    ""ModifiedAt""
                )
                SELECT
                    gen_random_uuid(),
                    i.""InvoiceId"",
                    i.""AmountPaid"",
                    i.""ModifiedAt"",
                    'ACH Bank Transfer',
                    'INITIAL-PAYMENT',
                    'Backfilled payment record',
                    i.""ModifiedAt"",
                    i.""ModifiedAt""
                FROM invoices i
                WHERE i.""AmountPaid"" > 0
                  AND NOT EXISTS (
                      SELECT 1 FROM invoice_payments p WHERE p.""InvoiceId"" = i.""InvoiceId""
                  );
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_invoices_contacts_ContactId",
                table: "invoices");

            migrationBuilder.DropForeignKey(
                name: "FK_sales_orders_contacts_ContactId",
                table: "sales_orders");

            migrationBuilder.DropTable(
                name: "invoice_payments");

            migrationBuilder.DropIndex(
                name: "IX_sales_orders_ContactId",
                table: "sales_orders");

            migrationBuilder.DropCheckConstraint(
                name: "ck_sales_orders_discount_nonnegative",
                table: "sales_orders");

            migrationBuilder.DropCheckConstraint(
                name: "ck_sales_orders_subtotal_nonnegative",
                table: "sales_orders");

            migrationBuilder.DropCheckConstraint(
                name: "ck_sales_orders_tax_nonnegative",
                table: "sales_orders");

            migrationBuilder.DropIndex(
                name: "IX_invoices_ContactId",
                table: "invoices");

            migrationBuilder.DropCheckConstraint(
                name: "ck_invoices_discount_nonnegative",
                table: "invoices");

            migrationBuilder.DropCheckConstraint(
                name: "ck_invoice_details_discount_nonnegative",
                table: "invoice_details");

            migrationBuilder.DropColumn(
                name: "ContactId",
                table: "sales_orders");

            migrationBuilder.DropColumn(
                name: "Currency",
                table: "sales_orders");

            migrationBuilder.DropColumn(
                name: "Discount",
                table: "sales_orders");

            migrationBuilder.DropColumn(
                name: "Notes",
                table: "sales_orders");

            migrationBuilder.DropColumn(
                name: "Subtotal",
                table: "sales_orders");

            migrationBuilder.DropColumn(
                name: "Tax",
                table: "sales_orders");

            migrationBuilder.DropColumn(
                name: "ProductCodeSnapshot",
                table: "sales_order_details");

            migrationBuilder.DropColumn(
                name: "UnitSnapshot",
                table: "sales_order_details");

            migrationBuilder.DropColumn(
                name: "ContactId",
                table: "invoices");

            migrationBuilder.DropColumn(
                name: "Currency",
                table: "invoices");

            migrationBuilder.DropColumn(
                name: "Discount",
                table: "invoices");

            migrationBuilder.DropColumn(
                name: "Notes",
                table: "invoices");

            migrationBuilder.DropColumn(
                name: "Discount",
                table: "invoice_details");

            migrationBuilder.DropColumn(
                name: "ProductCodeSnapshot",
                table: "invoice_details");

            migrationBuilder.DropColumn(
                name: "UnitSnapshot",
                table: "invoice_details");
        }
    }
}
