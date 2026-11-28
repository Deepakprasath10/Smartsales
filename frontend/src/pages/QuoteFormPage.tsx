import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import { extractApiError } from '../services/api';
import { contactService } from '../services/accountContactService';
import { formatMoney, priceListService, productService } from '../services/catalogService';
import { opportunityService } from '../services/opportunityService';
import { quoteService, roundMoney } from '../services/quoteService';
import { useToast } from '../context/ToastContext';
import type { Contact } from '../types/accountContact';
import type { ApplicablePriceList, PriceListItem, ProductOption } from '../types/catalog';
import type { OpportunitySummary } from '../types/opportunity';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { ErrorState, LoadingState } from '../components/ui/States';

interface DraftLineRow {
  localKey: string;
  productId: string;
  quantity: string;
  unitPrice: string;
  discount: string;
  tax: string;
}

function makeEmptyLine(products: ProductOption[], priceMap: Record<string, number>): DraftLineRow {
  const first = products[0];
  const defaultPrice = first ? priceMap[first.productId] ?? first.defaultPrice : 0;
  return {
    localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productId: first?.productId ?? '',
    quantity: '1',
    unitPrice: String(defaultPrice),
    discount: '0',
    tax: '0',
  };
}

export function QuoteFormPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();

  const [opportunities, setOpportunities] = useState<OpportunitySummary[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [applicablePriceLists, setApplicablePriceLists] = useState<ApplicablePriceList[]>([]);
  const [activeProducts, setActiveProducts] = useState<ProductOption[]>([]);
  const [priceListPriceMap, setPriceListPriceMap] = useState<Record<string, number>>({});

  const [opportunityId, setOpportunityId] = useState(searchParams.get('opportunityId') ?? '');
  const [accountId, setAccountId] = useState('');
  const [accountName, setAccountName] = useState('');
  const [contactId, setContactId] = useState('');
  const [priceListId, setPriceListId] = useState('');
  const [quoteDate, setQuoteDate] = useState(new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [quoteLevelDiscount, setQuoteLevelDiscount] = useState('0');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLineRow[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedPriceList = applicablePriceLists.find((p) => p.priceListId === priceListId);
  const currency = selectedPriceList?.currency ?? 'USD';

  const loadLookups = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [oppsRes, priceListsRes, productsRes] = await Promise.all([
        opportunityService.list({ pageSize: 200, sortBy: 'name', sortDirection: 'asc' }),
        priceListService.applicableForQuotes(),
        productService.options(),
      ]);
      setOpportunities(oppsRes.items);
      setApplicablePriceLists(priceListsRes);
      setActiveProducts(productsRes);

      if (id) {
        const existing = await quoteService.getById(id);
        if (existing.status !== 'Draft') {
          setError(`Quote ${existing.quoteNumber} has status ${existing.status}. Only Draft quotes can be edited.`);
          setLoading(false);
          return;
        }
        setOpportunityId(existing.opportunityId);
        setAccountId(existing.accountId);
        setAccountName(existing.accountName);
        setContactId(existing.contactId ?? '');
        setPriceListId(existing.priceListId ?? '');
        setQuoteDate(existing.quoteDate.slice(0, 10));
        setExpiryDate(existing.expiryDate ? existing.expiryDate.slice(0, 10) : '');
        setQuoteLevelDiscount(String(existing.quoteLevelDiscount));
        setNotes(existing.notes ?? '');
        setLines(
          existing.lines.map((l) => ({
            localKey: l.quoteDetailId,
            productId: l.productId,
            quantity: String(l.quantity),
            unitPrice: String(l.unitPrice),
            discount: String(l.discount),
            tax: String(l.tax),
          }))
        );
      } else {
        const paramOppId = searchParams.get('opportunityId');
        const initialOpp =
          (paramOppId ? oppsRes.items.find((o) => o.opportunityId === paramOppId) : null) ??
          oppsRes.items[0];
        if (initialOpp) {
          setOpportunityId(initialOpp.opportunityId);
          setAccountId(initialOpp.accountId);
          setAccountName(initialOpp.accountName);
          setContactId(initialOpp.primaryContactId ?? '');
        }
        const defaultListId = priceListsRes[0]?.priceListId ?? '';
        setPriceListId(defaultListId);
        setLines(productsRes.length > 0 ? [makeEmptyLine(productsRes, {})] : []);
      }
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [id, searchParams]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    if (!accountId) {
      setContacts([]);
      return;
    }
    contactService
      .list({ accountId, isActive: 'true', pageSize: 100, sortBy: 'name', sortDirection: 'asc' })
      .then((res) => setContacts(res.items))
      .catch(() => setContacts([]));
  }, [accountId]);

  useEffect(() => {
    if (!priceListId) {
      setPriceListPriceMap({});
      return;
    }
    priceListService
      .applicableItems(priceListId)
      .then((items: PriceListItem[]) => {
        const nextMap: Record<string, number> = {};
        for (const item of items) {
          nextMap[item.productId] = item.unitPrice;
        }
        setPriceListPriceMap(nextMap);
        if (!isEdit) {
          setLines((prev) =>
            prev.map((row) => {
              const prod = activeProducts.find((p) => p.productId === row.productId);
              if (!prod) return row;
              const resolved = nextMap[prod.productId] ?? prod.defaultPrice;
              return { ...row, unitPrice: String(resolved) };
            })
          );
        }
      })
      .catch(() => setPriceListPriceMap({}));
  }, [priceListId, isEdit, activeProducts]);

  const handleOpportunityChange = (nextOppId: string) => {
    setOpportunityId(nextOppId);
    const chosen = opportunities.find((o) => o.opportunityId === nextOppId);
    if (chosen) {
      setAccountId(chosen.accountId);
      setAccountName(chosen.accountName);
      setContactId(chosen.primaryContactId ?? '');
    } else {
      setAccountId('');
      setAccountName('');
      setContactId('');
    }
  };

  const updateLine = (localKey: string, patch: Partial<DraftLineRow>) => {
    setLines((prev) => prev.map((row) => (row.localKey === localKey ? { ...row, ...patch } : row)));
  };

  const handleLineProductChange = (localKey: string, nextProductId: string) => {
    const prod = activeProducts.find((p) => p.productId === nextProductId);
    const price = prod ? priceListPriceMap[prod.productId] ?? prod.defaultPrice : 0;
    updateLine(localKey, {
      productId: nextProductId,
      unitPrice: String(price),
    });
  };

  const computedLines = lines.map((row) => {
    const qty = Math.max(0, Number(row.quantity) || 0);
    const price = Math.max(0, Number(row.unitPrice) || 0);
    const disc = Math.max(0, Number(row.discount) || 0);
    const tax = Math.max(0, Number(row.tax) || 0);
    const lineSubtotal = roundMoney(qty * price);
    const lineTotal = roundMoney(lineSubtotal - disc + tax);
    return { ...row, qty, price, disc, tax, lineSubtotal, lineTotal };
  });

  const subtotal = roundMoney(computedLines.reduce((sum, l) => sum + l.lineSubtotal, 0));
  const lineDiscountsTotal = roundMoney(computedLines.reduce((sum, l) => sum + l.disc, 0));
  const taxTotal = roundMoney(computedLines.reduce((sum, l) => sum + l.tax, 0));
  const sumLineTotals = roundMoney(computedLines.reduce((sum, l) => sum + l.lineTotal, 0));
  const headerDiscount = Math.max(0, roundMoney(Number(quoteLevelDiscount) || 0));
  const quoteTotal = roundMoney(sumLineTotals - headerDiscount);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!opportunityId || !accountId) {
      setSubmitError('Please select an Opportunity (and its Account).');
      return;
    }
    if (lines.length === 0) {
      setSubmitError('Add at least one product line item to the quote.');
      return;
    }

    for (const line of computedLines) {
      if (!line.productId) {
        setSubmitError('Each line item must have a selected active product.');
        return;
      }
      if (line.qty <= 0) {
        setSubmitError('Every line item quantity must be greater than zero.');
        return;
      }
      if (line.disc > line.lineSubtotal) {
        setSubmitError('A line discount cannot exceed its line subtotal.');
        return;
      }
    }

    if (headerDiscount > roundMoney(subtotal - lineDiscountsTotal)) {
      setSubmitError('Quote-level discount cannot exceed net pre-tax subtotal.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        opportunityId,
        accountId,
        contactId: contactId || null,
        priceListId: priceListId || null,
        quoteDate: quoteDate ? new Date(`${quoteDate}T00:00:00Z`).toISOString() : null,
        expiryDate: expiryDate ? new Date(`${expiryDate}T00:00:00Z`).toISOString() : null,
        quoteLevelDiscount: headerDiscount,
        notes: notes.trim() || null,
        lines: computedLines.map((l) => ({
          productId: l.productId,
          quantity: l.qty,
          unitPrice: l.price,
          discount: l.disc,
          tax: l.tax,
        })),
      };

      const saved = id
        ? await quoteService.update(id, payload)
        : await quoteService.create(payload);

      toast.success(
        id ? 'Quote updated' : 'Quote created',
        `${saved.quoteNumber} saved with total ${formatMoney(saved.totalAmount, saved.currency)}.`
      );
      navigate(`/quotes/${saved.quoteId}`);
    } catch (err) {
      setSubmitError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Loading quote builder..." />;
  if (error) {
    return (
      <div className="space-y-4">
        <Link to="/quotes" className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Quotes
        </Link>
        <ErrorState title="Unable to open quote builder" message={error} onRetry={() => void loadLookups()} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <Link to={id ? `/quotes/${id}` : '/quotes'} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-600 mb-2">
          <ArrowLeft className="h-3.5 w-3.5" /> {id ? 'Back to Quote' : 'Back to Quotes'}
        </Link>

        <PageHeader
          breadcrumb="Sales / Quote Builder"
          title={isEdit ? 'Edit Draft Quote' : 'Create Commercial Quote'}
          description="Select an opportunity, active price list, and active products with consistent line-tax calculation."
        />
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {submitError && <ErrorState title="Could not save quote" message={submitError} />}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <Card className="lg:col-span-2">
            <CardHeader title="Quote Header & Associations" />
            <CardContent className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Opportunity" htmlFor="q-opp" required>
                  <SelectInput
                    id="q-opp"
                    required
                    value={opportunityId}
                    onChange={(e) => handleOpportunityChange(e.target.value)}
                  >
                    <option value="">Select an opportunity...</option>
                    {opportunities.map((opp) => (
                      <option key={opp.opportunityId} value={opp.opportunityId}>
                        {opp.name} ({opp.accountName})
                      </option>
                    ))}
                  </SelectInput>
                </FormField>

                <FormField label="Account" htmlFor="q-account">
                  <TextInput
                    id="q-account"
                    value={accountName || 'Select an opportunity'}
                    disabled
                  />
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Primary Contact" htmlFor="q-contact">
                  <SelectInput
                    id="q-contact"
                    value={contactId}
                    disabled={!accountId}
                    onChange={(e) => setContactId(e.target.value)}
                  >
                    <option value="">No contact assigned</option>
                    {contacts.map((c) => (
                      <option key={c.contactId} value={c.contactId}>
                        {c.fullName}{c.jobTitle ? ` (${c.jobTitle})` : ''}
                      </option>
                    ))}
                  </SelectInput>
                </FormField>

                <FormField
                  label="Price List (Active Only)"
                  htmlFor="q-pricelist"
                  hint="Sets quote currency and overrides default product unit prices."
                >
                  <SelectInput
                    id="q-pricelist"
                    value={priceListId}
                    onChange={(e) => setPriceListId(e.target.value)}
                  >
                    <option value="">Default Product Catalog (USD)</option>
                    {applicablePriceLists.map((pl) => (
                      <option key={pl.priceListId} value={pl.priceListId}>
                        {pl.name} ({pl.currency} · {pl.applicableItemCount} priced)
                      </option>
                    ))}
                  </SelectInput>
                </FormField>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField label="Quote Date" htmlFor="q-date" required>
                  <TextInput
                    id="q-date"
                    type="date"
                    required
                    value={quoteDate}
                    onChange={(e) => setQuoteDate(e.target.value)}
                  />
                </FormField>

                <FormField label="Expiry Date" htmlFor="q-expiry">
                  <TextInput
                    id="q-expiry"
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                  />
                </FormField>

                <FormField label={`Quote-Level Discount (${currency})`} htmlFor="q-header-disc">
                  <TextInput
                    id="q-header-disc"
                    type="number"
                    min="0"
                    step="0.01"
                    value={quoteLevelDiscount}
                    onChange={(e) => setQuoteLevelDiscount(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField label="Terms & Notes" htmlFor="q-notes">
                <TextAreaInput
                  id="q-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Payment terms, onboarding deliverables, or validity conditions..."
                />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader
              title="Calculation Summary"
              subtitle="Line-level tax · Zero double-counting"
            />
            <CardContent className="p-5 space-y-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Lines Subtotal</span>
                <span className="font-medium text-slate-900 tabular-nums">{formatMoney(subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Line Discounts</span>
                <span className="font-medium text-rose-700 tabular-nums">-{formatMoney(lineDiscountsTotal, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Line Taxes</span>
                <span className="font-medium text-slate-900 tabular-nums">+{formatMoney(taxTotal, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600 pt-2 border-t border-slate-100">
                <span>Sum of Line Totals</span>
                <span className="font-semibold text-slate-900 tabular-nums">{formatMoney(sumLineTotals, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Quote-Level Discount</span>
                <span className="font-medium text-rose-700 tabular-nums">-{formatMoney(headerDiscount, currency)}</span>
              </div>
              <div className="flex justify-between items-baseline pt-3 border-t border-slate-200">
                <span className="text-base font-bold text-slate-900">Quote Total</span>
                <span className="text-xl font-bold text-blue-700 tabular-nums">
                  {formatMoney(quoteTotal, currency)}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 pt-1">
                Formula: Line Total = (Qty × Price) - Line Discount + Line Tax; Quote Total = Sum(Line Totals) - Quote-Level Discount.
              </p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader
            title={`Product Line Items (${lines.length})`}
            subtitle="Only active products can be added. Unit prices automatically resolve from the selected price list."
            action={
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setLines((prev) => [...prev, makeEmptyLine(activeProducts, priceListPriceMap)])}
                disabled={activeProducts.length === 0}
              >
                <Plus className="h-3.5 w-3.5" /> Add Product Line
              </Button>
            }
          />
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase tracking-wider text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold min-w-[240px]">Product (Active)</th>
                    <th className="px-3 py-3 text-right font-semibold w-24">Qty</th>
                    <th className="px-3 py-3 text-right font-semibold w-32">Unit Price</th>
                    <th className="px-3 py-3 text-right font-semibold w-28">Discount</th>
                    <th className="px-3 py-3 text-right font-semibold w-28">Tax</th>
                    <th className="px-3 py-3 text-right font-semibold w-32">Line Subtotal</th>
                    <th className="px-3 py-3 text-right font-semibold w-32">Line Total</th>
                    <th className="px-3 py-3 text-right font-semibold w-14"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {computedLines.map((line) => (
                    <tr key={line.localKey} className="bg-white">
                      <td className="px-4 py-2.5">
                        <SelectInput
                          value={line.productId}
                          onChange={(e) => handleLineProductChange(line.localKey, e.target.value)}
                          className="py-1.5 text-xs"
                        >
                          <option value="">Select active product...</option>
                          {activeProducts.map((p) => {
                            const hasPlRate = priceListPriceMap[p.productId] !== undefined;
                            return (
                              <option key={p.productId} value={p.productId}>
                                [{p.productCode}] {p.productName} ({hasPlRate ? `List ${priceListPriceMap[p.productId]}` : `Default ${p.defaultPrice}`})
                              </option>
                            );
                          })}
                        </SelectInput>
                      </td>
                      <td className="px-3 py-2.5">
                        <TextInput
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={line.quantity}
                          onChange={(e) => updateLine(line.localKey, { quantity: e.target.value })}
                          className="py-1.5 text-xs text-right tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <TextInput
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.unitPrice}
                          onChange={(e) => updateLine(line.localKey, { unitPrice: e.target.value })}
                          className="py-1.5 text-xs text-right tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <TextInput
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.discount}
                          onChange={(e) => updateLine(line.localKey, { discount: e.target.value })}
                          className="py-1.5 text-xs text-right tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <TextInput
                          type="number"
                          min="0"
                          step="0.01"
                          value={line.tax}
                          onChange={(e) => updateLine(line.localKey, { tax: e.target.value })}
                          className="py-1.5 text-xs text-right tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs text-slate-600 tabular-nums">
                        {formatMoney(line.lineSubtotal, currency)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-xs font-bold text-slate-900 tabular-nums">
                        {formatMoney(line.lineTotal, currency)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setLines((prev) => prev.filter((r) => r.localKey !== line.localKey))}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                          title="Remove line"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3">
          <Button type="button" variant="secondary" onClick={() => navigate(id ? `/quotes/${id}` : '/quotes')}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving Quote...' : isEdit ? 'Save Quote Changes' : 'Create Draft Quote'}
          </Button>
        </div>
      </form>
    </div>
  );
}
