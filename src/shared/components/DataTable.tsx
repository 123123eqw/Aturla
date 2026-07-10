import {
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  getFilteredRowModel,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState,
  type VisibilityState,
  type RowSelectionState,
  flexRender,
} from "@tanstack/react-table";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { cn } from "@/shared/utils";

// ─── Types ──────────────────────────────────────────────────────────────────────

export interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  /** Global search placeholder */
  searchPlaceholder?: string;
  /** Enable global search bar */
  enableGlobalFilter?: boolean;
  /** Enable row selection checkboxes */
  enableRowSelection?: boolean;
  /** Controlled row selection state + setter */
  rowSelection?: RowSelectionState;
  onRowSelectionChange?: (selection: RowSelectionState) => void;
  /** Enable pagination */
  enablePagination?: boolean;
  /** Default page size */
  defaultPageSize?: number;
  /** Page size options */
  pageSizeOptions?: number[];
  /** Show total count */
  totalLabel?: string;
  /** Custom empty state */
  emptyState?: ReactNode;
  /** Additional toolbar content (right side) */
  toolbar?: ReactNode;
  /** Extra class names */
  className?: string;
  /** Controlled sorting state */
  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  /** Controlled global filter */
  globalFilter?: string;
  onGlobalFilterChange?: (filter: string) => void;
  /** Called when a row is clicked */
  onRowClick?: (row: TData) => void;
  /** Row class name function */
  rowClassName?: (row: TData) => string;
  /** Enable compact mode */
  compact?: boolean;
  /** Initial sorting */
  initialSorting?: SortingState;
  /** Row height */
  rowHeight?: "default" | "compact" | "relaxed";
  /** Show column visibility toggle */
  enableColumnVisibility?: boolean;
}

// ─── Pagination ─────────────────────────────────────────────────────────────────

function TablePagination<TData>({
  table,
  totalLabel,
}: {
  table: ReturnType<typeof useReactTable<TData>>;
  totalLabel?: string;
}) {
  const pageIndex = table.getState().pagination.pageIndex;
  const pageCount = table.getPageCount();
  const totalRows = table.getFilteredRowModel().rows.length;

  return (
    <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800">
      <span className="text-xs text-slate-500">
        {totalLabel || `${totalRows} total`}
      </span>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => table.setPageIndex(0)}
          disabled={!table.getCanPreviousPage()}
          className="h-7 w-7 p-0"
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => table.previousPage()}
          disabled={!table.getCanPreviousPage()}
          className="h-7 w-7 p-0"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>
        <span className="text-xs text-slate-600 dark:text-slate-400 min-w-[60px] text-center tabular-nums">
          {pageIndex + 1} / {pageCount || 1}
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => table.nextPage()}
          disabled={!table.getCanNextPage()}
          className="h-7 w-7 p-0"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => table.setPageIndex(pageCount - 1)}
          disabled={!table.getCanNextPage()}
          className="h-7 w-7 p-0"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

// ─── Sort Icon ──────────────────────────────────────────────────────────────────

function SortIcon({ sorted }: { sorted: false | "asc" | "desc" }) {
  if (!sorted) return <ArrowUpDown className="ml-1 h-3 w-3 text-slate-400" />;
  if (sorted === "asc") return <ArrowUp className="ml-1 h-3 w-3 text-primary" />;
  return <ArrowDown className="ml-1 h-3 w-3 text-primary" />;
}

// ─── Main DataTable ─────────────────────────────────────────────────────────────

