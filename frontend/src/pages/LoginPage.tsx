import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { FileCheck2, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../services/api';
import { Button } from '../components/ui/Button';
import { FormField, TextInput } from '../components/ui/FormField';
import { ErrorState } from '../components/ui/States';

export function LoginPage() {
  const { isAuthenticated, isInitializing, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/';

  if (!isInitializing && isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      toast.success('Welcome back', 'Signed in to SmartSales CRM.');
      navigate(from, { replace: true });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col lg:flex-row">
      <div className="hidden lg:flex lg:w-5/12 bg-[#0b192e] text-white p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center">
            <FileCheck2 className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="text-lg font-bold tracking-tight">SmartSales</div>
            <div className="text-xs text-blue-200/80">Enterprise Sales CRM</div>
          </div>
        </div>

        <div className="space-y-4 max-w-md">
          <h1 className="text-3xl font-bold leading-tight">
            Manage your complete sales lifecycle from Lead to Invoice.
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Built on ASP.NET Core 10, Entity Framework Core, PostgreSQL, and React for structured
            lead qualification, pipeline forecasting, quotes, orders, and billing.
          </p>
        </div>

        <div className="text-xs text-slate-400">
          Protected Single-User Administrator Workspace
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-sm p-8 space-y-6">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 uppercase tracking-wider">
              <Lock className="h-3.5 w-3.5" /> Secure Sign In
            </div>
            <h2 className="text-xl font-bold text-slate-900">Sign in to SmartSales</h2>
            <p className="text-xs text-slate-500">
              Enter your administrator credentials to access your CRM workspace.
            </p>
          </div>

          {error && <ErrorState title="Sign in failed" message={error} />}

          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Email Address" htmlFor="login-email" required>
              <TextInput
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@company.com"
              />
            </FormField>

            <FormField label="Password" htmlFor="login-password" required>
              <TextInput
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
              />
            </FormField>

            <Button type="submit" disabled={submitting} className="w-full py-2.5">
              {submitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <p className="text-[11px] text-slate-500 text-center border-t border-slate-100 pt-4">
            Public registration is disabled. Administrator accounts are provisioned via environment configuration.
          </p>
        </div>
      </div>
    </div>
  );
}
