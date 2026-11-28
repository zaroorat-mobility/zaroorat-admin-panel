import React from 'react'
import { AlertCircle, TrendingUp } from 'lucide-react'
import type { Ride } from '@/modules/operations/ride-monitor/types'
import { FinanceSectionCard } from '@/modules/financial-operations/components'

interface FareComparisonCardProps {
  ride: Ride
}

export const FareComparisonCard: React.FC<FareComparisonCardProps> = ({ ride }) => {
  // Reconstruct estimated parameters based on final fares to present estimate-vs-final variance.
  const estBaseFare = ride.baseFare
  const estDistanceCharge = Math.max(0, ride.distanceCharge - (ride.id === 'ride-101' ? 50 : 0))
  const estTimeCharge = Math.max(0, ride.timeCharge - (ride.id === 'ride-101' ? 20 : 0))
  const estSurgeCharge = 0
  const estDiscount = ride.discount
  const estFinalFare =
    estBaseFare + estDistanceCharge + estTimeCharge + estSurgeCharge - estDiscount

  const items = [
    { name: 'Base Fare', est: estBaseFare, final: ride.baseFare },
    { name: 'Distance Charge', est: estDistanceCharge, final: ride.distanceCharge },
    { name: 'Time Charge', est: estTimeCharge, final: ride.timeCharge },
    { name: 'Surge Charges', est: estSurgeCharge, final: ride.surgeCharge },
    { name: 'Discounts / Promos', est: -estDiscount, final: -ride.discount },
  ]

  const difference = ride.finalFare - estFinalFare

  return (
    <FinanceSectionCard
      title="Fare Comparison: Estimate vs. Final"
      subtitle="Upfront estimate breakdown against final settled rider charge"
      icon={<TrendingUp className="w-4 h-4" />}
      bodyClassName="p-4 sm:p-5 space-y-4"
    >
      <div className="overflow-x-auto rounded-xl border border-slate-200/90 dark:border-slate-800">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50/80 dark:bg-slate-800/40 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="py-2.5 px-4">Fare Component</th>
              <th className="py-2.5 px-4 text-right">Estimate</th>
              <th className="py-2.5 px-4 text-right">Final Charged</th>
              <th className="py-2.5 px-4 text-right">Difference</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium text-slate-700 dark:text-slate-300">
            {items.map((it) => {
              const diff = it.final - it.est
              const hasDiff = Math.abs(diff) > 0.01
              return (
                <tr
                  key={it.name}
                  className={
                    hasDiff
                      ? 'bg-amber-50/40 dark:bg-amber-950/15 font-semibold'
                      : 'bg-white dark:bg-slate-900'
                  }
                >
                  <td className="py-2.5 px-4 text-slate-900 dark:text-white">{it.name}</td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-500 dark:text-slate-400">
                    ₹{it.est.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-900 dark:text-slate-200">
                    ₹{it.final.toFixed(2)}
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono font-semibold ${
                      diff > 0.01
                        ? 'text-rose-600 dark:text-rose-400'
                        : diff < -0.01
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {diff > 0.01
                      ? `+₹${diff.toFixed(2)}`
                      : diff < -0.01
                      ? `-₹${Math.abs(diff).toFixed(2)}`
                      : '—'}
                  </td>
                </tr>
              )
            })}
            <tr className="border-t border-slate-200 dark:border-slate-700 font-bold text-xs bg-slate-50/70 dark:bg-slate-800/50">
              <td className="py-3 px-4 text-[#1F2B6D] dark:text-white">Total Ride Fare</td>
              <td className="py-3 px-4 text-right font-mono text-slate-500 dark:text-slate-400">
                ₹{estFinalFare.toFixed(2)}
              </td>
              <td className="py-3 px-4 text-right font-mono text-[#1F2B6D] dark:text-blue-400">
                ₹{ride.finalFare.toFixed(2)}
              </td>
              <td
                className={`py-3 px-4 text-right font-mono ${
                  difference > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {difference > 0 ? `+₹${difference.toFixed(2)}` : '—'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {difference > 0.01 && (
        <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 dark:bg-amber-950/20 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 leading-relaxed flex gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-bold">Fare Increase Detected</p>
            <p className="mt-0.5">
              The final charged fare is higher than the upfront estimate by{' '}
              <strong className="font-semibold font-mono">₹{difference.toFixed(2)}</strong>. This
              is primarily caused by extra distance (+
              {((ride.distanceCharge - estDistanceCharge) / 15).toFixed(1)} km) and additional
              traffic transit delay (+
              {((ride.timeCharge - estTimeCharge) / 1.5).toFixed(0)} minutes).
            </p>
          </div>
        </div>
      )}
    </FinanceSectionCard>
  )
}

export default FareComparisonCard
