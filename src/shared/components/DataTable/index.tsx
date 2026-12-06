import { useState, useMemo, useRef, useEffect, type ReactNode } from "react";
import {
  Search, X, ChevronsUpDown, ChevronUp, ChevronDown,
  ChevronLeft, ChevronRight, Settings2, Check, Filter, Download
} from "lucide-react";
import { ActionMenu } from "./ActionMenu";
import { DraggableExportButton } from "./DraggableExportButton";
import { DatePicker } from "../ui/DatePicker";
import { cn } from "@/shared/utils";
import { Skeleton } from "../loaders";
import { NoDataScreen } from "../NoDataScreen";
import { NetworkErrorScreen } from "../NetworkErrorScreen";

export interface DataTableColumn<T = any> {
  key: string;
  label: string;
  sortable?: boolean;
  width?: string;
  render?: (value: any, row: T) => ReactNode;
  align?: "left" | "center" | "right";
  visible?: boolean;
}

export interface DataTableProps<T = any> {
  columns: DataTableColumn<T>[];
  data: T[];
  selectable?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  onRowClick?: (row: T) => void;
  rowIdKey?: keyof T;
  rowKey?: (row: T, index: number) => string;
  pageSizeOptions?: number[];
  resultLabel?: string;
  maxHeight?: string;
  toolbarRight?: ReactNode;
  toolbarLeft?: ReactNode;
  draggable?: boolean;
  onReorder?: (newData: T[]) => void;
  searchPlaceholder?: string;
  statusKey?: string;
  actionConfig?: {
    onView?: (row: T) => void;
    onEdit?: (row: T) => void;
    onDelete?: (row: T) => void;
  };
  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;
  emptyState?: {
    title?: string;
    description?: string;
    actionLabel?: string;
    onAction?: () => void;
  };
  emptyMessage?: string;
  enableDraggableExport?: boolean;
  draggablePersistenceKey?: string;
  hidePagination?: boolean;
  hideToolbar?: boolean;
  compact?: boolean;
  className?: string;
}

