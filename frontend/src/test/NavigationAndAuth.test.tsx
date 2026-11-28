import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppLayout } from '../components/layout/AppLayout';
import { ProtectedRoute } from '../components/layout/ProtectedRoute';
import { Sidebar } from '../components/layout/Sidebar';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { LoginPage } from '../pages/LoginPage';
import { authService } from '../services/api';

vi.mock('../services/api', async () => {
  const actual = await vi.importActual<typeof import('../services/api')>('../services/api');
  return {
    ...actual,
    authService: {
      login: vi.fn(),
      me: vi.fn(),
      changePassword: vi.fn(),
      logout: vi.fn(),
    },
  };
});

describe('Navigation links, Fixed Sidebar Shell & Protected Routes', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  it('renders all 13 navigation links inside a stationary desktop sidebar', () => {
    render(
      <MemoryRouter initialEntries={['/leads']}>
        <Sidebar mobileOpen={false} onClose={vi.fn()} />
      </MemoryRouter>
    );

    const expectedRoutes: Array<[string, string]> = [
      ['Dashboard', '/'],
      ['Activities', '/activities'],
      ['Leads', '/leads'],
      ['Accounts', '/accounts'],
      ['Contacts', '/contacts'],
      ['Opportunities', '/opportunities'],
      ['Quotes', '/quotes'],
      ['Orders', '/orders'],
      ['Invoices', '/invoices'],
      ['Products', '/products'],
      ['Price Lists', '/price-lists'],
      ['Reports', '/reports'],
      ['Settings', '/settings'],
    ];

    for (const [label, href] of expectedRoutes) {
      const link = screen.getByRole('link', { name: label });
      expect(link).toHaveAttribute('href', href);
    }

    const aside = screen.getByRole('complementary');
    expect(aside).toHaveClass('h-full');
  });

  it('redirects unauthenticated users from protected routes to /login', async () => {
    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/leads']}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/leads" element={<div>Protected Leads Content</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    expect(await screen.findByText('Sign in to SmartSales')).toBeInTheDocument();
    expect(screen.queryByText('Protected Leads Content')).not.toBeInTheDocument();
  });

  it('displays error message when login fails and opens protected layout when authenticated', async () => {
    vi.mocked(authService.login).mockRejectedValueOnce(new Error('Invalid email or password.'));

    const user = userEvent.setup();
    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={['/login']}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<div>Dashboard Workspace</div>} />
                </Route>
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await user.type(screen.getByLabelText(/Email Address/i), 'admin@smartsales.local');
    await user.type(screen.getByLabelText(/Password/i), 'WrongPass123');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(await screen.findByText('Invalid email or password.')).toBeInTheDocument();

    vi.mocked(authService.login).mockResolvedValueOnce({
      accessToken: 'jwt-token',
      expiresAtUtc: new Date(Date.now() + 3600_000).toISOString(),
      user: {
        userId: 'u-1',
        email: 'admin@smartsales.local',
        fullName: 'SmartSales Admin',
        roles: ['Admin'],
      },
    });

    await user.clear(screen.getByLabelText(/Password/i));
    await user.type(screen.getByLabelText(/Password/i), 'ValidPass#2026');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText('Dashboard Workspace')).toBeInTheDocument();
    });
  });
});
