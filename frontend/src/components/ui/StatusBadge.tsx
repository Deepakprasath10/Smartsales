import type { ReactNode } from 'react';

const badgeStyles: Record<string, string> = {
  New: 'bg-sky-50 text-sky-700 border-sky-200',
  Contacted: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Qualified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Disqualified: 'bg-rose-50 text-rose-700 border-rose-200',
  Hot: 'bg-rose-50 text-rose-700 border-rose-200',
  Warm: 'bg-amber-50 text-amber-700 border-amber-200',
  Cold: 'bg-slate-100 text-slate-600 border-slate-200',
  Open: 'bg-blue-50 text-blue-700 border-blue-200',
  InProgress: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Low: 'bg-slate-100 text-slate-600 border-slate-200',
  Normal: 'bg-sky-50 text-sky-700 border-sky-200',
  High: 'bg-rose-50 text-rose-700 border-rose-200',
  Won: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Lost: 'bg-rose-50 text-rose-700 border-rose-200',
  Qualify: 'bg-sky-50 text-sky-700 border-sky-200',
  Develop: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Propose: 'bg-amber-50 text-amber-700 border-amber-200',
  Close: 'bg-purple-50 text-purple-700 border-purple-200',
  Active: 'bg-blue-50 text-blue-700 border-blue-200',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  Draft: 'bg-slate-100 text-slate-700 border-slate-200',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  Expired: 'bg-amber-50 text-amber-700 border-amber-200',
  Closed: 'bg-slate-100 text-slate-600 border-slate-200',
  Processing: 'bg-amber-50 text-amber-700 border-amber-200',
  Confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  Fulfilled: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  Billed: 'bg-blue-50 text-blue-700 border-blue-200',
  Issued: 'bg-blue-50 text-blue-700 border-blue-200',
  PartiallyPaid: 'bg-amber-50 text-amber-700 border-amber-200',
  Paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  Completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Healthy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Connected: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Degraded: 'bg-amber-50 text-amber-700 border-amber-200',
  Pending: 'bg-slate-100 text-slate-600 border-slate-200',
  Admin: 'bg-blue-50 text-blue-700 border-blue-200',
};

const badgeLabels: Record<string, string> = {
  PartiallyPaid: 'Partially Paid',
  InProgress: 'In Progress',
  PhoneCall: 'Phone Call',
};

export function StatusBadge({
  status,
  className = '',
  children,
}: {
  status: string;
  className?: string;
  children?: ReactNode;
}) {
  const style = badgeStyles[status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  const label = children ?? badgeLabels[status] ?? status;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style} ${className}`}
    >
      {label}
    </span>
  );
}