export function DataTable<TData, TValue>({
  columns,
  data,
  searchPlaceholder = "Search...",
  enableGlobalFilter = true,
  enableRowSelection = false,
  rowSelection: controlledRowSelection,
  onRowSelectionChange,
  enablePagination = true,
  defaultPageSize = 10,
  pageSizeOptions = [5, 10, 20, 50, 100],
  totalLabel,
  emptyState,
  toolbar,
  className,
  sorting: controlledSorting,
  onSortingChange,
  globalFilter: controlledGlobalFilter,
  onGlobalFilterChange,
  onRowClick,
  rowClassName,
  compact = false,
  initialSorting = [],
  rowHeight = "default",
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = useState<SortingState>(initialSorting);
  const [globalFilter, setGlobalFilter] = useState("");
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  // Respect controlled state or fall back to internal
  const activeSorting = controlledSorting ?? sorting;
  const activeGlobalFilter = controlledGlobalFilter ?? globalFilter;
  const activeRowSelection = controlledRowSelection ?? rowSelection;

  const handleSortingChange = (updater: SortingState | ((old: SortingState) => SortingState)) => {
    const newVal = typeof updater === "function" ? updater(activeSorting) : updater;
    setSorting(newVal);
    onSortingChange?.(newVal);
  };

  const handleGlobalFilterChange = (val: string) => {
    setGlobalFilter(val);
    onGlobalFilterChange?.(val);
  };

  const handleRowSelectionChange = (updater: RowSelectionState | ((old: RowSelectionState) => RowSelectionState)) => {
    const newVal = typeof updater === "function" ? updater(activeRowSelection) : updater;
    setRowSelection(newVal);
    onRowSelectionChange?.(newVal);
  };

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting: activeSorting,
      globalFilter: activeGlobalFilter,
      rowSelection: activeRowSelection,
    },
    enableRowSelection,
    onRowSelectionChange: handleRowSelectionChange,
    onSortingChange: handleSortingChange,
    onGlobalFilterChange: handleGlobalFilterChange,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    ...(enablePagination
      ? {
          getPaginationRowModel: getPaginationRowModel(),
          initialState: {
            pagination: { pageSize: defaultPageSize },
          },
        }
      : {}),
  });

  const rowHeightClass =
    rowHeight === "compact"
      ? "py-1.5"
      : rowHeight === "relaxed"
      ? "py-4"
      : "py-3";

  return (
    <div className={cn("bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm", className)}>
      {/* Toolbar: Search + Actions */}
      {(enableGlobalFilter || toolbar) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          {enableGlobalFilter && (
            <div className="relative max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder={searchPlaceholder}
                value={activeGlobalFilter}
                onChange={(e) => handleGlobalFilterChange(e.target.value)}
                className="pl-9 h-9 text-sm bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
              />
            </div>
          )}
          {toolbar && <div className="flex items-center gap-2">{toolbar}</div>}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr
                key={headerGroup.id}
                className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50"
              >
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const isSorted = header.column.getIsSorted();
                  const style: CSSProperties =
                    header.column.columnDef.meta as CSSProperties | undefined;

                  return (
                    <th
                      key={header.id}
                      className={cn(
                        "text-left text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider px-4",
                        compact ? "py-2" : "py-3",
                        canSort && "cursor-pointer select-none hover:text-slate-700 dark:hover:text-slate-300"
                      )}
                      style={{ width: header.getSize() !== 150 ? header.getSize() : undefined, ...style }}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                    >
                      <div className="flex items-center gap-1">
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                        {canSort && <SortIcon sorted={isSorted} />}
                      </div>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="text-center py-16 text-slate-400 text-sm"
                >
                  {emptyState || "No results found"}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row.original)}
                  className={cn(
                    "hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors",
                    onRowClick && "cursor-pointer",
                    rowClassName?.(row.original)
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={cn("px-4 text-sm text-slate-700 dark:text-slate-300", rowHeightClass)}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {enablePagination && table.getPageCount() > 1 && (
        <TablePagination table={table} totalLabel={totalLabel} />
      )}

      {/* Page size selector */}
      {enablePagination && (
        <div className="flex items-center justify-between px-4 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider">Rows</span>
            <select
              value={table.getState().pagination.pageSize}
              onChange={(e) => table.setPageSize(Number(e.target.value))}
              className="text-xs border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300"
            >
              {pageSizeOptions.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>
          <span className="text-[10px] text-slate-400">
            {totalLabel || `${table.getFilteredRowModel().rows.length} results`}
          </span>
        </div>
      )}
    </div>
  );
}

// Re-export useful TanStack types
export type { ColumnDef, SortingState, ColumnFiltersState, RowSelectionState };
