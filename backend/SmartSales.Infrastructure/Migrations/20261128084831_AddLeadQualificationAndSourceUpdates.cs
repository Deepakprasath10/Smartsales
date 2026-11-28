using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SmartSales.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddLeadQualificationAndSourceUpdates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DisqualificationReason",
                table: "leads",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "QualifiedAccountId",
                table: "leads",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "QualifiedAt",
                table: "leads",
                type: "timestamptz",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "QualifiedContactId",
                table: "leads",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "QualifiedOpportunityId",
                table: "leads",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_leads_LeadSource",
                table: "leads",
                column: "LeadSource");

            migrationBuilder.CreateIndex(
                name: "IX_leads_Phone",
                table: "leads",
                column: "Phone");

            migrationBuilder.CreateIndex(
                name: "IX_leads_QualifiedAccountId",
                table: "leads",
                column: "QualifiedAccountId");

            migrationBuilder.CreateIndex(
                name: "IX_leads_QualifiedContactId",
                table: "leads",
                column: "QualifiedContactId");

            migrationBuilder.CreateIndex(
                name: "IX_leads_QualifiedOpportunityId",
                table: "leads",
                column: "QualifiedOpportunityId");

            migrationBuilder.CreateIndex(
                name: "IX_leads_Rating",
                table: "leads",
                column: "Rating");

            migrationBuilder.AddForeignKey(
                name: "FK_leads_accounts_QualifiedAccountId",
                table: "leads",
                column: "QualifiedAccountId",
                principalTable: "accounts",
                principalColumn: "AccountId",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_leads_contacts_QualifiedContactId",
                table: "leads",
                column: "QualifiedContactId",
                principalTable: "contacts",
                principalColumn: "ContactId",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_leads_opportunities_QualifiedOpportunityId",
                table: "leads",
                column: "QualifiedOpportunityId",
                principalTable: "opportunities",
                principalColumn: "OpportunityId",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.Sql("UPDATE leads SET \"LeadSource\" = 'Website' WHERE \"LeadSource\" = 'Web';");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_leads_accounts_QualifiedAccountId",
                table: "leads");

            migrationBuilder.DropForeignKey(
                name: "FK_leads_contacts_QualifiedContactId",
                table: "leads");

            migrationBuilder.DropForeignKey(
                name: "FK_leads_opportunities_QualifiedOpportunityId",
                table: "leads");

            migrationBuilder.DropIndex(
                name: "IX_leads_LeadSource",
                table: "leads");

            migrationBuilder.DropIndex(
                name: "IX_leads_Phone",
                table: "leads");

            migrationBuilder.DropIndex(
                name: "IX_leads_QualifiedAccountId",
                table: "leads");

            migrationBuilder.DropIndex(
                name: "IX_leads_QualifiedContactId",
                table: "leads");

            migrationBuilder.DropIndex(
                name: "IX_leads_QualifiedOpportunityId",
                table: "leads");

            migrationBuilder.DropIndex(
                name: "IX_leads_Rating",
                table: "leads");

            migrationBuilder.DropColumn(
                name: "DisqualificationReason",
                table: "leads");

            migrationBuilder.DropColumn(
                name: "QualifiedAccountId",
                table: "leads");

            migrationBuilder.DropColumn(
                name: "QualifiedAt",
                table: "leads");

            migrationBuilder.DropColumn(
                name: "QualifiedContactId",
                table: "leads");

            migrationBuilder.DropColumn(
                name: "QualifiedOpportunityId",
                table: "leads");
        }
    }
}
