import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Columns3, Search } from 'lucide-react';
import { EmptyState } from './EmptyState';
import { TableSkeleton } from './Skeleton';
import { Dropdown } from './Dropdown';
import { Button } from './Button';

export interface Column<T> {
  key: string;
  header: string;
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  className?: string;
}

interface DataTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (row: T) => string;
  isLoading?: boolean;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  page?: number;
  pageSize?: number;
  totalCount?: number;
  onPageChange?: (page: number) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  toolbarExtra?: React.ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  isLoading = false,
  searchPlaceholder = 'Search...',
  searchValue,
  onSearchChange,
  page,
  pageSize = 20,
  totalCount,
  onPageChange,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your filters or create a new entry.',
  emptyAction,
  toolbarExtra,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [hiddenKeys, setHiddenKeys] = useState<Record<string, boolean>>({});

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenKeys[c.key]),
    [columns, hiddenKeys]
  );

  const sortedData = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return data;
    const copy = [...data];
    copy.sort((a, b) => {
      const av = col.sortValue!(a);
      const bv = col.sortValue!(b);
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return copy;
  }, [data, columns, sortKey, sortDir]);

  const toggleSort = (col: Column<T>) => {
    if (!col.sortable) return;
    if (sortKey === col.key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(col.key);
      setSortDir('asc');
    }
  };

  const totalPages = totalCount !== undefined && pageSize > 0 ? Math.max(1, Math.ceil(totalCount / pageSize)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {onSearchChange ? (
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchValue ?? ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#121A33] pl-10 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>
        ) : (
          <div />
        )}
        <div className="flex flex-wrap items-center gap-2">
          {toolbarExtra}
          {columns.length > 2 && (
            <Dropdown
              widthClass="w-52"
              trigger={({ toggle }) => (
                <Button variant="outline" size="sm" onClick={toggle} leftIcon={<Columns3 className="w-3.5 h-3.5" />}>
                  Columns
                </Button>
              )}
            >
              {() => (
                <div className="p-2 space-y-1">
                  <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Visible columns
                  </p>
                  {columns
                    .filter((c) => c.header.trim().length > 0)
                    .map((col) => {
                      const visible = !hiddenKeys[col.key];
                      const visibleCount = visibleColumns.filter((v) => v.header.trim().length > 0).length;
                      return (
                        <label
                          key={col.key}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-[#18224A] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={visible}
                            disabled={visible && visibleCount <= 1}
                            onChange={(e) =>
                              setHiddenKeys((prev) => ({
                                ...prev,
                                [col.key]: !e.target.checked,
                              }))
                            }
                            className="rounded border-slate-300 text-indigo-600"
                          />
                          <span>{col.header}</span>
                        </label>
                      );
                    })}
                </div>
              )}
            </Dropdown>
          )}
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : sortedData.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      ) : (
        <div className="surface-card overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#18224A]/60 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  {visibleColumns.map((col) => (
                    <th key={col.key} className={`px-4 py-3.5 ${col.className ?? ''}`}>
                      {col.sortable && col.sortValue ? (
                        <button
                          type="button"
                          onClick={() => toggleSort(col)}
                          className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100"
                        >
                          {col.header}
                          {sortKey === col.key &&
                            (sortDir === 'asc' ? <ArrowUp className="w-3.5 h-3.5" /> : <ArrowDown className="w-3.5 h-3.5" />)}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {sortedData.map((row) => (
                  <tr
                    key={keyExtractor(row)}
                    className="hover:bg-slate-50/80 dark:hover:bg-[#18224A]/40 transition-colors"
                  >
                    {visibleColumns.map((col) => (
                      <td key={col.key} className={`px-4 py-3.5 align-middle ${col.className ?? ''}`}>
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {onPageChange && page !== undefined && totalCount !== undefined && totalCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-slate-800 px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
              <span>
                Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)} of {totalCount}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => onPageChange(page - 1)}
                  aria-label="Previous page"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 font-medium hover:bg-slate-50 dark:hover:bg-[#18224A] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <span className="px-2 font-mono tabular-nums">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => onPageChange(page + 1)}
                  aria-label="Next page"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 font-medium hover:bg-slate-50 dark:hover:bg-[#18224A] disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
