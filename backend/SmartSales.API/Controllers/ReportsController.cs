using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SmartSales.Core.DTOs;
using SmartSales.Core.Interfaces;

namespace SmartSales.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ReportsController : ControllerBase
{
    private readonly IReportService _reportService;

    public ReportsController(IReportService reportService)
    {
        _reportService = reportService;
    }

    [HttpGet("dashboard")]
    [ProducesResponseType(typeof(DashboardMetricsDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<DashboardMetricsDto>> GetDashboard(
        [FromQuery] DateTime? fromDate,
        [FromQuery] DateTime? toDate,
        CancellationToken cancellationToken) =>
        Ok(await _reportService.GetDashboardAsync(fromDate, toDate, cancellationToken));

    [HttpGet("leads")]
    [ProducesResponseType(typeof(LeadReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<LeadReportDto>> GetLeads(
        [FromQuery] ReportFilterQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _reportService.GetLeadReportAsync(query, cancellationToken));

    [HttpGet("accounts")]
    [ProducesResponseType(typeof(AccountReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<AccountReportDto>> GetAccounts(
        [FromQuery] ReportFilterQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _reportService.GetAccountReportAsync(query, cancellationToken));

    [HttpGet("contacts")]
    [ProducesResponseType(typeof(ContactReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ContactReportDto>> GetContacts(
        [FromQuery] ReportFilterQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _reportService.GetContactReportAsync(query, cancellationToken));

    [HttpGet("opportunities")]
    [ProducesResponseType(typeof(OpportunityReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<OpportunityReportDto>> GetOpportunities(
        [FromQuery] ReportFilterQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _reportService.GetOpportunityReportAsync(query, cancellationToken));

    [HttpGet("sales-revenue")]
    [ProducesResponseType(typeof(SalesRevenueReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<SalesRevenueReportDto>> GetSalesRevenue(
        [FromQuery] ReportFilterQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _reportService.GetSalesRevenueReportAsync(query, cancellationToken));

    [HttpGet("quotes")]
    [ProducesResponseType(typeof(QuoteReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<QuoteReportDto>> GetQuotes(
        [FromQuery] ReportFilterQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _reportService.GetQuoteReportAsync(query, cancellationToken));

    [HttpGet("invoices")]
    [ProducesResponseType(typeof(InvoiceReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<InvoiceReportDto>> GetInvoices(
        [FromQuery] ReportFilterQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _reportService.GetInvoiceReportAsync(query, cancellationToken));

    [HttpGet("activities")]
    [ProducesResponseType(typeof(ActivityReportDto), StatusCodes.Status200OK)]
    public async Task<ActionResult<ActivityReportDto>> GetActivities(
        [FromQuery] ReportFilterQueryDto query,
        CancellationToken cancellationToken) =>
        Ok(await _reportService.GetActivityReportAsync(query, cancellationToken));

    [HttpGet("{reportType}/export")]
    [Produces("text/csv")]
    public async Task<IActionResult> ExportCsv(
        string reportType,
        [FromQuery] ReportFilterQueryDto query,
        CancellationToken cancellationToken)
    {
        var (bytes, fileName) = await _reportService.ExportCsvAsync(reportType, query, cancellationToken);
        return File(bytes, "text/csv; charset=utf-8", fileName);
    }
}
