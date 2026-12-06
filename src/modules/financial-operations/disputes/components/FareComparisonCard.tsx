import React from 'react'
import { AlertCircle, TrendingUp } from 'lucide-react'
import type { Ride } from '@/modules/operations/ride-monitor/types'
import { FinanceSectionCard } from '@/modules/financial-operations/components'

interface FareComparisonCardProps {
  ride: Ride
}

export const FareComparisonCard: React.FC<FareComparisonCardProps> = ({ ride }) => {
  const hasQuoted = typeof ride.quotedFare === 'number' && Number.isFinite(ride.quotedFare)
  const estFinalFare = hasQuoted ? ride.quotedFare! : null
  const difference = estFinalFare != null ? ride.finalFare - estFinalFare : null

  const items = [
    { name: 'Base Fare', final: ride.baseFare },
    { name: 'Distance Charge', final: ride.distanceCharge },
    { name: 'Time Charge', final: ride.timeCharge },
    { name: 'Waiting Charge', final: ride.waitingCharge ?? 0 },
    { name: 'Surge Charges', final: ride.surgeCharge },
    { name: 'Tolls & Fees', final: (ride.tollAmount ?? 0) + (ride.platformFee ?? 0) },
    { name: 'Taxes / GST', final: ride.taxAmount ?? 0 },
    { name: 'Discounts / Promos', final: -ride.discount },
  ]

  return (
    <FinanceSectionCard
      title="Fare Comparison: Estimate vs. Final"
      subtitle="Authoritative upfront quote vs. final settled rider charge breakdown"
      icon={<TrendingUp className="w-4 h-4" />}
      bodyClassName="p-4 sm:p-5 space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Quoted Upfront Fare
          </p>
          <p className="text-base font-bold font-mono text-slate-800 dark:text-slate-200 mt-0.5">
            {estFinalFare != null ? `₹${estFinalFare.toFixed(2)}` : 'Not Recorded'}
          </p>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Final Settled Fare
          </p>
          <p className="text-base font-bold font-mono text-[#1F2B6D] dark:text-blue-400 mt-0.5">
            ₹{ride.finalFare.toFixed(2)}
          </p>
        </div>
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Net Variance
          </p>
          <p
            className={`text-base font-bold font-mono mt-0.5 ${
              difference != null && difference > 0.01
                ? 'text-rose-600 dark:text-rose-400'
                : difference != null && difference < -0.01
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {difference == null
              ? '—'
              : difference > 0.01
                ? `+₹${difference.toFixed(2)}`
                : difference < -0.01
                  ? `-₹${Math.abs(difference).toFixed(2)}`
                  : '₹0.00'}
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200/90 dark:border-slate-800">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="py-2.5 px-4">Final Fare Component</th>
              <th className="py-2.5 px-4 text-right">Final Charged</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-700 dark:text-slate-300">
            {items.map((it) => (
              <tr key={it.name} className="bg-white dark:bg-slate-900">
                <td className="py-2.5 px-4 text-slate-900 dark:text-white">{it.name}</td>
                <td className="py-2.5 px-4 text-right font-mono text-slate-900 dark:text-slate-200">
                  {it.final < 0 ? `-₹${Math.abs(it.final).toFixed(2)}` : `₹${it.final.toFixed(2)}`}
                </td>
              </tr>
            ))}
            <tr className="border-t border-slate-200 dark:border-slate-700 font-bold text-xs bg-slate-50/70 dark:bg-slate-800/50">
              <td className="py-3 px-4 text-[#1F2B6D] dark:text-white">Total Final Fare</td>
              <td className="py-3 px-4 text-right font-mono text-[#1F2B6D] dark:text-blue-400">
                ₹{ride.finalFare.toFixed(2)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {difference != null && difference > 0.01 && (
        <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 dark:bg-amber-950/20 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 leading-relaxed flex gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-bold">Fare Increase Detected</p>
            <p className="mt-0.5">
              Final charged fare exceeded the quoted upfront estimate by{' '}
              <strong className="font-semibold font-mono">₹{difference.toFixed(2)}</strong>
              {ride.distance ? ` (recorded distance: ${ride.distance} km, duration: ${ride.duration} min)` : ''}.
            </p>
          </div>
        </div>
      )}
    </FinanceSectionCard>
  )
}

export default FareComparisonCard
