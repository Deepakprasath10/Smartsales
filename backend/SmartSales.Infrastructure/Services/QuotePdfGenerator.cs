using System.Globalization;
using System.Text;
using SmartSales.Core.DTOs;

namespace SmartSales.Infrastructure.Services;

/// <summary>
/// Generates a standards-compliant PDF 1.4 printable quotation without external native/NuGet dependencies.
/// </summary>
internal static class QuotePdfGenerator
{
    public static byte[] BuildQuotePdf(QuoteDetailDto quote)
    {
        var content = new StringBuilder();
        decimal y = 760m;

        // Header banner
        AppendRect(content, 40m, 745m, 532m, 54m, "0.06 0.11 0.24");
        AppendText(content, 54m, 777m, "F2", 18, "1 1 1", "SMARTSALES CRM");
        AppendText(content, 54m, 759m, "F1", 9, "0.78 0.85 0.96", "OFFICIAL COMMERCIAL QUOTATION");
        AppendText(content, 405m, 777m, "F2", 14, "1 1 1", quote.QuoteNumber);
        AppendText(content, 405m, 759m, "F1", 9, "0.78 0.85 0.96", $"Status: {quote.Status}   |   {quote.Currency}");

        y = 716m;

        // Metadata blocks
        AppendText(content, 40m, y, "F2", 10, "0.10 0.14 0.22", "PREPARED FOR");
        AppendText(content, 320m, y, "F2", 10, "0.10 0.14 0.22", "QUOTE DETAILS");
        y -= 16m;

        AppendText(content, 40m, y, "F2", 10, "0.05 0.05 0.05", Truncate(quote.AccountName, 44));
        AppendText(content, 320m, y, "F1", 9.5m, "0.25 0.30 0.38", $"Quote Date:   {quote.QuoteDate.ToLocalTime():yyyy-MM-dd}");
        y -= 14m;

        var contactLine = string.IsNullOrWhiteSpace(quote.ContactName)
            ? "Contact: Not assigned"
            : $"Contact: {quote.ContactName}{(string.IsNullOrWhiteSpace(quote.ContactEmail) ? "" : $" ({quote.ContactEmail})")}";
        AppendText(content, 40m, y, "F1", 9.5m, "0.25 0.30 0.38", Truncate(contactLine, 50));
        AppendText(content, 320m, y, "F1", 9.5m, "0.25 0.30 0.38",
            $"Expiry Date:  {(quote.ExpiryDate.HasValue ? quote.ExpiryDate.Value.ToLocalTime().ToString("yyyy-MM-dd") : "No expiry")}");
        y -= 14m;

        AppendText(content, 40m, y, "F1", 9.5m, "0.25 0.30 0.38", Truncate($"Opportunity: {quote.OpportunityName}", 50));
        AppendText(content, 320m, y, "F1", 9.5m, "0.25 0.30 0.38",
            Truncate($"Price List:   {quote.PriceListName ?? "Custom / Default"} ({quote.Currency})", 44));
        y -= 24m;

        // Line items table header
        AppendRect(content, 40m, y - 5m, 532m, 20m, "0.94 0.96 0.98");
        AppendText(content, 46m, y, "F2", 8.5m, "0.20 0.25 0.35", "ITEM / SKU");
        AppendText(content, 240m, y, "F2", 8.5m, "0.20 0.25 0.35", "QTY");
        AppendText(content, 285m, y, "F2", 8.5m, "0.20 0.25 0.35", "UNIT PRICE");
        AppendText(content, 360m, y, "F2", 8.5m, "0.20 0.25 0.35", "DISCOUNT");
        AppendText(content, 430m, y, "F2", 8.5m, "0.20 0.25 0.35", "TAX");
        AppendText(content, 495m, y, "F2", 8.5m, "0.20 0.25 0.35", "LINE TOTAL");
        y -= 20m;

        var maxLines = Math.Min(quote.Lines.Count, 18);
        for (var i = 0; i < maxLines; i++)
        {
            var line = quote.Lines[i];
            if (i % 2 == 1)
                AppendRect(content, 40m, y - 6m, 532m, 20m, "0.985 0.99 0.995");

            var label = string.IsNullOrWhiteSpace(line.ProductCodeSnapshot)
                ? line.ProductNameSnapshot
                : $"[{line.ProductCodeSnapshot}] {line.ProductNameSnapshot}";

            AppendText(content, 46m, y, "F1", 8.5m, "0.10 0.12 0.18", Truncate(label, 35));
            AppendText(content, 240m, y, "F1", 8.5m, "0.10 0.12 0.18", line.Quantity.ToString("0.##", CultureInfo.InvariantCulture));
            AppendText(content, 285m, y, "F1", 8.5m, "0.10 0.12 0.18", FormatAmount(line.UnitPrice, quote.Currency));
            AppendText(content, 360m, y, "F1", 8.5m, "0.10 0.12 0.18", FormatAmount(line.Discount, quote.Currency));
            AppendText(content, 430m, y, "F1", 8.5m, "0.10 0.12 0.18", FormatAmount(line.Tax, quote.Currency));
            AppendText(content, 495m, y, "F2", 8.5m, "0.10 0.12 0.18", FormatAmount(line.LineTotal, quote.Currency));
            y -= 20m;
        }

        if (quote.Lines.Count > maxLines)
        {
            AppendText(content, 46m, y, "F1", 8.5m, "0.45 0.48 0.55",
                $"... plus {quote.Lines.Count - maxLines} additional line item(s)");
            y -= 18m;
        }

        y -= 10m;
        AppendLine(content, 330m, y + 8m, 572m, y + 8m);

        // Totals breakdown
        y -= 8m;
        AppendText(content, 340m, y, "F1", 9.5m, "0.30 0.35 0.42", "Lines Subtotal:");
        AppendText(content, 475m, y, "F1", 9.5m, "0.10 0.12 0.18", FormatAmount(quote.Subtotal, quote.Currency));
        y -= 15m;

        AppendText(content, 340m, y, "F1", 9.5m, "0.30 0.35 0.42", "Line Discounts:");
        AppendText(content, 475m, y, "F1", 9.5m, "0.10 0.12 0.18", $"-{FormatAmount(quote.LineDiscountsTotal, quote.Currency)}");
        y -= 15m;

        AppendText(content, 340m, y, "F1", 9.5m, "0.30 0.35 0.42", "Line Taxes:");
        AppendText(content, 475m, y, "F1", 9.5m, "0.10 0.12 0.18", $"+{FormatAmount(quote.Tax, quote.Currency)}");
        y -= 15m;

        AppendText(content, 340m, y, "F1", 9.5m, "0.30 0.35 0.42", "Quote-Level Discount:");
        AppendText(content, 475m, y, "F1", 9.5m, "0.10 0.12 0.18", $"-{FormatAmount(quote.QuoteLevelDiscount, quote.Currency)}");
        y -= 20m;

        AppendRect(content, 330m, y - 6m, 242m, 22m, "0.14 0.38 0.92");
        AppendText(content, 340m, y, "F2", 10.5m, "1 1 1", "QUOTE TOTAL:");
        AppendText(content, 475m, y, "F2", 10.5m, "1 1 1", FormatAmount(quote.TotalAmount, quote.Currency));
        y -= 28m;

        if (!string.IsNullOrWhiteSpace(quote.Notes) && y > 90m)
        {
            AppendText(content, 40m, y, "F2", 9.5m, "0.15 0.20 0.28", "Notes & Terms:");
            y -= 14m;
            foreach (var noteLine in WrapText(quote.Notes, 95).Take(4))
            {
                AppendText(content, 40m, y, "F1", 8.5m, "0.30 0.35 0.42", noteLine);
                y -= 12m;
            }
        }

        AppendText(content, 40m, 42m, "F1", 8, "0.50 0.55 0.62",
            "Calculation Method: Line-level tax; Quote Total = Sum(Line Subtotal - Line Discount + Line Tax) - Quote-Level Discount.");
        AppendText(content, 40m, 30m, "F1", 8, "0.50 0.55 0.62",
            $"Generated by SmartSales CRM on {DateTime.UtcNow:yyyy-MM-dd HH:mm} UTC");

        return AssemblePdfDocument(content.ToString());
    }

