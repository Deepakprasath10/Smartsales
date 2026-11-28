import { NavLink } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Building2,
  ClipboardList,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Package,
  PieChart,
  Receipt,
  Settings,
  Target,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Home',
    items: [
      { to: '/', label: 'Dashboard', icon: BarChart3, end: true },
      { to: '/activities', label: 'Activities', icon: Activity },
    ],
  },
  {
    label: 'Customers',
    items: [
      { to: '/leads', label: 'Leads', icon: UserPlus },
      { to: '/accounts', label: 'Accounts', icon: Building2 },
      { to: '/contacts', label: 'Contacts', icon: Users },
    ],
  },
  {
    label: 'Sales',
    items: [
      { to: '/opportunities', label: 'Opportunities', icon: Target },
      { to: '/quotes', label: 'Quotes', icon: FileText },
      { to: '/orders', label: 'Orders', icon: ClipboardList },
      { to: '/invoices', label: 'Invoices', icon: Receipt },
    ],
  },
  {
    label: 'Catalog',
    items: [
      { to: '/products', label: 'Products', icon: Package },
      { to: '/price-lists', label: 'Price Lists', icon: FileSpreadsheet },
    ],
  },
  {
    label: 'Insights & Admin',
    items: [
      { to: '/reports', label: 'Reports', icon: PieChart },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function Sidebar({
  mobileOpen,
  onClose,
}: {
  mobileOpen: boolean;
  onClose: () => void;
}) {
  const navContent = (
    <div className="flex flex-col h-full bg-[#0b192e] text-slate-100 w-64 border-r border-slate-800/80 select-none">
      <div className="h-14 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center shadow-sm">
            <FileCheck2 className="h-4 w-4 text-white" />
          </div>
          <div>
            <div className="font-semibold text-sm tracking-tight text-white leading-none">SmartSales</div>
            <div className="text-[11px] text-blue-200/70 mt-0.5">Sales Hub</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="lg:hidden p-1 rounded text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-3 mb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400/80">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-4 py-2.5 border-t border-white/10 text-[11px] text-slate-400 shrink-0">
        SmartSales CRM &bull; .NET 10
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-full">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60" onClick={onClose} />
          <aside className="relative z-50 h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
