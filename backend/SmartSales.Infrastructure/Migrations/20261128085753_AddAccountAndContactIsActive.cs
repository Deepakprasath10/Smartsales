using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartSales.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddAccountAndContactIsActive : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsActive",
                table: "contacts",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsActive",
                table: "accounts",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.CreateIndex(
                name: "IX_contacts_IsActive",
                table: "contacts",
                column: "IsActive");

            migrationBuilder.CreateIndex(
                name: "IX_accounts_Industry",
                table: "accounts",
                column: "Industry");

            migrationBuilder.CreateIndex(
                name: "IX_accounts_IsActive",
                table: "accounts",
                column: "IsActive");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_contacts_IsActive",
                table: "contacts");

            migrationBuilder.DropIndex(
                name: "IX_accounts_Industry",
                table: "accounts");

            migrationBuilder.DropIndex(
                name: "IX_accounts_IsActive",
                table: "accounts");

            migrationBuilder.DropColumn(
                name: "IsActive",
                table: "contacts");

            migrationBuilder.DropColumn(
                name: "IsActive",
                table: "accounts");
        }
    }
}