    private static void AppendRect(StringBuilder sb, decimal x, decimal y, decimal w, decimal h, string rgb)
    {
        sb.AppendFormat(CultureInfo.InvariantCulture, "{0} rg {1:0.##} {2:0.##} {3:0.##} {4:0.##} re f\n", rgb, x, y, w, h);
    }

    private static void AppendLine(StringBuilder sb, decimal x1, decimal y1, decimal x2, decimal y2)
    {
        sb.AppendFormat(CultureInfo.InvariantCulture, "0.80 0.83 0.88 RG 0.8 w {0:0.##} {1:0.##} m {2:0.##} {3:0.##} l S\n", x1, y1, x2, y2);
    }

    private static void AppendText(StringBuilder sb, decimal x, decimal y, string font, decimal size, string rgb, string text)
    {
        sb.AppendFormat(CultureInfo.InvariantCulture,
            "BT /{0} {1:0.##} Tf {2} rg {3:0.##} {4:0.##} Td ({5}) Tj ET\n",
            font, size, rgb, x, y, EscapePdfText(text));
    }

    private static string EscapePdfText(string input)
    {
        var sb = new StringBuilder(input.Length);
        foreach (var ch in input)
        {
            if (ch == '\\' || ch == '(' || ch == ')')
                sb.Append('\\').Append(ch);
            else if (ch >= 32 && ch <= 126)
                sb.Append(ch);
            else
                sb.Append(' ');
        }
        return sb.ToString();
    }

