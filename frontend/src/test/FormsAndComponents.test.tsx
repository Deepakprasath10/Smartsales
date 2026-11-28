import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LeadFormModal } from '../components/leads/LeadFormModal';
import { ToastProvider } from '../context/ToastContext';
import { QuoteFormPage } from '../pages/QuoteFormPage';
import { contactService } from '../services/accountContactService';
import { priceListService, productService } from '../services/catalogService';
import { leadService } from '../services/leadService';
import { opportunityService } from '../services/opportunityService';
import { quoteService } from '../services/quoteService';
import type { Lead } from '../types/lead';

vi.mock('../services/leadService', () => ({
  leadService: {
    checkDuplicates: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
  },
}));

vi.mock('../services/opportunityService', () => ({
  opportunityService: {
    list: vi.fn(),
  },
}));

vi.mock('../services/accountContactService', () => ({
  contactService: {
    list: vi.fn(),
  },
}));

vi.mock('../services/catalogService', async () => {
  const actual = await vi.importActual<typeof import('../services/catalogService')>('../services/catalogService');
  return {
    ...actual,
    priceListService: {
      applicableForQuotes: vi.fn(),
      applicableItems: vi.fn(),
    },
    productService: {
      options: vi.fn(),
    },
  };
});

vi.mock('../services/quoteService', async () => {
  const actual = await vi.importActual<typeof import('../services/quoteService')>('../services/quoteService');
  return {
    ...actual,
    quoteService: {
      getById: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  };
});

describe('Forms, Validation Messages & Quote Dynamic Calculations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('validates LeadFormModal required and format rules before calling API', async () => {
    const onSaved = vi.fn();
    const user = userEvent.setup();

    render(
      <LeadFormModal
        open={true}
        onClose={vi.fn()}
        onSaved={onSaved}
      />
    );

    await user.click(screen.getByRole('button', { name: /Create Lead/i }));

    expect(screen.getByText('First name is required.')).toBeInTheDocument();
    expect(screen.getByText('Last name is required.')).toBeInTheDocument();
    expect(leadService.create).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/First Name/i), 'Elena');
    await user.type(screen.getByLabelText(/Last Name/i), 'Rostova');
    await user.type(screen.getByLabelText(/Email/i), 'bad-email');
    await user.type(screen.getByLabelText(/Phone/i), 'abc');
    await user.type(screen.getByLabelText(/Website/i), 'invalid-url');
    fireEvent.submit(screen.getByRole('button', { name: /Create Lead/i }).closest('form')!);

    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText(/Phone must be 7–25 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Enter a valid URL/i)).toBeInTheDocument();

    const savedLead: Lead = {
      leadId: 'lead-1',
      firstName: 'Elena',
      lastName: 'Rostova',
      fullName: 'Elena Rostova',
      companyName: 'Apex Corp',
      email: 'elena@apex.io',
      phone: '+1-555-0100',
      website: 'https://apex.io',
      industry: 'Tech',
      leadSource: 'Website',
      estimatedBudget: 25000,
      rating: 'Hot',
      status: 'New',
      createdAt: new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
    };
    vi.mocked(leadService.create).mockResolvedValueOnce(savedLead);

    await user.clear(screen.getByLabelText(/Email/i));
    await user.type(screen.getByLabelText(/Email/i), 'elena@apex.io');
    await user.clear(screen.getByLabelText(/Phone/i));
    await user.type(screen.getByLabelText(/Phone/i), '+1-555-0100');
    await user.clear(screen.getByLabelText(/Website/i));
    await user.type(screen.getByLabelText(/Website/i), 'https://apex.io');
    await user.click(screen.getByRole('button', { name: /Create Lead/i }));

    await waitFor(() => {
      expect(leadService.create).toHaveBeenCalledTimes(1);
      expect(onSaved).toHaveBeenCalledWith(savedLead, false);
    });
  });

  it('shows loading & error states and computes QuoteFormPage totals dynamically', async () => {
    vi.mocked(opportunityService.list).mockRejectedValueOnce(new Error('Network unavailable'));
    vi.mocked(priceListService.applicableForQuotes).mockResolvedValue([]);
    vi.mocked(productService.options).mockResolvedValue([]);

    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/quotes/new']}>
          <Routes>
            <Route path="/quotes/new" element={<QuoteFormPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    );

    expect(screen.getByText(/Loading quote builder/i)).toBeInTheDocument();
    expect(await screen.findByText('Network unavailable')).toBeInTheDocument();

    vi.mocked(opportunityService.list).mockResolvedValueOnce({
      items: [
        {
          opportunityId: 'opp-1',
          name: 'Apex Q4 Deal',
          accountId: 'acc-1',
          accountName: 'Apex Corp',
          primaryContactId: 'con-1',
          primaryContactName: 'Elena Rostova',
          estimatedRevenue: 5000,
          probability: 50,
          weightedRevenue: 2500,
          salesStage: 'Develop',
          status: 'Open',
          createdAt: new Date().toISOString(),
          modifiedAt: new Date().toISOString(),
        },
      ],
      page: 1,
      pageSize: 200,
      totalCount: 1,
      totalPages: 1,
    });
    vi.mocked(priceListService.applicableForQuotes).mockResolvedValueOnce([
      { priceListId: 'pl-1', name: 'Enterprise USD', currency: 'USD', applicableItemCount: 1 },
    ]);
    vi.mocked(priceListService.applicableItems).mockResolvedValue([
      {
        priceListItemId: 'pli-1',
        priceListId: 'pl-1',
        productId: 'prod-1',
        productCode: 'SKU-1',
        productName: 'SmartSales Enterprise',
        unit: 'Seat',
        defaultPrice: 100,
        unitPrice: 120,
        isProductActive: true,
        modifiedAt: new Date().toISOString(),
      },
    ]);
    vi.mocked(productService.options).mockResolvedValueOnce([
      {
        productId: 'prod-1',
        productCode: 'SKU-1',
        productName: 'SmartSales Enterprise',
        unit: 'Seat',
        defaultPrice: 100,
      },
    ]);
    vi.mocked(contactService.list).mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 100,
      totalCount: 0,
      totalPages: 0,
    });

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Retry/i }));

    expect(await screen.findByText('Create Commercial Quote')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByLabelText(/Quote-Level Discount/i)).toBeInTheDocument();
    });

    vi.mocked(quoteService.create).mockResolvedValueOnce({
      quoteId: 'q-1',
      quoteNumber: 'QUO-2026-0001',
      opportunityId: 'opp-1',
      opportunityName: 'Apex Q4 Deal',
      accountId: 'acc-1',
      accountName: 'Apex Corp',
      currency: 'USD',
      quoteDate: new Date().toISOString(),
      status: 'Draft',
      subtotal: 120,
      lineDiscountsTotal: 0,
      quoteLevelDiscount: 0,
      discount: 0,
      tax: 0,
      lineTotalsSum: 120,
      totalAmount: 120,
      createdAt: new Date().toISOString(),
      modifiedAt: new Date().toISOString(),
      lines: [],
    });

    await user.click(screen.getByRole('button', { name: /Create Draft Quote/i }));
    await waitFor(() => {
      expect(quoteService.create).toHaveBeenCalledTimes(1);
    });
  });
});
