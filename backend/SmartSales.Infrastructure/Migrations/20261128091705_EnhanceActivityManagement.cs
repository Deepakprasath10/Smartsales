using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartSales.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class EnhanceActivityManagement : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "CompletedAt",
                table: "activities",
                type: "timestamptz",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Priority",
                table: "activities",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "Normal");

            migrationBuilder.CreateIndex(
                name: "IX_activities_Priority",
                table: "activities",
                column: "Priority");

            migrationBuilder.Sql(@"
                UPDATE activities SET ""ActivityType"" = 'PhoneCall' WHERE ""ActivityType"" = 'Call';
                UPDATE activities SET ""ActivityType"" = 'Appointment' WHERE ""ActivityType"" = 'Meeting';
                UPDATE activities SET ""ActivityType"" = 'Task' WHERE ""ActivityType"" = 'Note';
                UPDATE activities SET ""CompletedAt"" = ""ModifiedAt"" WHERE ""Status"" = 'Completed' AND ""CompletedAt"" IS NULL;
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_activities_Priority",
                table: "activities");

            migrationBuilder.DropColumn(
                name: "CompletedAt",
                table: "activities");

            migrationBuilder.DropColumn(
                name: "Priority",
                table: "activities");
        }
    }
}
