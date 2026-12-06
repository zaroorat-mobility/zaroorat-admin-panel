import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { DriverBreakdownCard, useSettlementRunState } from '../components'
import {
  FinancePageHeader,
  FinanceSectionCard,
  FINANCE_INPUT_CLASS,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  FINANCE_PRIMARY_BTN_CLASS,
} from '../../components'
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  DollarSign,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react'
import type { SettlementBatch } from '../types'

const fmt = (n: number) =>
  `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const SettlementRunPage: React.FC = () => {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canExecuteSettlements = hasPermission(user, 'finance:execute')
  const [createdBatch, setCreatedBatch] = useState<{ batch: SettlementBatch; count: number } | null>(
    null,
  )

  const run = useSettlementRunState({
    onSuccess: (batch, count) => setCreatedBatch({ batch, count }),
  })

  if (!canExecuteSettlements) {
    return (
      <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
        <FinanceSectionCard
          title="Permission Required"
          subtitle="Generating settlement batches requires finance:execute permission."
          icon={<Calculator className="w-[18px] h-[18px]" />}
          bodyClassName="p-6 text-xs text-slate-600 dark:text-slate-300 space-y-3"
        >
          <p>Contact a Finance Administrator to generate or approve driver settlements.</p>
          <button
            type="button"
            onClick={() => navigate('/financial-operations/settlements')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Settlements</span>
          </button>
        </FinanceSectionCard>
      </PageWrapper>
    )
  }

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Generate Settlement Run"
        description="Calculate driver earnings, review deduction breakdowns, and finalize the settlement batch."
        backTo="/financial-operations/settlements"
        backTitle="Back to Settlements"
        actions={
          <button
            type="button"
            onClick={() => navigate('/financial-operations/settlements')}
            className={FINANCE_OUTLINE_BTN_CLASS}
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
            <span>Back to Settlements</span>
          </button>
        }
      />

      {/* Step 1: Period Selection */}
      {run.submitError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300"
        >
          {run.submitError}
        </div>
      )}

      <FinanceSectionCard
        title="1. Settlement Period"
        subtitle="Select the date range for driver earnings calculation."
        icon={<Calculator className="w-[18px] h-[18px]" />}
        bodyClassName="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 gap-4"
      >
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
      </FinanceSectionCard>

      {/* Step 2: Driver Search and Selection */}
      <FinanceSectionCard
        title="2. Search & Select Drivers"
        subtitle="Add verified driver partners to include in this payout batch."
        icon={<Users className="w-[18px] h-[18px]" />}
        bodyClassName="p-4 sm:p-5 space-y-4"
      >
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
            <div className="absolute z-20 w-full mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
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
      </FinanceSectionCard>

      {/* Step 3: Breakdown Preview */}
      {run.selectedDriverIds.length > 0 && (
        <>
          <InfoCardGrid cols={4} className="gap-3.5 w-full min-w-0">
            <InfoCard
              label="Total Gross Preview"
              value={fmt(run.totals.gross)}
              icon={DollarSign}
              variant="blue"
              subtitle={`${run.selectedDriversData.length} selected drivers`}
            />
            <InfoCard
              label="Commission Deducted"
              value={fmt(run.totals.commission)}
              icon={TrendingDown}
              variant="blue"
              subtitle="Platform fee deductions"
            />
            <InfoCard
              label="Bonuses & Incentives"
              value={fmt(run.totals.bonuses)}
              icon={TrendingUp}
              variant="blue"
              subtitle="Additional driver credits"
            />
            <InfoCard
              label="Net Batch Payable"
              value={fmt(run.totals.net)}
              icon={CheckCircle2}
              variant="blue"
              subtitle="Final payout amount"
            />
          </InfoCardGrid>

          <FinanceSectionCard
            title={`Driver Breakdown Calculations (${run.selectedDriverIds.length})`}
            subtitle="Per-driver earnings, commission, and adjustment reconciliation."
            icon={<Users className="w-[18px] h-[18px]" />}
            bodyClassName="p-4 sm:p-5"
          >
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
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
          </FinanceSectionCard>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/financial-operations/settlements')}
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void run.handleGenerate()}
              disabled={run.isPending || run.selectedDriversData.length === 0}
              className={FINANCE_PRIMARY_BTN_CLASS}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{run.isPending ? 'Generating…' : 'Confirm & Generate Batch'}</span>
            </button>
          </div>
        </>
      )}

      <SuccessModal
        isOpen={Boolean(createdBatch)}
        onClose={() => {
          setCreatedBatch(null)
          navigate('/financial-operations/settlements')
        }}
        title="Settlement Run Successful"
        message={`Settlement batch${createdBatch?.batch.batchNumber ? ` ${createdBatch.batch.batchNumber}` : ''} with ${createdBatch?.count ?? 0} drivers has been created in Draft status.`}
        primaryButtonText="View Settlement Batches"
        onPrimaryAction={() => {
          setCreatedBatch(null)
          navigate('/financial-operations/settlements')
        }}
        secondaryButtonText={createdBatch?.batch.id ? 'Inspect Batch Details' : undefined}
        onSecondaryAction={
          createdBatch?.batch.id
            ? () => {
                const targetId = createdBatch.batch.id
                setCreatedBatch(null)
                navigate(`/financial-operations/settlements/${targetId}`)
              }
            : undefined
        }
      />
    </PageWrapper>
  )
}

export default SettlementRunPage