export function DataTable<T extends Record<string, any> = any>({
  columns: initialColumns,
  data = [],
  selectable = true,
  selectedIds: externalSelectedIds,
  onSelectionChange,
  onRowClick,
  rowIdKey = "id" as keyof T,
  rowKey,
  pageSizeOptions = [5, 10, 25, 50],
  resultLabel = "results",
  maxHeight = "520px",
  toolbarLeft,
  toolbarRight,
  draggable = false,
  searchPlaceholder = "Search...",
  statusKey = "status",
  actionConfig,
  isLoading = false,
  isError = false,
  onRetry,
  emptyState,
  emptyMessage,
  enableDraggableExport = false,
  draggablePersistenceKey,
  hidePagination = false,
  hideToolbar = false,
  compact,
  className,
}: DataTableProps<T>) {

  const [internalSelectedIds, setInternalSelectedIds] = useState<Set<string>>(new Set());
  const selectedIds = externalSelectedIds ?? internalSelectedIds;

  const handleSelectionChange = (ids: Set<string>) => {
    setInternalSelectedIds(ids);
    onSelectionChange?.(ids);
  };

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(pageSizeOptions[0] ?? 10);
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(
    initialColumns.reduce((acc, col) => ({ ...acc, [col.key]: col.visible !== false }), {} as Record<string, boolean>)
  );

  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [globalStatusFilter, setGlobalStatusFilter] = useState("all");

  const statusRef = useRef<HTMLDivElement>(null);
  const columnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (statusRef.current && !statusRef.current.contains(event.target as Node)) setShowStatusMenu(false);
      if (columnRef.current && !columnRef.current.contains(event.target as Node)) setShowColumnMenu(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => { if (showStatusMenu) setShowColumnMenu(false); }, [showStatusMenu]);
  useEffect(() => { if (showColumnMenu) setShowStatusMenu(false); }, [showColumnMenu]);

  const columns = useMemo(() =>
    initialColumns.filter(col => visibleColumns[col.key] !== false),
    [initialColumns, visibleColumns]
  );

  const safeData = useMemo(() => (Array.isArray(data) ? data : []), [data]);

  const statusOptions = useMemo(() => {
    const counts: Record<string, number> = {};
    safeData.forEach(row => {
      const status = String(row[statusKey] || "Unknown").trim();
      counts[status] = (counts[status] || 0) + 1;
    });
    return Object.entries(counts).map(([status, count]) => ({ status, count }))
      .sort((a, b) => a.status.localeCompare(b.status));
  }, [safeData, statusKey]);

  const toggleColumn = (key: string) => setVisibleColumns(prev => ({ ...prev, [key]: !prev[key] }));

  const filteredData = useMemo(() => {
    let result = [...safeData];
    const q = search.trim().toLowerCase();
    if (q) result = result.filter(row => columns.some(col => String(row[col.key] ?? "").toLowerCase().includes(q)));
    if (selectedStatuses.length > 0) result = result.filter(row => selectedStatuses.includes(String(row[statusKey])));

    // 1. Date Range picker filter (parse YYYY-MM-DD in local time)
    if (fromDate || toDate) {
      const from = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
      const to = toDate ? new Date(`${toDate}T23:59:59.999`) : null;

      result = result.filter(row => {
        const dateVal = row.createdAt || row.joinedAt || row.submittedAt || row.date || row.timestamp || row.effectiveFrom;
        if (!dateVal) return true;
        const rowDate = new Date(dateVal);
        if (isNaN(rowDate.getTime())) return true;
        if (from && rowDate < from) return false;
        if (to && rowDate > to) return false;
        return true;
      });
    }

    // 2. Global Status Filter
    if (globalStatusFilter !== "all") {
      result = result.filter(row => {
        const rawStatus = row.riderStatus || row.driverStatus || row.status || row.applicationStatus || (row.isActive !== undefined ? (row.isActive ? "active" : "inactive") : "");
        const statusStr = String(rawStatus ?? "").toLowerCase();

        if (globalStatusFilter === "active") {
          return ["active", "true", "approved", "completed", "online"].includes(statusStr);
        }
        if (globalStatusFilter === "suspended") {
          return ["suspended", "under_review", "pending_review", "pending"].includes(statusStr);
        }
        if (globalStatusFilter === "blocked") {
          return ["blocked", "false", "rejected", "cancelled", "inactive", "offline"].includes(statusStr);
        }
        if (globalStatusFilter === "recent") {
          const dateVal = row.createdAt || row.joinedAt || row.submittedAt || row.date || row.timestamp;
          if (!dateVal) return false;
          const rowDate = new Date(dateVal);
          if (isNaN(rowDate.getTime())) return false;
          const diffDays = (new Date().getTime() - rowDate.getTime()) / (1000 * 3600 * 24);
          return diffDays <= 7 && diffDays >= 0;
        }
        return true;
      });
    }

    return result;
  }, [safeData, search, columns, selectedStatuses, statusKey, fromDate, toDate, globalStatusFilter]);

  const sorted = useMemo(() => {
    if (!sortCol) return filteredData;
    return [...filteredData].sort((a, b) => {
      const av = a[sortCol], bv = b[sortCol];
      if (av == null) return 1;
      if (bv == null) return -1;
      if (typeof av === "number" && typeof bv === "number") return sortDir === "asc" ? av - bv : bv - av;
      return sortDir === "asc" ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
  }, [filteredData, sortCol, sortDir]);

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const paged = useMemo(
    () => (hidePagination ? sorted : sorted.slice((page - 1) * pageSize, page * pageSize)),
    [sorted, page, pageSize, hidePagination],
  );

  const resetPage = () => setPage(1);
  const handleSearch = (v: string) => { setSearch(v); resetPage(); };
  const handlePageSize = (s: number) => { setPageSize(s); resetPage(); };

  const handleSort = (key: string) => {
    if (sortCol === key) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortCol(key); setSortDir("asc"); }
    resetPage();
  };

  const colSpan = columns.length + (selectable ? 1 : 0) + (actionConfig ? 1 : 0) + (draggable ? 1 : 0);

  const pagedIds = paged.map(row => String(row[rowIdKey]));
  const allPageSelected = pagedIds.length > 0 && pagedIds.every(id => selectedIds.has(id));
  const somePageSelected = pagedIds.some(id => selectedIds.has(id));

  const toggleSelectAll = () => {
    const next = new Set(selectedIds);
    if (allPageSelected) {
      pagedIds.forEach(id => next.delete(id));
    } else {
      pagedIds.forEach(id => next.add(id));
    }
    handleSelectionChange(next);
  };

  const toggleRow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    handleSelectionChange(next);
  };

  const handleExportCSV = () => {
    if (filteredData.length === 0) return;
    const headers = columns.map(c => c.label);
    const csvRows = [
      headers.join(','),
      ...filteredData.map(row => 
        columns.map(col => {
          const val = row[col.key];
          const cleanVal = typeof val === 'object' ? '' : String(val ?? '').replace(/"/g, '""');
          return `"${cleanVal}"`;
        }).join(',')
      )
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `${resultLabel || 'export'}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={cn("bg-surface rounded-lg border border-border shadow-sm overflow-hidden text-left", className)}>

      {/* Toolbar */}
      {!hideToolbar && (
        <div className="flex items-center justify-between px-6 py-3 border-b border-border">
        <div className="flex items-center gap-4">
          {toolbarLeft}
          <div className="relative w-80">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={e => handleSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full pl-10 pr-4 h-9 text-sm bg-surface border border-border text-foreground placeholder:text-muted-foreground rounded-lg outline-none focus:border-[#2B317A] transition-colors"
            />
            {search && (
              <button onClick={() => handleSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3">
          {toolbarRight}

          {/* Status Filter */}
          {statusOptions.length > 0 && (
            <div className="relative" ref={statusRef}>
              <button
                onClick={() => setShowStatusMenu(!showStatusMenu)}
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 text-xs h-[34px] font-semibold rounded-lg transition-colors border cursor-pointer",
                  selectedStatuses.length > 0
                    ? "bg-primary text-white border-primary hover:bg-primary-hover"
                    : "border-border text-foreground bg-transparent hover:bg-surface-muted hover:border-primary/20"
                )}
              >
                <Filter className="w-4 h-4" />
                Status {selectedStatuses.length > 0 && `(${selectedStatuses.length})`}
              </button>

              {showStatusMenu && (
                <div className="absolute right-0 mt-2 w-40 bg-surface rounded-lg border border-border shadow-xl z-50 py-2 max-h-[320px] overflow-auto">
                  <div className="px-4 py-2 text-xs font-semibold text-muted-foreground border-b border-border">STATUS FILTER</div>
                  <label className="flex items-center gap-3 px-4 py-2.5 hover:bg-primary/5 cursor-pointer text-sm text-foreground">
                    <input
                      type="checkbox"
                      checked={selectedStatuses.length === 0}
                      onChange={() => { setSelectedStatuses([]); resetPage(); }}
                      className="w-4 h-4 accent-primary"
                    />
                    <span>All Status</span>
                    <span className="ml-auto text-muted-foreground text-xs">({data.length})</span>
                  </label>
                  {statusOptions.map(({ status, count }) => (
                    <label key={status} className="flex items-center gap-3 px-4 py-2.5 hover:bg-primary/5 cursor-pointer text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={selectedStatuses.includes(status)}
                        onChange={() => {
                          const next = selectedStatuses.includes(status)
                            ? selectedStatuses.filter(s => s !== status)
                            : [...selectedStatuses, status];
                          setSelectedStatuses(next);
                          resetPage();
                        }}
                        className="w-4 h-4 accent-primary"
                      />
                      <span className="capitalize">{status}</span>
                      <span className="ml-auto text-muted-foreground text-xs">({count})</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Columns Menu */}
          <div className="relative" ref={columnRef}>
            <button
              onClick={() => setShowColumnMenu(!showColumnMenu)}
              className="flex items-center gap-2 px-3 py-1.5 text-xs border border-border text-foreground rounded-lg hover:bg-surface-muted hover:border-primary/20 transition-colors h-[34px] font-semibold cursor-pointer"
            >
              <Settings2 className="w-4 h-4 text-muted-foreground" /> Columns
            </button>
            {showColumnMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-surface rounded-xl border border-border shadow-xl z-50 py-1 max-h-[280px] overflow-auto">
                <div className="px-4 py-2 text-xs font-semibold text-muted-foreground border-b border-border">SHOW COLUMNS</div>
                {initialColumns.map((col) => (
                  <label key={col.key} className="flex items-center gap-3 px-4 py-2 hover:bg-primary/5 cursor-pointer text-sm text-foreground">
                    <input type="checkbox" checked={visibleColumns[col.key] !== false} onChange={() => toggleColumn(col.key)} className="accent-primary" />
                    <span>{col.label}</span>
                    {visibleColumns[col.key] !== false && <Check className="w-4 h-4 text-primary ml-auto" />}
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Global Date Range Filter */}
          <div className="flex items-center gap-1.5">
            <div className="w-[148px]">
              <DatePicker
                compact
                iconPosition="left"
                placeholder="From date"
                value={fromDate}
                onChange={(val) => {
                  setFromDate(val);
                  resetPage();
                }}
              />
            </div>
            <div className="w-[148px]">
              <DatePicker
                compact
                iconPosition="left"
                placeholder="To date"
                value={toDate}
                onChange={(val) => {
                  setToDate(val);
                  resetPage();
                }}
              />
            </div>
          </div>

          {/* Global Status State Filter */}
          <div className="relative">
            <select
              value={globalStatusFilter}
              onChange={e => { setGlobalStatusFilter(e.target.value); resetPage(); }}
              className="px-3 py-1.5 text-xs border border-border rounded-lg bg-surface text-foreground hover:bg-slate-50 dark:hover:bg-slate-800 outline-none cursor-pointer transition-colors h-[34px] font-semibold text-slate-650"
            >
              <option value="all">All States</option>
              <option value="active">Active State</option>
              <option value="suspended">Suspended State</option>
              <option value="recent">Recent State</option>
              <option value="blocked">Blocked State</option>
            </select>
          </div>

          {/* CSV Download Trigger */}
          {!enableDraggableExport && (
            <button
              onClick={handleExportCSV}
              disabled={filteredData.length === 0}
              className="flex items-center gap-2 px-3 py-1.5 text-xs border border-border text-foreground rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors h-[34px] font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              title="Download CSV"
            >
              <Download className="w-4 h-4 text-primary" /> Export CSV
            </button>
          )}
        </div>
      </div>
      )}

      {/* Table Section */}
      <div className="overflow-x-auto overflow-y-auto border-t-2 border-primary" style={{ maxHeight }}>
        <table className="w-full border-collapse">
          <thead className="sticky top-0 z-20">
            <tr style={{ backgroundColor: "var(--color-table-header-bg)", borderBottom: "2px solid var(--color-table-header-border)" }}>
              {draggable && (
                <th
                  className={cn(compact ? "w-8 px-2 py-2" : "w-10 px-4 py-3")}
                  style={{ backgroundColor: "var(--color-table-header-bg)", borderRight: "1px solid var(--color-table-header-border)" }}
                />
              )}
              {selectable && (
                <th
                  className={cn("text-center", compact ? "w-8 px-2 py-2" : "w-12 px-4 py-3")}
                  style={{ backgroundColor: "var(--color-table-header-bg)", borderRight: "1px solid var(--color-table-header-border)" }}
                >
                  <input
                    type="checkbox"
                    checked={allPageSelected}
                    ref={el => { if (el) el.indeterminate = somePageSelected && !allPageSelected; }}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 accent-primary cursor-pointer"
                    title="Select all on this page"
                  />
                </th>
              )}
              {columns.map((col) => {
                const align = col.align || "center";
                return (
                  <th
                    key={col.key}
                    onClick={() => col.sortable && handleSort(col.key)}
                    className={cn(
                      compact ? "px-2 py-2 text-[11px]" : "px-4 py-3 text-xs",
                      "font-semibold uppercase tracking-wider",
                      col.sortable ? "cursor-pointer select-none" : ""
                    )}
                    style={{
                      backgroundColor: "var(--color-table-header-bg)",
                      color: "var(--color-table-header-text)",
                      borderRight: "1px solid var(--color-table-header-border)",
                      ...(col.width ? { width: col.width, minWidth: col.width } : {}),
                    }}
                  >
                    <div className={`flex items-center gap-1 ${align === "center" ? "justify-center" : align === "right" ? "justify-end" : ""}`}>
                      {col.label}
                      {col.sortable && (
                        sortCol === col.key
                          ? (sortDir === "asc" ? <ChevronUp className="w-4 h-4 text-primary" /> : <ChevronDown className="w-4 h-4 text-primary" />)
                          : <ChevronsUpDown className="w-4 h-4 text-primary opacity-60" />
                      )}
                    </div>
                  </th>
                );
              })}
              {actionConfig && (
                <th
                  className={cn(
                    "text-center font-semibold uppercase tracking-wider",
                    compact ? "px-2 py-2 text-[11px] w-28" : "px-4 py-3 text-xs w-40"
                  )}
                  style={{ backgroundColor: "var(--color-table-header-bg)", color: "var(--color-table-header-text)" }}
                >
                  ACTION
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, rowIndex) => (
                <tr key={`skeleton-row-${rowIndex}`} className="animate-pulse">
                  {draggable && (
                    <td className={cn(compact ? "px-2 py-2" : "px-4 py-4", "text-center text-slate-350")} style={{ borderRight: "1px solid var(--color-table-header-border)" }}>
                      ⋮⋮
                    </td>
                  )}
                  {selectable && (
                    <td className={cn(compact ? "px-2 py-2" : "px-4 py-4", "text-center")} style={{ borderRight: "1px solid var(--color-table-header-border)" }}>
                      <div className="w-4 h-4 bg-slate-200 dark:bg-dark-800 rounded mx-auto" />
                    </td>
                  )}
                  {columns.map(col => {
                    const align = col.align || "center";
                    return (
                      <td
                        key={`skeleton-cell-${col.key}`}
                        className={cn(
                          compact ? "px-2 py-2" : "px-4 py-4",
                          align === "center" ? "text-center" : align === "right" ? "text-right" : "text-left"
                        )}
                        style={{
                          borderRight: "1px solid var(--color-table-header-border)",
                          ...(col.width ? { width: col.width, minWidth: col.width } : {}),
                        }}
                      >
                        <Skeleton className={cn("h-4 rounded", align === "center" ? "mx-auto w-24" : align === "right" ? "ml-auto w-20" : "w-28")} />
                      </td>
                    );
                  })}
                  {actionConfig && (
                    <td className={cn(compact ? "px-2 py-2 w-28" : "px-4 py-4 w-40", "text-center")}>
                      <div className="w-8 h-8 bg-slate-200 dark:bg-dark-800 rounded-full mx-auto" />
                    </td>
                  )}
                </tr>
              ))
            ) : isError ? (
              <tr>
                <td colSpan={colSpan} className="px-6 py-10">
                  <NetworkErrorScreen
                    onRetry={onRetry}
                    className="border-none bg-transparent min-h-[260px] p-0"
                    imageHeight={130}
                  />
                </td>
              </tr>
            ) : paged.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="px-6 py-10">
                  <NoDataScreen
                    title={emptyState?.title ?? "No Records Found"}
                    description={emptyState?.description ?? emptyMessage ?? "There are no matches for your criteria."}
                    actionLabel={emptyState?.actionLabel}
                    onAction={emptyState?.onAction}
                    className="border-none bg-transparent min-h-[260px] p-0"
                    imageHeight={130}
                  />
                </td>
              </tr>
            ) : (
              paged.map((row, rowIndex) => {
                const resolvedKey = rowKey ? rowKey(row, rowIndex) : row[rowIdKey];
                const id =
                  resolvedKey !== undefined && resolvedKey !== null && resolvedKey !== ""
                    ? String(resolvedKey)
                    : String(row.id ?? row.slug ?? row.code ?? `row-${(page - 1) * pageSize + rowIndex}`);
                return (
                  <tr
                    key={id}
                    onClick={() => onRowClick?.(row)}
                    className={`transition-colors relative hover:z-30 ${onRowClick ? "cursor-pointer" : ""}`}
                    style={{ "--hover-bg": "var(--secondary)" } as React.CSSProperties}
                    onMouseEnter={e => (e.currentTarget.style.backgroundColor = "var(--secondary)")}
                    onMouseLeave={e => (e.currentTarget.style.backgroundColor = "")}
                  >
                    {draggable && (
                      <td className={cn(compact ? "px-2 py-2 text-xs" : "px-4 py-3 text-sm", "text-center text-muted-foreground")} style={{ borderRight: "1px solid var(--color-table-header-border)" }}>⋮⋮</td>
                    )}
                    {selectable && (
                      <td className={cn(compact ? "px-2 py-2" : "px-4 py-3", "text-center")} style={{ borderRight: "1px solid var(--color-table-header-border)" }} onClick={e => toggleRow(id, e)}>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(id)}
                          onChange={() => {}}
                          className="w-4 h-4 accent-primary cursor-pointer"
                        />
                      </td>
                    )}
                    {columns.map(col => {
                      const align = col.align || "center";
                      return (
                        <td
                          key={col.key}
                          className={cn(
                            compact ? "px-2 py-2 text-xs" : "px-4 py-3 text-sm",
                            "text-foreground",
                            align === "center" ? "text-center" : align === "right" ? "text-right" : "text-left"
                          )}
                          style={{
                            borderRight: "1px solid var(--color-table-header-border)",
                            ...(col.width ? { width: col.width, minWidth: col.width } : {}),
                          }}
                        >
                          {col.render ? col.render(row[col.key], row) : (row[col.key] ?? "—")}
                        </td>
                      );
                    })}
                    {actionConfig && (
                      <td className={cn(compact ? "px-2 py-2 w-28" : "px-4 py-3 w-40", "text-center")} onClick={e => e.stopPropagation()}>
                        <ActionMenu
                          onView={actionConfig.onView ? () => actionConfig.onView!(row) : undefined}
                          onEdit={actionConfig.onEdit ? () => actionConfig.onEdit!(row) : undefined}
                          onDelete={actionConfig.onDelete ? () => actionConfig.onDelete!(row) : undefined}
                          alignY={paged.indexOf(row) >= paged.length - 2 && paged.length > 2 ? 'up' : 'down'}
                        />
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {!hidePagination && (
      <div className="flex items-center justify-between px-6 py-3.5 border-t border-border bg-surface text-sm text-muted-foreground">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            Rows per page
            <select
              value={pageSize}
              onChange={e => handlePageSize(Number(e.target.value))}
              className="border border-border bg-surface text-foreground rounded-lg px-3 py-1 focus:ring-primary"
            >
              {pageSizeOptions.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <span>Showing {start} - {end} of {total} {resultLabel}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="w-9 h-9 flex items-center justify-center rounded-lg border border-border text-foreground hover:bg-surface-muted disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          {Array.from({ length: Math.min(7, totalPages) }, (_, i) => i + 1).map(p => (
            <button
              key={p}
              onClick={() => setPage(p)}
              className={`w-9 h-9 rounded-lg border font-medium ${p === page ? "bg-primary text-white border-primary" : "border-border text-foreground hover:bg-primary/5"}`}
            >
              {p}
            </button>
          ))}
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="w-9 h-9 flex items-center justify-center rounded-lg border border-border text-foreground hover:bg-surface-muted disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
      )}
      {enableDraggableExport && filteredData.length > 0 && (
        <DraggableExportButton
          onClick={handleExportCSV}
          persistenceKey={draggablePersistenceKey}
        />
      )}
    </div>
  );
}
export default DataTable
