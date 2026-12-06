import React, { type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/shared/utils";

export type InfoCardVariant =
  | "purple"
  | "green"
  | "blue"
  | "slate"
  | "indigo"
  | "red"
  | "orange"
  | "default"
  | "amber"
  | "success"
  | "info"
  | "warning";

export interface InfoCardProps {
  label?: string;
  title?: string;
  value: string | number;
  icon?: ReactNode | React.ElementType;
  trend?: string;
  trendDirection?: "up" | "down" | "neutral";
  subtitle?: ReactNode;
  variant?: InfoCardVariant;
  className?: string;
  loading?: boolean;
  onClick?: () => void;
  clickHint?: string | boolean;
}

const BADGE_BG_MAP: Record<string, string> = {
  blue: "bg-[#1F2B6D]",
  info: "bg-[#1F2B6D]",
  slate: "bg-[#1F2B6D]",
  green: "bg-emerald-600",
  success: "bg-emerald-600",
  amber: "bg-amber-500",
  orange: "bg-amber-500",
  warning: "bg-amber-500",
  indigo: "bg-[#1F2B6D]",
  purple: "bg-[#1F2B6D]",
  default: "bg-[#1F2B6D]",
  red: "bg-rose-500",
};

export function InfoCard({
  label,
  title,
  value,
  icon,
  trend,
  trendDirection = "up",
  subtitle,
  variant = "slate",
  className = "",
  loading = false,
  onClick,
  clickHint,
}: InfoCardProps) {
  const displayLabel = label ?? title ?? "";
  const normalizedVariant =
    variant === "default"
      ? "slate"
      : variant === "amber" || variant === "warning"
        ? "orange"
        : variant === "success"
          ? "green"
          : variant === "info"
            ? "blue"
            : variant;
  const badgeBg = BADGE_BG_MAP[normalizedVariant] || "bg-[#1F2B6D]";

  const renderedIcon = React.isValidElement(icon)
    ? icon
    : typeof icon === "function" || (icon && typeof icon === "object" && "$$typeof" in (icon as any))
      ? React.createElement(icon as React.ElementType, { className: "w-5 h-5 text-white" })
      : icon;

  const showClickHint = Boolean(onClick && clickHint);
  const clickHintText = typeof clickHint === "string" ? clickHint : "Click to View";

  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        "bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm relative overflow-hidden flex flex-col justify-between text-left select-none transition-all duration-200 hover:shadow-md",
        onClick && "cursor-pointer hover:border-[#1F2B6D]/40 dark:hover:border-blue-500/50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1F2B6D]",
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          {renderedIcon && (
            <div className={cn("w-[42px] h-[42px] rounded-full flex items-center justify-center text-white shadow-sm flex-shrink-0 [&_svg]:w-5 [&_svg]:h-5 [&_svg]:!text-white [&_svg]:!stroke-white", badgeBg)}>
              {renderedIcon}
            </div>
          )}
          <div>
            <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none">
              {loading ? (
                <span className="inline-block h-6 w-16 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
              ) : (
                value
              )}
            </p>
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
              {displayLabel}
            </p>
          </div>
        </div>
      </div>

      {(subtitle || trend || showClickHint) && (
        <div className="text-xs text-slate-500 dark:text-slate-400 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
          {loading ? (
            <span className="inline-block h-3 w-24 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
          ) : (
            <>
              <span className="truncate">{subtitle}</span>
              <div className="flex items-center gap-2 shrink-0">
                {trend && (
                  <span className={cn(
                    "font-semibold flex items-center gap-0.5",
                    trendDirection === 'up' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'
                  )}>
                    {trendDirection === 'up' ? '↗' : '↘'} {trend}
                  </span>
                )}
                {showClickHint && (
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#1F2B6D] dark:text-blue-400">
                    <span>{clickHintText}</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

interface InfoCardGridProps {
  children: React.ReactNode;
  cols?: 1 | 2 | 3 | 4 | 5 | 6;
  className?: string;
}

const GRID_COLS: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
  5: "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5",
  6: "grid-cols-2 sm:grid-cols-3 xl:grid-cols-6",
};

export function InfoCardGrid({ children, cols = 4, className = "" }: InfoCardGridProps) {
  return (
    <div className={cn("grid gap-4", GRID_COLS[cols], className)}>
      {children}
    </div>
  );
}
export default InfoCard
