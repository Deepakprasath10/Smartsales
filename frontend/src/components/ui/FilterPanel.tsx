import type { ReactNode } from 'react';
import { Filter, RotateCcw } from 'lucide-react';

export function FilterPanel({
  searchSlot,
  children,
  hasActiveFilters = false,
  onReset,
}: {
  searchSlot?: ReactNode;
  children?: ReactNode;
  hasActiveFilters?: boolean;
  onReset?: () => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
        {searchSlot && <div className="w-full sm:max-w-xs">{searchSlot}</div>}
        {children && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 mr-1">
              <Filter className="h-3.5 w-3.5" /> Filters:
            </span>
            {children}
          </div>
        )}
      </div>
      {hasActiveFilters && onReset && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1.5 rounded-md hover:bg-slate-100 self-start md:self-auto cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset Filters
        </button>
      )}
    </div>
  );
}
