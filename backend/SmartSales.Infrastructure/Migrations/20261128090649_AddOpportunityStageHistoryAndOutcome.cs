using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartSales.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddOpportunityStageHistoryAndOutcome : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "ActualCloseDate",
                table: "opportunities",
                type: "timestamptz",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "ActualRevenue",
                table: "opportunities",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CloseReason",
                table: "opportunities",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "opportunity_stage_histories",
                columns: table => new
                {
                    OpportunityStageHistoryId = table.Column<Guid>(type: "uuid", nullable: false),
                    OpportunityId = table.Column<Guid>(type: "uuid", nullable: false),
                    FromStage = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    ToStage = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    FromStatus = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    ToStatus = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    Probability = table.Column<int>(type: "integer", nullable: false),
                    EstimatedRevenue = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    Reason = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    ChangedAt = table.Column<DateTime>(type: "timestamptz", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_opportunity_stage_histories", x => x.OpportunityStageHistoryId);
                    table.ForeignKey(
                        name: "FK_opportunity_stage_histories_opportunities_OpportunityId",
                        column: x => x.OpportunityId,
                        principalTable: "opportunities",
                        principalColumn: "OpportunityId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_opportunities_ExpectedCloseDate",
                table: "opportunities",
                column: "ExpectedCloseDate");

            migrationBuilder.AddCheckConstraint(
                name: "ck_opportunities_actual_revenue_nonnegative",
                table: "opportunities",
                sql: "\"ActualRevenue\" IS NULL OR \"ActualRevenue\" >= 0");

            migrationBuilder.CreateIndex(
                name: "IX_opportunity_stage_histories_ChangedAt",
                table: "opportunity_stage_histories",
                column: "ChangedAt");

            migrationBuilder.CreateIndex(
                name: "IX_opportunity_stage_histories_OpportunityId",
                table: "opportunity_stage_histories",
                column: "OpportunityId");

            migrationBuilder.Sql(@"
                INSERT INTO opportunity_stage_histories (
                    ""OpportunityStageHistoryId"",
                    ""OpportunityId"",
                    ""FromStage"",
                    ""ToStage"",
                    ""FromStatus"",
                    ""ToStatus"",
                    ""Probability"",
                    ""EstimatedRevenue"",
                    ""Reason"",
                    ""ChangedAt""
                )
                SELECT
                    gen_random_uuid(),
                    o.""OpportunityId"",
                    NULL,
                    o.""SalesStage"",
                    NULL,
                    o.""Status"",
                    o.""Probability"",
                    o.""EstimatedRevenue"",
                    'Initial pipeline record',
                    o.""CreatedAt""
                FROM opportunities o
                WHERE NOT EXISTS (
                    SELECT 1 FROM opportunity_stage_histories h WHERE h.""OpportunityId"" = o.""OpportunityId""
                );
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "opportunity_stage_histories");

            migrationBuilder.DropIndex(
                name: "IX_opportunities_ExpectedCloseDate",
                table: "opportunities");

            migrationBuilder.DropCheckConstraint(
                name: "ck_opportunities_actual_revenue_nonnegative",
                table: "opportunities");

            migrationBuilder.DropColumn(
                name: "ActualCloseDate",
                table: "opportunities");

            migrationBuilder.DropColumn(
                name: "ActualRevenue",
                table: "opportunities");

            migrationBuilder.DropColumn(
                name: "CloseReason",
                table: "opportunities");
        }
    }
}
