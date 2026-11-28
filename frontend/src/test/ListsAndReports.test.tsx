import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../context/ToastContext';
import { LeadsListPage } from '../pages/LeadsListPage';
import { QuoteDetailPage } from '../pages/QuoteDetailPage';
import { ReportsPage } from '../pages/ReportsPage';
import { leadService } from '../services/leadService';
import { quoteService } from '../services/quoteService';
import { reportService } from '../services/reportService';

vi.mock('../services/leadService', () => ({
  leadService: {
    list: vi.fn(),
    summary: vi.fn(),
    remove: vi.fn(),
    checkDuplicates: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../services/reportService', () => ({
  reportService: {
    salesRevenue: vi.fn(),
    leads: vi.fn(),
    accounts: vi.fn(),
    contacts: vi.fn(),
    opportunities: vi.fn(),
    quotes: vi.fn(),
    invoices: vi.fn(),
    activities: vi.fn(),
    exportCsv: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('../services/quoteService', async () => {
  const actual = await vi.importActual<typeof import('../services/quoteService')>('../services/quoteService');
  return {
    ...actual,
    quoteService: {
      getById: vi.fn(),
      fetchPdfBlob: vi.fn(),
    },
  };
});

describe('Search, Filters, Pagination, CSV Export & PDF Preview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('supports search, status filtering, and pagination on LeadsListPage', async () => {
    vi.mocked(leadService.list).mockResolvedValue({
      items: [
        {
          leadId: 'l-1',
          firstName: 'Aarav',
          lastName: 'Mehta',
          fullName: 'Aarav Mehta',
          companyName: 'Apex Cloud',
          email: 'aarav@apexcloud.io',
          leadSource: 'Website',
          estimatedBudget: 18000,
          rating: 'Hot',
          status: 'New',
          createdAt: '2026-11-20T10:00:00Z',
          modifiedAt: '2026-11-20T10:00:00Z',
        },
      ],
      page: 1,
      pageSize: 10,
      totalCount: 25,
      totalPages: 3,
    });
    vi.mocked(leadService.summary).mockResolvedValue({
      totalLeads: 25,
      newCount: 10,
      contactedCount: 5,
      qualifiedCount: 8,
      disqualifiedCount: 2,
      totalEstimatedBudget: 150000,
    });

    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/leads']}>
          <LeadsListPage />
        </MemoryRouter>
      </ToastProvider>
    );

    expect(await screen.findByText('Aarav Mehta')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter by status'), 'Qualified');
    await waitFor(() => {
      expect(leadService.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'Qualified', page: 1 })
      );
    });

    await user.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(leadService.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 2 })
      );
    });
  });

  it('triggers CSV export on ReportsPage and PDF fetch on QuoteDetailPage', async () => {
    vi.mocked(reportService.salesRevenue).mockResolvedValue({
      wonRevenue: 15000,
      orderedRevenue: 12000,
      invoicedRevenue: 12000,
      cashCollected: 8000,
      outstandingInvoiceBalance: 4000,
      currentPeriodWonRevenue: 15000,
      previousPeriodWonRevenue: 10000,
      salesGrowthPercent: 50,
      monthlyBreakdown: [],
      accountBreakdown: {
        items: [],
        page: 1,
        pageSize: 15,
        totalCount: 0,
        totalPages: 0,
      },
    });

    const user = userEvent.setup();
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/reports']}>
          <ReportsPage />
        </MemoryRouter>
      </ToastProvider>
    );

    expect(await screen.findByRole('button', { name: /Export CSV/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Export CSV/i }));
    await waitFor(() => {
      expect(reportService.exportCsv).toHaveBeenCalledWith('sales-revenue', expect.any(Object));
    });

    cleanup();

    // Verify PDF download/preview on QuoteDetailPage
    const createObjectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-pdf-url');
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    vi.mocked(quoteService.getById).mockResolvedValue({
      quoteId: 'q-100',
      quoteNumber: 'QUO-2026-0100',
      opportunityId: 'opp-1',
      opportunityName: 'Apex Deal',
      accountId: 'acc-1',
      accountName: 'Apex Corp',
      currency: 'USD',
      quoteDate: '2026-11-20T00:00:00Z',
      status: 'Accepted',
      subtotal: 1000,
      lineDiscountsTotal: 0,
      quoteLevelDiscount: 0,
      discount: 0,
      tax: 100,
      lineTotalsSum: 1100,
      totalAmount: 1100,
      createdAt: '2026-11-20T00:00:00Z',
      modifiedAt: '2026-11-20T00:00:00Z',
      lines: [],
    });
    vi.mocked(quoteService.fetchPdfBlob).mockResolvedValueOnce(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/quotes/q-100']}>
          <Routes>
            <Route path="/quotes/:id" element={<QuoteDetailPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    );

    expect(await screen.findByText('QUO-2026-0100')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Preview PDF/i }));
    await waitFor(() => {
      expect(quoteService.fetchPdfBlob).toHaveBeenCalledWith('q-100');
    });
    await user.click(await screen.findByRole('button', { name: /Open \/ Print Tab/i }));
    expect(openSpy).toHaveBeenCalledWith('blob:mock-pdf-url', '_blank', 'noopener,noreferrer');

    createObjectUrlSpy.mockRestore();
    revokeObjectUrlSpy.mockRestore();
    openSpy.mockRestore();
  });
});
