"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { EmptyState, ErrorState, TableSkeleton } from "./bits";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  align?: "left" | "right" | "center";
  /** Client-side sort of the loaded page (server lists page server-side). */
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
}

export interface PaginationState {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
}

export interface SelectionState {
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
}

/**
 * Shared admin data table: sticky header, zebra hover, client-side column
 * sorting for the loaded page, bulk selection, server pagination footer,
 * and first-class loading / error / empty states.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading,
  error,
  onRetry,
  emptyTitle = "Nothing here yet",
  emptySub,
  emptyAction,
  pagination,
  selection,
  onRowClick,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptySub?: string;
  emptyAction?: ReactNode;
  pagination?: PaginationState;
  selection?: SelectionState;
  onRowClick?: (row: T) => void;
}) {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);

  const sortedRows = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const va = col.sortValue!(a);
      const vb = col.sortValue!(b);
      if (va < vb) return -1 * sort.dir;
      if (va > vb) return 1 * sort.dir;
      return 0;
    });
    return copy;
  }, [rows, sort, columns]);

  const pageKeys = useMemo(() => rows.map(rowKey), [rows, rowKey]);
  const allSelected =
    selection !== undefined &&
    pageKeys.length > 0 &&
    pageKeys.every((k) => selection.selected.has(k));
  const someSelected =
    selection !== undefined && pageKeys.some((k) => selection.selected.has(k));

  const toggleSort = (col: Column<T>) => {
    if (!col.sortable) return;
    setSort((prev) =>
      prev?.key === col.key
        ? { key: col.key, dir: prev.dir === 1 ? -1 : 1 }
        : { key: col.key, dir: 1 },
    );
  };

  const toggleAll = (checked: boolean) => {
    if (!selection) return;
    const next = new Set(selection.selected);
    for (const k of pageKeys) {
      if (checked) next.add(k);
      else next.delete(k);
    }
    selection.onChange(next);
  };

  const toggleOne = (key: string, checked: boolean) => {
    if (!selection) return;
    const next = new Set(selection.selected);
    if (checked) next.add(key);
    else next.delete(key);
    selection.onChange(next);
  };

  if (loading) return <TableSkeleton />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} sub={emptySub} action={emptyAction} />;
  }

  const from = pagination ? (pagination.page - 1) * pagination.limit + 1 : 1;
  const to = pagination
    ? Math.min(pagination.total, pagination.page * pagination.limit)
    : rows.length;

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-ink/8 dark:border-white/8">
              {selection ? (
                <th className="w-10 px-4 py-3">
                  <Checkbox
                    checked={allSelected}
                    ref={(el) => {
                      if (el) {
                        const input = el.querySelector("button, input");
                        if (input instanceof HTMLElement) {
                          input.dataset.indeterminate =
                            !allSelected && someSelected ? "true" : "false";
                        }
                      }
                    }}
                    onCheckedChange={(v) => toggleAll(v === true)}
                    aria-label="Select all rows on this page"
                  />
                </th>
              ) : null}
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "px-4 py-3 text-[11px] font-bold tracking-[0.12em] whitespace-nowrap text-clay uppercase dark:text-zinc-500",
                    col.align === "right" && "text-right",
                    col.align === "center" && "text-center",
                    col.className,
                  )}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col)}
                      className={cn(
                        "inline-flex items-center gap-1 uppercase transition-colors hover:text-ink dark:hover:text-zinc-200",
                        col.align === "right" && "flex-row-reverse",
                      )}
                    >
                      {col.header}
                      {sort?.key === col.key ? (
                        sort.dir === 1 ? (
                          <ArrowUp className="size-3" />
                        ) : (
                          <ArrowDown className="size-3" />
                        )
                      ) : (
                        <ArrowUpDown className="size-3 opacity-50" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedRows.map((row) => {
              const key = rowKey(row);
              const isSelected = selection?.selected.has(key) ?? false;
              return (
                <tr
                  key={key}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    "border-b border-ink/5 transition-colors last:border-0 dark:border-white/5",
                    isSelected
                      ? "bg-bronze/6 dark:bg-bronze/10"
                      : "hover:bg-parchment/60 dark:hover:bg-white/3",
                    onRowClick && "cursor-pointer",
                  )}
                >
                  {selection ? (
                    <td
                      className="px-4 py-3.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={(v) => toggleOne(key, v === true)}
                        aria-label={`Select row ${key}`}
                      />
                    </td>
                  ) : null}
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-4 py-3.5 align-middle text-ink dark:text-zinc-200",
                        col.align === "right" && "text-right",
                        col.align === "center" && "text-center",
                        col.className,
                      )}
                    >
                      {col.cell(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pagination && pagination.totalPages > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/8 px-5 py-3.5 dark:border-white/8">
          <p className="text-[13px] text-clay dark:text-zinc-500">
            Showing <span className="font-semibold text-ink dark:text-zinc-200">{from}–{to}</span>{" "}
            of <span className="font-semibold text-ink dark:text-zinc-200">{pagination.total}</span>
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              className="flex h-8 items-center gap-1 rounded-lg border border-ink/10 px-2.5 text-[13px] font-medium transition-colors hover:border-ink/30 disabled:opacity-40 dark:border-white/10 dark:hover:border-white/30"
            >
              <ChevronLeft className="size-4" /> Prev
            </button>
            <span className="px-1.5 text-[13px] text-clay dark:text-zinc-500">
              {pagination.page} / {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              className="flex h-8 items-center gap-1 rounded-lg border border-ink/10 px-2.5 text-[13px] font-medium transition-colors hover:border-ink/30 disabled:opacity-40 dark:border-white/10 dark:hover:border-white/30"
            >
              Next <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
