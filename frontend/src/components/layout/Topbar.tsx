import { useState } from 'react';
import { LogOut, Menu, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { StatusBadge } from '../ui/StatusBadge';

export function Topbar({ onOpenMobileNav }: { onOpenMobileNav: () => void }) {
  const { user, logout } = useAuth();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout({ reason: 'manual' });
    } finally {
      setLoggingOut(false);
      setConfirmOpen(false);
    }
  };

  return (
    <>
      <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileNav}
            className="lg:hidden p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2 text-sm">
            <span className="font-semibold text-slate-900">SmartSales</span>
            <span className="text-slate-300 hidden sm:inline">/</span>
            <span className="text-slate-500 text-xs hidden sm:inline">Sales CRM Workspace</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {user && (
            <div className="flex items-center gap-2.5 pr-2 border-r border-slate-200">
              <div className="h-8 w-8 rounded-full bg-blue-600/10 text-blue-700 flex items-center justify-center text-xs font-bold">
                {user.fullName
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              <div className="hidden sm:block text-right">
                <div className="text-xs font-semibold text-slate-900 leading-tight">{user.fullName}</div>
                <div className="text-[11px] text-slate-500 leading-tight">{user.email}</div>
              </div>
              {user.roles.includes('Admin') && (
                <StatusBadge status="Admin" className="hidden md:inline-flex gap-1">
                  <ShieldCheck className="h-3 w-3" /> Admin
                </StatusBadge>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      <ConfirmDialog
        open={confirmOpen}
        title="Sign out of SmartSales?"
        message="Your current JWT session will be cleared from this browser tab."
        confirmLabel="Sign Out"
        onConfirm={handleConfirmLogout}
        onCancel={() => setConfirmOpen(false)}
        loading={loggingOut}
      />
    </>
  );
}