    private static string FormatAmount(decimal amount, string currency) =>
        $"{currency} {amount.ToString("N2", CultureInfo.InvariantCulture)}";

    private static string Truncate(string value, int maxLen) =>
        value.Length <= maxLen ? value : $"{value[..(maxLen - 3)]}...";

    private static IEnumerable<string> WrapText(string text, int maxChars)
    {
        var words = text.Replace("\r\n", " ").Replace("\n", " ").Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var current = new StringBuilder();
        foreach (var w in words)
        {
            if (current.Length + w.Length + 1 > maxChars && current.Length > 0)
            {
                yield return current.ToString();
                current.Clear();
            }
            if (current.Length > 0) current.Append(' ');
            current.Append(w);
        }
        if (current.Length > 0) yield return current.ToString();
    }

    private static byte[] AssemblePdfDocument(string pageStream)
    {
        var streamBytes = Encoding.ASCII.GetBytes(pageStream);
        var objects = new List<string>
        {
            "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
            "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
            "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
            "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
            "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
            $"6 0 obj\n<< /Length {streamBytes.Length} >>\nstream\n{pageStream}endstream\nendobj\n"
        };

        var pdf = new StringBuilder();
        pdf.Append("%PDF-1.4\n");

        var offsets = new List<int> { 0 };
        foreach (var obj in objects)
        {
            offsets.Add(Encoding.ASCII.GetByteCount(pdf.ToString()));
            pdf.Append(obj);
        }

        var xrefOffset = Encoding.ASCII.GetByteCount(pdf.ToString());
        pdf.Append($"xref\n0 {objects.Count + 1}\n");
        pdf.Append("0000000000 65535 f \n");
        for (var i = 1; i <= objects.Count; i++)
            pdf.AppendFormat(CultureInfo.InvariantCulture, "{0:D10} 00000 n \n", offsets[i]);

        pdf.Append($"trailer\n<< /Size {objects.Count + 1} /Root 1 0 R >>\n");
        pdf.Append($"startxref\n{xrefOffset}\n%%EOF\n");

        return Encoding.ASCII.GetBytes(pdf.ToString());
    }
}
