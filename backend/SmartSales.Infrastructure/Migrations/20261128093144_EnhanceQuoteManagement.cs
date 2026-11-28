using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartSales.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class EnhanceQuoteManagement : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ContactId",
                table: "quotes",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Notes",
                table: "quotes",
                type: "character varying(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "QuoteLevelDiscount",
                table: "quotes",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "RejectionReason",
                table: "quotes",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ProductCodeSnapshot",
                table: "quote_details",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "UnitSnapshot",
                table: "quote_details",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "Unit");

            migrationBuilder.CreateIndex(
                name: "IX_quotes_ContactId",
                table: "quotes",
                column: "ContactId");

            migrationBuilder.AddCheckConstraint(
                name: "ck_quotes_header_discount_nonnegative",
                table: "quotes",
                sql: "\"QuoteLevelDiscount\" >= 0");

            migrationBuilder.AddForeignKey(
                name: "FK_quotes_contacts_ContactId",
                table: "quotes",
                column: "ContactId",
                principalTable: "contacts",
                principalColumn: "ContactId",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.Sql(@"
                UPDATE quotes SET ""Status"" = 'Accepted' WHERE ""Status"" = 'Won';
                UPDATE quotes SET ""Status"" = 'Cancelled' WHERE ""Status"" = 'Closed';
                UPDATE quotes q
                SET ""ContactId"" = o.""PrimaryContactId""
                FROM opportunities o
                WHERE q.""OpportunityId"" = o.""OpportunityId"" AND q.""ContactId"" IS NULL;

                UPDATE quote_details qd
                SET ""ProductCodeSnapshot"" = p.""ProductCode"",
                    ""UnitSnapshot"" = p.""Unit""
                FROM products p
                WHERE qd.""ProductId"" = p.""ProductId"" AND qd.""ProductCodeSnapshot"" = '';
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_quotes_contacts_ContactId",
                table: "quotes");

            migrationBuilder.DropIndex(
                name: "IX_quotes_ContactId",
                table: "quotes");

            migrationBuilder.DropCheckConstraint(
                name: "ck_quotes_header_discount_nonnegative",
                table: "quotes");

            migrationBuilder.DropColumn(
                name: "ContactId",
                table: "quotes");

            migrationBuilder.DropColumn(
                name: "Notes",
                table: "quotes");

            migrationBuilder.DropColumn(
                name: "QuoteLevelDiscount",
                table: "quotes");

            migrationBuilder.DropColumn(
                name: "RejectionReason",
                table: "quotes");

            migrationBuilder.DropColumn(
                name: "ProductCodeSnapshot",
                table: "quote_details");

            migrationBuilder.DropColumn(
                name: "UnitSnapshot",
                table: "quote_details");
        }
    }
}
