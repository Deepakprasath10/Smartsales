import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AccountDetailPage } from './pages/AccountDetailPage';
import { AccountsListPage } from './pages/AccountsListPage';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { ContactDetailPage } from './pages/ContactDetailPage';
import { ContactsListPage } from './pages/ContactsListPage';
import { DashboardPage } from './pages/DashboardPage';
import { InvoiceDetailPage } from './pages/InvoiceDetailPage';
import { InvoicesListPage } from './pages/InvoicesListPage';
import { LeadDetailPage } from './pages/LeadDetailPage';
import { LeadsListPage } from './pages/LeadsListPage';
import { LoginPage } from './pages/LoginPage';
import { OpportunitiesListPage } from './pages/OpportunitiesListPage';
import { OpportunityDetailPage } from './pages/OpportunityDetailPage';
import { OrderDetailPage } from './pages/OrderDetailPage';
import { OrdersListPage } from './pages/OrdersListPage';
import { PriceListDetailPage } from './pages/PriceListDetailPage';
import { PriceListsPage } from './pages/PriceListsPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsListPage } from './pages/ProductsListPage';
import { QuoteDetailPage } from './pages/QuoteDetailPage';
import { QuoteFormPage } from './pages/QuoteFormPage';
import { QuotesListPage } from './pages/QuotesListPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/leads" element={<LeadsListPage />} />
                <Route path="/leads/:id" element={<LeadDetailPage />} />
                <Route path="/accounts" element={<AccountsListPage />} />
                <Route path="/accounts/:id" element={<AccountDetailPage />} />
                <Route path="/contacts" element={<ContactsListPage />} />
                <Route path="/contacts/:id" element={<ContactDetailPage />} />
                <Route path="/opportunities" element={<OpportunitiesListPage />} />
                <Route path="/opportunities/:id" element={<OpportunityDetailPage />} />
                <Route path="/activities" element={<ActivitiesPage />} />
                <Route path="/products" element={<ProductsListPage />} />
                <Route path="/products/:id" element={<ProductDetailPage />} />
                <Route path="/price-lists" element={<PriceListsPage />} />
                <Route path="/price-lists/:id" element={<PriceListDetailPage />} />
                <Route path="/quotes" element={<QuotesListPage />} />
                <Route path="/quotes/new" element={<QuoteFormPage />} />
                <Route path="/quotes/:id" element={<QuoteDetailPage />} />
                <Route path="/quotes/:id/edit" element={<QuoteFormPage />} />
                <Route path="/orders" element={<OrdersListPage />} />
                <Route path="/orders/:id" element={<OrderDetailPage />} />
                <Route path="/invoices" element={<InvoicesListPage />} />
                <Route path="/invoices/:id" element={<InvoiceDetailPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
