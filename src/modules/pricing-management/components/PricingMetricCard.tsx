import React from 'react'

export interface PricingMetricCardProps {
  icon: React.ReactNode
  value: React.ReactNode
  label: string
  sublabel: React.ReactNode
  badge?: React.ReactNode
}

/**
 * Executive KPI card matching FareRulesListPage and GeographicDashboardPage:
 * uniform `#1F2B6D` theme icon circle, bold navy metric figure, and bottom divider sublabel.
 */
export const PricingMetricCard: React.FC<PricingMetricCardProps> = ({
  icon,
  value,
  label,
  sublabel,
  badge,
}) => (
  <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm relative overflow-hidden flex flex-col justify-between min-w-0">
    <div className="flex items-start justify-between">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-[42px] h-[42px] rounded-full bg-[#1F2B6D] flex items-center justify-center text-white shadow-sm flex-shrink-0">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none truncate">
              {value}
            </p>
            {badge}
          </div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 truncate">
            {label}
          </p>
        </div>
      </div>
    </div>
    <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 truncate">
      {sublabel}
    </p>
  </div>
)

export default PricingMetricCard
