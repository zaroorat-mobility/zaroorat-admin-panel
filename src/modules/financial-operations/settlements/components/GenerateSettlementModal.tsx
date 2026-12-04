import React, { useCallback, useEffect, useState } from 'react'
import {
  CheckCircle2,
  DollarSign,
  Landmark,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import {
  useDriverBreakdown,
  useGenerateSettlement,
  useSearchDrivers,
} from '../hooks'
import {
  FinanceFormModal,
  FinanceSpecList,
  FinanceSpecRow,
  FINANCE_INPUT_CLASS,
} from '../../components'
import type { DriverSettlement, SettlementBatch } from '../types'

const fmt = (n: number) =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

interface UseSettlementRunStateOptions {
  resetTrigger?: unknown
  onSuccess?: (batch: SettlementBatch, driverCount: number) => void
}

export function useSettlementRunState({
  resetTrigger,
  onSuccess,
}: UseSettlementRunStateOptions = {}) {
  const generate = useGenerateSettlement()

  const today = new Date().toISOString().split('T')[0]
  const fifteenDaysAgo = new Date(Date.now() - 15 * 86400000).toISOString().split('T')[0]

  const [periodStart, setPeriodStart] = useState(fifteenDaysAgo)
  const [periodEnd, setPeriodEnd] = useState(today)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedDriverIds, setSelectedDriverIds] = useState<string[]>([])
  const [driverMap, setDriverMap] = useState<Record<string, DriverSettlement>>({})
  const [submitError, setSubmitError] = useState('')

  useEffect(() => {
    setPeriodStart(new Date(Date.now() - 15 * 86400000).toISOString().split('T')[0])
    setPeriodEnd(new Date().toISOString().split('T')[0])
    setSearchQuery('')
    setSelectedDriverIds([])
    setDriverMap({})
    setSubmitError('')
  }, [resetTrigger])

  const { data: searchResults = [] } = useSearchDrivers(searchQuery)

  const handleSelectDriver = (driverId: string) => {
    if (!selectedDriverIds.includes(driverId)) {
      setSelectedDriverIds((prev) => [...prev, driverId])
    }
    setSearchQuery('')
  }

  const handleRemoveDriver = (driverId: string) => {
    setSelectedDriverIds((prev) => prev.filter((id) => id !== driverId))
    setDriverMap((prev) => {
      const updated = { ...prev }
      delete updated[driverId]
      return updated
    })
  }

  const handleCalculated = useCallback((driverId: string, breakdown: DriverSettlement) => {
    setDriverMap((prev) => {
      if (prev[driverId]?.netPayable === breakdown.netPayable) return prev
      return { ...prev, [driverId]: breakdown }
    })
  }, [])

  const selectedDriversData = selectedDriverIds.map((id) => driverMap[id]).filter(Boolean)

  const totals = selectedDriversData.reduce(
    (acc, d) => ({
      gross: acc.gross + d.grossEarnings,
      commission: acc.commission + d.commissionAmount,
      refund: acc.refund + d.refundAdjustments,
      penalties: acc.penalties + d.penalties,
      bonuses: acc.bonuses + d.bonuses + d.incentives,
      net: acc.net + d.netPayable,
    }),
    { gross: 0, commission: 0, refund: 0, penalties: 0, bonuses: 0, net: 0 },
  )

  const handleGenerate = async () => {
    if (selectedDriversData.length === 0) return
    setSubmitError('')
    try {
      const created = await generate.mutateAsync({
        periodStart,
        periodEnd,
        drivers: selectedDriversData,
      })
      onSuccess?.(created, selectedDriversData.length)
    } catch (err) {
      const maybe = err as {
        response?: { data?: { error?: { message?: string }; message?: string } }
        message?: string
      }
      setSubmitError(
        maybe?.response?.data?.error?.message ||
          maybe?.response?.data?.message ||
          (err instanceof Error ? err.message : 'Failed to generate settlement batch.'),
      )
    }
  }

  return {
    periodStart,
    setPeriodStart,
    periodEnd,
    setPeriodEnd,
    searchQuery,
    setSearchQuery,
    searchResults,
    selectedDriverIds,
    driverMap,
    selectedDriversData,
    totals,
    submitError,
    isPending: generate.isPending,
    handleSelectDriver,
    handleRemoveDriver,
    handleCalculated,
    handleGenerate,
  }
}

