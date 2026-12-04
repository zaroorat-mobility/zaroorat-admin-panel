import React, { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Eye,
  RotateCcw,
  ShieldCheck,
  Ban,
} from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { Modal } from '@/shared/components/ui/Modal'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import {
  ExecutiveDateInput,
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import {
  usePricingReconciliation,
  useRecoverSettlementFailure,
  useSettlementFailures,
  useSweepStaleReservations,
  useWaiveSettlementFailure,
} from '../hooks'
import type { SettlementFailureDto } from '../api/governance.api'
import { PricingSuccessModal } from '../components/PricingSuccessModal'
import { SettlementFailureDetailsModal } from './components/SettlementFailureDetailsModal'
import { useToast } from '@/shared/context/toast'

type FailureStatusTab = 'OPEN' | 'RECOVERED' | 'WAIVED'

export const SettlementFailuresPage: React.FC = () => {
  const toast = useToast()
  const [statusFilter, setStatusFilter] = useState<FailureStatusTab>('OPEN')
  const [search, setSearch] = useState('')
  const [kindFilter, setKindFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [waiveTarget, setWaiveTarget] = useState<SettlementFailureDto | null>(null)
  const [waiveReason, setWaiveReason] = useState('')
  const [confirmWaiveOpen, setConfirmWaiveOpen] = useState(false)
  const [recoverTarget, setRecoverTarget] = useState<SettlementFailureDto | null>(null)
  const [confirmSweepOpen, setConfirmSweepOpen] = useState(false)
  const [detailFailure, setDetailFailure] = useState<SettlementFailureDto | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [successInfo, setSuccessInfo] = useState<{
    title: string
    message: string
  } | null>(null)

  const { data: failuresPage, isLoading, isFetching, refetch } = useSettlementFailures({
    status: statusFilter,
  })
  const {
    data: reconciliation,
    isFetching: reconFetching,
    refetch: refetchRecon,
  } = usePricingReconciliation()
  const recoverMutation = useRecoverSettlementFailure()
  const waiveMutation = useWaiveSettlementFailure()
  const sweepMutation = useSweepStaleReservations()

  const failures = failuresPage?.data ?? []

  const kindOptions = useMemo(() => {
    const kinds = Array.from(new Set(failures.map((f) => f.kind).filter(Boolean))).sort()
    return [
      { value: 'all', label: 'All failure kinds' },
      ...kinds.map((k) => ({ value: k, label: k })),
    ]
  }, [failures])

  const filteredFailures = useMemo(() => {
    const q = search.trim().toLowerCase()
    return failures.filter((f) => {
      if (kindFilter !== 'all' && f.kind !== kindFilter) return false
      if (dateFrom && f.createdAt.slice(0, 10) < dateFrom) return false
      if (dateTo && f.createdAt.slice(0, 10) > dateTo) return false
      if (q) {
        const hay = `${f.rideId} ${f.driverId} ${f.kind}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [dateFrom, dateTo, failures, kindFilter, search])

  const hasFilters = Boolean(search.trim() || kindFilter !== 'all' || dateFrom || dateTo)

  const handleRefresh = async () => {
    await Promise.allSettled([refetch(), refetchRecon()])
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleConfirmSweep = () => {
    sweepMutation.mutate(undefined, {
      onSuccess: (res) => {
        setConfirmSweepOpen(false)
        setSuccessInfo({
          title: 'Reservation Sweep Complete',
          message: `Released ${res.releasedCancelledCount} cancelled reservations; ${res.alertedCompletedRideIds.length} completed ride alerts processed.`,
        })
        void handleRefresh()
      },
      onError: (err) => {
        setConfirmSweepOpen(false)
        const e = err as { message?: string; response?: { data?: { error?: { message?: string } } } }
        toast.error(
          'Sweep Failed',
          e?.response?.data?.error?.message || e?.message || 'Could not complete reservation sweep.',
        )
      },
    })
  }

  const handleConfirmRecover = () => {
    if (!recoverTarget) return
    const target = recoverTarget
    recoverMutation.mutate(target.id, {
      onSuccess: () => {
        setRecoverTarget(null)
        setSuccessInfo({
          title: 'Settlement Recovered',
          message: `Ride ${target.rideId.slice(0, 8)} (${target.kind}) recovered and wallet/ledger cleared atomically.`,
        })
        void handleRefresh()
      },
      onError: (err) => {
        setRecoverTarget(null)
        const e = err as { message?: string; response?: { data?: { error?: { message?: string } } } }
        toast.error(
          'Recovery Failed',
          e?.response?.data?.error?.message || e?.message || 'Error recovering failure.',
        )
      },
    })
  }

  const handleConfirmWaive = () => {
    if (!waiveTarget || waiveReason.trim().length < 3) return
    const target = waiveTarget
    const reason = waiveReason.trim()
    waiveMutation.mutate(
      { id: target.id, reason },
      {
        onSuccess: () => {
          setConfirmWaiveOpen(false)
          setWaiveTarget(null)
          setWaiveReason('')
          setSuccessInfo({
            title: 'Settlement Failure Waived',
            message: `Waiver audit record written for ride ${target.rideId.slice(0, 8)}.`,
          })
          void handleRefresh()
        },
        onError: (err) => {
          setConfirmWaiveOpen(false)
          const e = err as { message?: string; response?: { data?: { error?: { message?: string } } } }
          toast.error(
            'Waiver Failed',
            e?.response?.data?.error?.message || e?.message || 'Could not record waiver.',
          )
        },
      },
    )
  }

  const tabs: ExecutiveTabItem[] = [
    { id: 'OPEN', label: 'Open Failures' },
    { id: 'RECOVERED', label: 'Recovered' },
    { id: 'WAIVED', label: 'Waived' },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Settlement Failures & Daily Reconciliation"
        description="Atomic ACID recovery for failed commission / GST recovery debits and live 6-invariant ledger verification."
        backTo="/pricing-management"
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching || reconFetching}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setConfirmSweepOpen(true)}
            loading={sweepMutation.isPending}
            icon={<RotateCcw className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
          >
            Sweep Stale Reservations
          </Button>
        }
      />

      {/* Live 6-Invariant Reconciliation Card */}
      <SectionCard
        title="Daily Reconciliation Invariants (All 6)"
        subtitle="Real-time accounting consistency checks across ledger entries"
        icon={
          reconciliation?.allPassed ? (
            <ShieldCheck className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />
          )
        }
        headerRight={
          reconciliation ? (
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                reconciliation.allPassed
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400'
                  : 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400'
              }`}
            >
              {reconciliation.allPassed ? 'ALL 6 INVARIANTS PASS' : 'ATTENTION REQUIRED'}
            </span>
          ) : undefined
        }
        bodyClassName="p-4 sm:p-5"
      >
        {reconciliation ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {reconciliation.invariants.map((inv) => (
              <div
                key={inv.name}
                className={`p-3 rounded-xl border text-xs ${
                  inv.passed
                    ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/15'
                    : 'border-rose-300 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/20'
                }`}
              >
                <div className="font-semibold text-slate-900 dark:text-slate-100">{inv.name}</div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                  Drift: ₹{inv.driftAmount.toFixed(2)} · Violations: {inv.violationCount}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">Checking reconciliation invariants...</p>
        )}
      </SectionCard>

      <PillTabs
        tabs={tabs}
        activeTab={statusFilter}
        onChange={(id) => setStatusFilter(id as FailureStatusTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setKindFilter('all')
          setDateFrom('')
          setDateTo('')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search by Ride ID, Driver ID, or failure kind..."
          className="lg:col-span-5"
        />
        <ExecutiveFilterSelect
          label="Failure Kind"
          value={kindFilter}
          onChange={setKindFilter}
          options={kindOptions}
          className="lg:col-span-3"
        />
        <ExecutiveDateInput
          label="From Date"
          placeholder="Start date"
          value={dateFrom}
          onChange={setDateFrom}
          className="lg:col-span-2"
        />
        <ExecutiveDateInput
          label="To Date"
          placeholder="End date"
          value={dateTo}
          onChange={setDateTo}
          className="lg:col-span-2"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title="Settlement Failure Queue"
        description="Audit and recover pending commission or GST settlement debits"
        count={filteredFailures.length}
        bodyClassName="p-4 sm:p-5"
      >
        {isLoading ? (
          <div className="py-10 text-center text-xs text-slate-400">
            Loading settlement failures...
          </div>
        ) : filteredFailures.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            {hasFilters
              ? 'No settlement failures match the selected filters.'
              : `No ${statusFilter.toLowerCase()} settlement failures found.`}
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredFailures.map((f) => (
              <div
                key={f.id}
                onClick={() => setDetailFailure(f)}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer hover:border-[#1F2B6D]/40 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="space-y-1 text-left">
                  <div className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="font-mono text-[#1F2B6D] dark:text-blue-400">
                      Ride {f.rideId.slice(0, 8)}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span>{f.kind}</span>
                    <span className="text-slate-300">·</span>
                    <span>₹{f.amount.toFixed(2)}</span>
                  </div>
                  <div className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                    Balance at attempt: ₹{f.balanceAtAttempt.toFixed(2)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Status: {f.status} · Driver: {f.driverId.slice(0, 8)} ·{' '}
                    {new Date(f.createdAt).toLocaleString()}
                  </div>
                </div>
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDetailFailure(f)}
                    icon={<Eye className="w-3.5 h-3.5" />}
                  >
                    Details
                  </Button>
                  {f.status === 'OPEN' && (
                    <>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        loading={recoverMutation.isPending && recoverTarget?.id === f.id}
                        disabled={recoverMutation.isPending}
                        onClick={() => setRecoverTarget(f)}
                        icon={<RotateCcw className="w-3.5 h-3.5" />}
                      >
                        Recover
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setWaiveTarget(f)
                          setWaiveReason('')
                        }}
                        icon={<Ban className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />}
                        className="text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                      >
                        Waive
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* Waiver Reason Modal */}
      <Modal
        isOpen={Boolean(waiveTarget)}
        onClose={() => {
          if (!waiveMutation.isPending && !confirmWaiveOpen) {
            setWaiveTarget(null)
            setWaiveReason('')
          }
        }}
        size="md"
        icon={<Ban className="w-5 h-5" />}
        title="Waive Settlement Failure"
        subtitle={
          waiveTarget
            ? `Ride ${waiveTarget.rideId.slice(0, 8)} · ₹${waiveTarget.amount.toFixed(2)}`
            : 'Provide audit justification'
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setWaiveTarget(null)
                setWaiveReason('')
              }}
              disabled={waiveMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={waiveReason.trim().length < 3 || waiveMutation.isPending}
              loading={waiveMutation.isPending}
              onClick={() => setConfirmWaiveOpen(true)}
            >
              Confirm Waiver
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-left">
          <Input
            label="Mandatory Finance Waiver Justification *"
            placeholder="e.g. Manual adjustment settled externally via finance ticket #402"
            value={waiveReason}
            onChange={(e) => setWaiveReason(e.target.value)}
            disabled={waiveMutation.isPending}
          />
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            This justification is written permanently to the financial reconciliation audit log.
          </p>
        </div>
      </Modal>

      <SettlementFailureDetailsModal
        failure={detailFailure}
        recoverPending={recoverMutation.isPending}
        onClose={() => setDetailFailure(null)}
        onRecover={(f) => setRecoverTarget(f)}
        onWaive={(f) => {
          setDetailFailure(null)
          setWaiveTarget(f)
          setWaiveReason('')
        }}
      />

      <ConfirmationModal
        isOpen={confirmSweepOpen}
        title="Sweep Stale Reservations?"
        description="Scans and releases stale cancelled commission reservations and flags any pending completed ride ledger alerts."
        confirmText="Run Sweep"
        variant="warning"
        loading={sweepMutation.isPending}
        onConfirm={handleConfirmSweep}
        onCancel={() => setConfirmSweepOpen(false)}
      />

      <ConfirmationModal
        isOpen={Boolean(recoverTarget)}
        title="Recover Settlement Failure?"
        description="Attempts an atomic wallet debit and ledger clearance for this failed settlement entry."
        itemName={
          recoverTarget
            ? `Ride ${recoverTarget.rideId.slice(0, 8)} · ₹${recoverTarget.amount.toFixed(2)}`
            : undefined
        }
        confirmText="Recover Atomically"
        variant="warning"
        loading={recoverMutation.isPending}
        onConfirm={handleConfirmRecover}
        onCancel={() => setRecoverTarget(null)}
      />

      <ConfirmationModal
        isOpen={confirmWaiveOpen}
        title="Permanently Waive Failure?"
        description="Marks this settlement failure as waived and writes an immutable audit log entry."
        itemName={
          waiveTarget
            ? `Ride ${waiveTarget.rideId.slice(0, 8)} · ₹${waiveTarget.amount.toFixed(2)}`
            : undefined
        }
        confirmText="Waive Failure"
        variant="danger"
        loading={waiveMutation.isPending}
        onConfirm={handleConfirmWaive}
        onCancel={() => setConfirmWaiveOpen(false)}
      />

      <PricingSuccessModal
        isOpen={Boolean(successInfo)}
        onClose={() => setSuccessInfo(null)}
        onPrimaryAction={() => setSuccessInfo(null)}
        title={successInfo?.title}
        message={successInfo?.message}
        primaryButtonText="Done"
      />
    </PageWrapper>
  )
}

export default SettlementFailuresPage