export const DriverBreakdownCard: React.FC<{
  driverId: string
  periodStart: string
  periodEnd: string
  onRemove: () => void
  onCalculated: (data: DriverSettlement) => void
}> = ({ driverId, periodStart, periodEnd, onRemove, onCalculated }) => {
  const { data: breakdown, isLoading } = useDriverBreakdown(driverId, periodStart, periodEnd)

  useEffect(() => {
    if (breakdown) {
      onCalculated(breakdown)
    }
  }, [breakdown, onCalculated])

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col items-center justify-center min-h-[180px]">
        <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-[#1F2B6D] dark:border-blue-400" />
        <p className="text-xs text-slate-500 mt-3 font-mono">
          Reconciling ledger for {driverId}…
        </p>
      </div>
    )
  }

  if (!breakdown) return null

  const rows = [
    { label: 'Gross Earnings', amount: breakdown.grossEarnings, positive: true },
    {
      label: `Platform Commission (${breakdown.commissionPercent}%)`,
      amount: -breakdown.commissionAmount,
      positive: false,
    },
    { label: 'Refund Adjustments', amount: -breakdown.refundAdjustments, positive: false },
    { label: 'Penalties', amount: -breakdown.penalties, positive: false },
    {
      label: 'Bonuses & Incentives',
      amount: breakdown.bonuses + breakdown.incentives,
      positive: true,
    },
  ]

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm p-4 space-y-3 text-left text-xs">
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h4 className="font-bold text-[#1F2B6D] dark:text-white text-sm">
            {breakdown.driverName}
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
            {breakdown.totalTrips} trips · ID: {breakdown.driverId}
          </p>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="text-slate-400 hover:text-rose-500 rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          title="Remove from settlement run"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <FinanceSpecList>
        {rows.map((row) => (
          <FinanceSpecRow
            key={row.label}
            label={row.label}
            value={`${row.positive ? '+' : '-'}₹${Math.abs(row.amount).toFixed(2)}`}
            valueClassName={`font-mono ${
              row.positive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          />
        ))}
        <FinanceSpecRow
          highlight
          label="Net Payable"
          value={`₹${breakdown.netPayable.toFixed(2)}`}
          valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400 text-sm"
        />
      </FinanceSpecList>
    </div>
  )
}

interface GenerateSettlementModalProps {
  isOpen: boolean
  onClose: () => void
  onCreated?: (batch: SettlementBatch, driverCount: number) => void
}

export const GenerateSettlementModal: React.FC<GenerateSettlementModalProps> = ({
  isOpen,
  onClose,
  onCreated,
}) => {
  const run = useSettlementRunState({
    resetTrigger: isOpen,
    onSuccess: (batch, count) => {
      onClose()
      onCreated?.(batch, count)
    },
  })

  return (
    <FinanceFormModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<Landmark className="w-5 h-5" />}
      title="Generate Settlement Run"
      subtitle="Select settlement period, add driver partners, and preview net payouts."
      maxWidthClass="max-w-4xl"
      onSubmit={(e) => {
        e.preventDefault()
        void run.handleGenerate()
      }}
      submitLabel={run.isPending ? 'Generating Batch…' : 'Confirm & Generate Batch'}
      isSubmitting={run.isPending}
      submitDisabled={run.selectedDriversData.length === 0}
    >
      {run.submitError && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
        >
          {run.submitError}
        </div>
      )}

      {/* Period Dates */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Period Start
          </label>
          <input
            type="date"
            value={run.periodStart}
            onChange={(e) => run.setPeriodStart(e.target.value)}
            className={FINANCE_INPUT_CLASS}
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Period End
          </label>
          <input
            type="date"
            value={run.periodEnd}
            onChange={(e) => run.setPeriodEnd(e.target.value)}
            className={FINANCE_INPUT_CLASS}
          />
        </div>
      </div>

      {/* Driver Picker */}
      <div className="space-y-2.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Search &amp; Select Driver Partners <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
          <input
            type="text"
            placeholder="Search driver by name or ID (e.g. drv-driver-1)..."
            value={run.searchQuery}
            onChange={(e) => run.setSearchQuery(e.target.value)}
            className={`${FINANCE_INPUT_CLASS} pl-9`}
          />
          {run.searchQuery && run.searchResults.length > 0 && (
            <div className="absolute z-20 w-full mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {run.searchResults.map((result) => (
                <button
                  key={result.driverId}
                  type="button"
                  onClick={() => run.handleSelectDriver(result.driverId)}
                  className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium flex justify-between items-center cursor-pointer"
                >
                  <span className="font-bold text-[#1F2B6D] dark:text-white">
                    {result.driverName}
                  </span>
                  <span className="font-mono text-slate-500">{result.driverId}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {run.selectedDriverIds.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {run.selectedDriverIds.map((id) => {
              const name = run.driverMap[id]?.driverName || id
              return (
                <span
                  key={id}
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EFF6FF] dark:bg-blue-950/40 text-[#1F2B6D] dark:text-blue-300 border border-[#BFDBFE] dark:border-blue-900 text-xs font-bold"
                >
                  <span>
                    {name} <span className="font-mono font-normal">({id})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => run.handleRemoveDriver(id)}
                    className="text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    aria-label={`Remove ${name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </span>
              )
            })}
          </div>
        )}
      </div>

      {/* Live Preview Totals + Driver Cards */}
      {run.selectedDriverIds.length > 0 && (
        <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <InfoCardGrid cols={4} className="gap-3 w-full min-w-0">
            <InfoCard
              label="Total Gross"
              value={fmt(run.totals.gross)}
              icon={DollarSign}
              variant="blue"
              subtitle={`${run.selectedDriversData.length} drivers`}
            />
            <InfoCard
              label="Commission"
              value={fmt(run.totals.commission)}
              icon={TrendingDown}
              variant="blue"
              subtitle="Fee deductions"
            />
            <InfoCard
              label="Bonuses"
              value={fmt(run.totals.bonuses)}
              icon={TrendingUp}
              variant="blue"
              subtitle="Reward credits"
            />
            <InfoCard
              label="Net Payable"
              value={fmt(run.totals.net)}
              icon={CheckCircle2}
              variant="blue"
              subtitle="Final batch total"
            />
          </InfoCardGrid>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {run.selectedDriverIds.map((driverId) => (
              <DriverBreakdownCard
                key={driverId}
                driverId={driverId}
                periodStart={run.periodStart}
                periodEnd={run.periodEnd}
                onRemove={() => run.handleRemoveDriver(driverId)}
                onCalculated={(breakdown) => run.handleCalculated(driverId, breakdown)}
              />
            ))}
          </div>
        </div>
      )}
    </FinanceFormModal>
  )
}

export default GenerateSettlementModal
