import React, { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { SHOW_LEGACY_PAYOUT_SURFACES } from '../../navigation'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { useToast } from '@/shared/context/toast'
import {
  FinanceDetailsModal,
  FinanceFilterBar,
  FinanceFormModal,
  FinancePageHeader,
  FinanceSearchInput,
  FinanceSectionCard,
  FinanceServerPagination,
  FinanceStatusPill,
  FinanceUnderlineTabs,
  FINANCE_OUTLINE_BTN_CLASS,
  FINANCE_PAGE_WRAPPER_CLASS,
  FINANCE_PRIMARY_BTN_CLASS,
  formatFinanceTimestamp,
  type FinancePillTone,
  type FinanceTabItem,
} from '../../components'
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  CreditCard,
  Lock,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Wallet,
  XCircle,
} from 'lucide-react'
import {
  useAdjustCommissionWallet,
  useCommissionWallets,
  useCommissionWalletTxns,
  useCreateRechargeOption,
  useCreateSubscriptionPlan,
  useDriverSubscriptions,
  useDriverWalletReservations,
  useRechargeOptions,
  useRecoverSettlementFailure,
  useReleaseDriverReservation,
  useSetRechargeOptionStatus,
  useSetSubscriptionPlanStatus,
  useSettlementFailures,
  useSubscriptionPlans,
  useUpdateRechargeOption,
  useUpdateSubscriptionPlan,
  useWaiveSettlementFailure,
} from '../hooks'
import type {
  CommissionWalletItem,
  DriverSubscriptionItem,
  DriverWalletReservationItem,
  SettlementFailureItem,
  SubscriptionPlanSummary,
  WalletRechargeOptionItem,
} from '../types'

type MonetizationTab = 'wallets' | 'recoveries' | 'subscriptions' | 'recharge-packs'

const VALID_TABS: readonly MonetizationTab[] = [
  'wallets',
  'recoveries',
  'subscriptions',
  'recharge-packs',
]

const parseMonetizationTab = (value: string | null): MonetizationTab =>
  value && (VALID_TABS as readonly string[]).includes(value)
    ? (value as MonetizationTab)
    : 'wallets'

const extractApiErrorMessage = (err: unknown, fallback: string): string => {
  const maybe = err as {
    response?: { data?: { error?: { message?: string }; message?: string } }
    message?: string
  }
  return (
    maybe?.response?.data?.error?.message ||
    maybe?.response?.data?.message ||
    (err instanceof Error ? err.message : fallback)
  )
}

export const DriverMonetizationPage: React.FC = () => {
  const navigate = useNavigate()
  const { error } = useToast()
  const user = useAuthStore((s) => s.user)
  const canExecuteFinance = hasPermission(user, 'finance:execute')
  const [searchParams, setSearchParams] = useSearchParams()
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const [activeTab, setActiveTab] = useState<MonetizationTab>(() =>
    parseMonetizationTab(searchParams.get('tab')),
  )
  const [walletSearch, setWalletSearch] = useState(() => searchParams.get('search') || '')
  const [walletStatus, setWalletStatus] = useState<'all' | 'active' | 'blocked' | 'holds'>('all')
  const [subStatus, setSubStatus] = useState('all')
  const [failureStatus, setFailureStatus] = useState('OPEN')
  const [walletPage, setWalletPage] = useState(1)
  const [failurePage, setFailurePage] = useState(1)
  const [subPage, setSubPage] = useState(1)
  const [limit] = useState(20)
  const [lastUpdated, setLastUpdated] = useState(() => formatFinanceTimestamp())

  const [historyDriver, setHistoryDriver] = useState<{
    driverId: string
    driverName: string
  } | null>(null)
  const [historyTab, setHistoryTab] = useState<'txns' | 'holds'>('txns')
  const [releaseTarget, setReleaseTarget] = useState<DriverWalletReservationItem | null>(null)
  const [releaseReason, setReleaseReason] = useState('')
  const [releaseError, setReleaseError] = useState('')

  const [adjustTarget, setAdjustTarget] = useState<CommissionWalletItem | null>(null)
  const [adjustDirection, setAdjustDirection] = useState<'CREDIT' | 'DEBIT'>('CREDIT')
  const [adjustAmount, setAdjustAmount] = useState('')
  const [adjustReason, setAdjustReason] = useState('')
  const [adjustError, setAdjustError] = useState('')

  const [planModal, setPlanModal] = useState<{
    mode: 'create' | 'edit'
    id?: string
    name: string
    billingPeriod: 'DAILY' | 'WEEKLY' | 'MONTHLY'
    price: string
  } | null>(null)
  const [planError, setPlanError] = useState('')

  const [packModal, setPackModal] = useState<{
    mode: 'create' | 'edit'
    id?: string
    amount: string
    label: string
    sortOrder: string
  } | null>(null)
  const [packError, setPackError] = useState('')

  const [waiveTarget, setWaiveTarget] = useState<SettlementFailureItem | null>(null)
  const [waiveReason, setWaiveReason] = useState('')

  useEffect(() => {
    setActiveTab(parseMonetizationTab(searchParams.get('tab')))
    const urlSearch = searchParams.get('search')
    if (urlSearch !== null) {
      setWalletSearch(urlSearch)
    }
  }, [searchParams])

  const walletsQuery = useCommissionWallets({
    search: walletSearch.trim() || undefined,
    status: walletStatus !== 'all' ? walletStatus : undefined,
    limit,
    page: walletPage,
  })
  const failuresQuery = useSettlementFailures({
    status: failureStatus,
    limit,
    page: failurePage,
  })
  const plansQuery = useSubscriptionPlans()
  const subsQuery = useDriverSubscriptions({
    status: subStatus,
    limit,
    page: subPage,
  })
  const rechargeOptionsQuery = useRechargeOptions()
  const txnsQuery = useCommissionWalletTxns(historyDriver?.driverId ?? '')
  const reservationsQuery = useDriverWalletReservations(historyDriver?.driverId ?? '')

  const adjustMutation = useAdjustCommissionWallet()
  const releaseMutation = useReleaseDriverReservation()
  const recoverMutation = useRecoverSettlementFailure()
  const waiveMutation = useWaiveSettlementFailure()
  const createPlanMutation = useCreateSubscriptionPlan()
  const updatePlanMutation = useUpdateSubscriptionPlan()
  const setPlanStatusMutation = useSetSubscriptionPlanStatus()
  const createPackMutation = useCreateRechargeOption()
  const updatePackMutation = useUpdateRechargeOption()
  const setPackStatusMutation = useSetRechargeOptionStatus()

  const wallets = walletsQuery.data?.data ?? []
  const failures = failuresQuery.data?.data ?? []
  const plans = plansQuery.data ?? []
  const subs = subsQuery.data?.data ?? []
  const rechargePacks = rechargeOptionsQuery.data?.data ?? []
  const rechargeBounds = rechargeOptionsQuery.data?.bounds
  const reservations = reservationsQuery.data ?? []
  const activeReservationsCount = reservations.filter((r) => r.status === 'ACTIVE').length

  const isFetching =
    walletsQuery.isFetching ||
    failuresQuery.isFetching ||
    plansQuery.isFetching ||
    subsQuery.isFetching ||
    rechargeOptionsQuery.isFetching

  const handleRefresh = async () => {
    await Promise.allSettled([
      walletsQuery.refetch(),
      failuresQuery.refetch(),
      plansQuery.refetch(),
      subsQuery.refetch(),
      rechargeOptionsQuery.refetch(),
    ])
    setLastUpdated(formatFinanceTimestamp())
  }

  const handleTabChange = (nextRaw: string) => {
    const next = parseMonetizationTab(nextRaw)
    setActiveTab(next)
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('tab', next)
    setSearchParams(nextParams)
  }

  const handleRecover = (failure: SettlementFailureItem) => {
    recoverMutation.mutate(failure.id, {
      onSuccess: () => {
        setSuccessNotice({
          title: 'Pending Fee Recovered',
          message: `Successfully deducted ₹${(failure.amount ?? 0).toFixed(2)} from driver's commission wallet.`,
        })
      },
      onError: (err) => {
        error(
          'Recovery failed',
          extractApiErrorMessage(err, 'Driver wallet may not have enough balance yet.'),
        )
      },
    })
  }

  const handleWaiveSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!waiveTarget || !waiveReason.trim()) return
    waiveMutation.mutate(
      { id: waiveTarget.id, reason: waiveReason.trim() },
      {
        onSuccess: () => {
          const amt = waiveTarget.amount ?? 0
          setWaiveTarget(null)
          setWaiveReason('')
          setSuccessNotice({
            title: 'Pending Fee Waived',
            message: `Pending due of ₹${amt.toFixed(2)} has been written off.`,
          })
        },
        onError: (err) => {
          error('Waive failed', extractApiErrorMessage(err, 'Unable to waive entry'))
        },
      },
    )
  }

  const handleAdjustSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!adjustTarget || !canExecuteFinance) return
    const parsedAmount = Number(adjustAmount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setAdjustError('Enter a valid amount greater than 0.')
      return
    }
    if (adjustReason.trim().length < 3) {
      setAdjustError('Reason must be at least 3 characters.')
      return
    }
    setAdjustError('')
    adjustMutation.mutate(
      {
        driverId: adjustTarget.driverId,
        direction: adjustDirection,
        amount: parsedAmount,
        reason: adjustReason.trim(),
      },
      {
        onSuccess: () => {
          const verb = adjustDirection === 'CREDIT' ? 'Credited' : 'Debited'
          const name = adjustTarget.driverName
          setAdjustTarget(null)
          setAdjustAmount('')
          setAdjustReason('')
          setSuccessNotice({
            title: `Wallet ${verb}`,
            message: `${verb} ₹${parsedAmount.toFixed(2)} ${adjustDirection === 'CREDIT' ? 'to' : 'from'} ${name}'s commission wallet.`,
          })
        },
        onError: (err) => {
          const msg = extractApiErrorMessage(err, 'Unable to adjust commission wallet')
          setAdjustError(msg)
          error('Adjustment failed', msg)
        },
      },
    )
  }

  const handleReleaseSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!historyDriver || !releaseTarget || !canExecuteFinance) return
    if (releaseReason.trim().length < 3) {
      setReleaseError('Reason must be at least 3 characters.')
      return
    }
    setReleaseError('')
    releaseMutation.mutate(
      {
        driverId: historyDriver.driverId,
        rideId: releaseTarget.rideId,
        reason: releaseReason.trim(),
      },
      {
        onSuccess: () => {
          const code = releaseTarget.rideCode
          setReleaseTarget(null)
          setReleaseReason('')
          void reservationsQuery.refetch()
          setSuccessNotice({
            title: 'Ride Hold Released',
            message: `Released reservation hold on ride ${code}.`,
          })
        },
        onError: (err) => {
          const msg = extractApiErrorMessage(err, 'Unable to release ride hold')
          setReleaseError(msg)
          error('Release failed', msg)
        },
      },
    )
  }

  const handlePlanSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!planModal || !canExecuteFinance) return
    const parsedPrice = Number(planModal.price)
    if (planModal.name.trim().length < 2) {
      setPlanError('Plan name must be at least 2 characters.')
      return
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setPlanError('Price must be greater than 0.')
      return
    }
    setPlanError('')
    if (planModal.mode === 'create') {
      createPlanMutation.mutate(
        {
          name: planModal.name.trim(),
          billingPeriod: planModal.billingPeriod,
          price: parsedPrice,
        },
        {
          onSuccess: () => {
            const createdName = planModal.name.trim()
            setPlanModal(null)
            setSuccessNotice({
              title: 'Subscription Plan Created',
              message: `${createdName} (₹${parsedPrice.toFixed(0)} · ${planModal.billingPeriod}) is now active.`,
            })
          },
          onError: (err) => {
            setPlanError(extractApiErrorMessage(err, 'Unable to create plan'))
          },
        },
      )
    } else if (planModal.id) {
      updatePlanMutation.mutate(
        {
          id: planModal.id,
          name: planModal.name.trim(),
          billingPeriod: planModal.billingPeriod,
          price: parsedPrice,
        },
        {
          onSuccess: () => {
            const updatedName = planModal.name.trim()
            setPlanModal(null)
            setSuccessNotice({
              title: 'Subscription Plan Updated',
              message: `Updated ${updatedName} cleanly.`,
            })
          },
          onError: (err) => {
            setPlanError(extractApiErrorMessage(err, 'Unable to update plan'))
          },
        },
      )
    }
  }

  const handlePackSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!packModal || !canExecuteFinance) return
    const parsedAmount = Number(packModal.amount)
    const parsedSort = Number(packModal.sortOrder || '0')
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setPackError('Enter a valid pack amount greater than 0.')
      return
    }
    if (!Number.isFinite(parsedSort) || parsedSort < 0) {
      setPackError('Sort order must be 0 or greater.')
      return
    }
    setPackError('')
    const payload = {
      amount: parsedAmount,
      label: packModal.label.trim() || null,
      sortOrder: parsedSort,
    }
    if (packModal.mode === 'create') {
      createPackMutation.mutate(payload, {
        onSuccess: () => {
          setPackModal(null)
          setSuccessNotice({
            title: 'Recharge Pack Added',
            message: `Quick pack for ₹${parsedAmount.toFixed(0)} is now active in Driver App.`,
          })
        },
        onError: (err) => {
          setPackError(extractApiErrorMessage(err, 'Unable to create recharge pack'))
        },
      })
    } else if (packModal.id) {
      updatePackMutation.mutate(
        { id: packModal.id, ...payload },
        {
          onSuccess: () => {
            setPackModal(null)
            setSuccessNotice({
              title: 'Recharge Pack Updated',
              message: `Updated quick recharge pack to ₹${parsedAmount.toFixed(0)}.`,
            })
          },
          onError: (err) => {
            setPackError(extractApiErrorMessage(err, 'Unable to update recharge pack'))
          },
        },
      )
    }
  }

  const handleTogglePlanStatus = (plan: SubscriptionPlanSummary) => {
    if (!canExecuteFinance) return
    const nextStatus = plan.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    setPlanStatusMutation.mutate(
      { id: plan.id, status: nextStatus },
      {
        onSuccess: () => {
          setSuccessNotice({
            title: `Plan ${nextStatus === 'ACTIVE' ? 'Activated' : 'Deactivated'}`,
            message: `${plan.name} is now ${nextStatus}.`,
          })
        },
        onError: (err) => {
          error('Status update failed', extractApiErrorMessage(err, 'Unable to update plan status'))
        },
      },
    )
  }

  const handleTogglePackStatus = (pack: WalletRechargeOptionItem) => {
    if (!canExecuteFinance) return
    const nextStatus = pack.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'
    setPackStatusMutation.mutate(
      { id: pack.id, status: nextStatus },
      {
        onSuccess: () => {
          setSuccessNotice({
            title: `Pack ${nextStatus === 'ACTIVE' ? 'Activated' : 'Deactivated'}`,
            message: `₹${pack.amount.toFixed(0)} recharge pack is now ${nextStatus}.`,
          })
        },
        onError: (err) => {
          error('Status update failed', extractApiErrorMessage(err, 'Unable to update pack status'))
        },
      },
    )
  }

  const tabs: FinanceTabItem[] = [
    {
      id: 'wallets',
      label: 'Prepaid Commission Wallets',
      count: walletsQuery.data?.meta?.totalCount ?? wallets.length,
      icon: Wallet,
    },
    {
      id: 'recoveries',
      label: 'Pending Fee Recoveries',
      count:
        failureStatus === 'OPEN'
          ? (failuresQuery.data?.meta?.totalCount ?? failures.length)
          : failures.filter((f) => f.status === 'OPEN').length,
      icon: AlertTriangle,
    },
    {
      id: 'subscriptions',
      label: 'Subscriptions & Plans',
      count: subsQuery.data?.meta?.totalCount ?? subs.length,
      icon: CreditCard,
    },
    {
      id: 'recharge-packs',
      label: 'Recharge Packs',
      count: rechargePacks.length,
      icon: Package,
    },
  ]

  const walletColumns: DataTableColumn<CommissionWalletItem>[] = [
    {
      key: 'driverName',
      label: 'Driver',
      sortable: true,
      align: 'left',
      render: (_, row) => (
        <div>
          <span className="font-bold text-xs text-[#1F2B6D] dark:text-white block">
            {row.driverName}
          </span>
          <span className="text-[11px] font-mono text-slate-400">{row.driverCode}</span>
        </div>
      ),
    },
    {
      key: 'paymentModel',
      label: 'Plan Type',
      align: 'center',
      render: (val: string | null) => (
        <FinanceStatusPill
          label={val ?? 'NOT SET'}
          tone={val === 'COMMISSION' ? 'blue' : val === 'SUBSCRIPTION' ? 'purple' : 'slate'}
          showDot={false}
        />
      ),
    },
    {
      key: 'balance',
      label: 'Available Balance',
      sortable: true,
      align: 'right',
      render: (val: number, row) => {
        const available = row.availableBalance ?? val
        const reserved = row.reservedBalance ?? 0
        return (
          <div className="text-right">
            <span
              className={`font-mono font-bold text-xs ${
                row.canCoverCommission ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              ₹{available.toFixed(2)}
            </span>
            {reserved > 0 && (
              <div className="text-[10px] font-mono text-amber-600 dark:text-amber-400">
                Hold: ₹{reserved.toFixed(2)}
              </div>
            )}
          </div>
        )
      },
    },
    {
      key: 'totals',
      label: 'Total Recharged',
      align: 'right',
      render: (_, row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">
          ₹{(row.totals?.recharged ?? 0).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'driverId',
      label: 'Commission + GST Used',
      align: 'right',
      render: (_, row) => (
        <div className="text-right">
          <span className="font-mono text-xs text-slate-600 dark:text-slate-300 block">
            -₹{(row.totals?.commissionDeducted ?? 0).toFixed(2)}
          </span>
          {(row.totals?.gstRecovered ?? 0) > 0 && (
            <span className="font-mono text-[10px] text-slate-400">
              GST -₹{(row.totals?.gstRecovered ?? 0).toFixed(2)}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'canCoverCommission',
      label: 'Ride Status',
      align: 'center',
      render: (val: boolean) => (
        <FinanceStatusPill
          label={val ? 'Can Take Commission Rides' : 'Zero Balance (Blocked)'}
          tone={val ? 'emerald' : 'rose'}
        />
      ),
    },
    {
      key: 'lastTransactionAt',
      label: 'Actions',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-2">
          {canExecuteFinance && (
            <button
              type="button"
              onClick={() => {
                setAdjustTarget(row)
                setAdjustDirection('CREDIT')
                setAdjustAmount('')
                setAdjustReason('')
                setAdjustError('')
              }}
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3 h-3" />
              <span>Adjust Balance</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setHistoryDriver({ driverId: row.driverId, driverName: row.driverName })
              setHistoryTab('txns')
              setReleaseTarget(null)
              setReleaseReason('')
              setReleaseError('')
            }}
            className="text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
          >
            History & Holds
          </button>
          <button
            type="button"
            onClick={() =>
              navigate(
                SHOW_LEGACY_PAYOUT_SURFACES
                  ? `/financial-operations/settlements/drivers/${row.driverId}`
                  : `/financial-operations/driver-statement/${row.driverId}`,
              )
            }
            className="text-xs font-semibold text-slate-500 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
          >
            <BookOpen className="w-3 h-3" />
            <span>Statement</span>
          </button>
        </div>
      ),
    },
  ]

  const failureColumns: DataTableColumn<SettlementFailureItem>[] = [
    {
      key: 'kind',
      label: 'Fee Type / Driver',
      align: 'left',
      render: (val: string, row) => (
        <div>
          <span className="font-bold text-xs text-[#1F2B6D] dark:text-white block">
            {val === 'GST_RECOVERY' ? 'GST Recovery Due' : 'Ride Commission Due'}
          </span>
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 block">
            {row.driverName ? `${row.driverName}` : `Driver ${row.driverId.slice(0, 8)}`}
            {row.driverCode ? ` (${row.driverCode})` : ''}
          </span>
          <span className="text-[11px] font-mono text-slate-400">
            Ride: {row.rideCode || row.rideId.slice(0, 8)}
          </span>
        </div>
      ),
    },
    {
      key: 'amount',
      label: 'Amount Owed',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono font-bold text-xs text-rose-600 dark:text-rose-400">
          ₹{(val ?? 0).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'balanceAtAttempt',
      label: 'Available / At Failure',
      align: 'right',
      render: (val: number, row) => (
        <div className="text-right">
          {row.currentAvailableBalance !== undefined && (
            <span
              className={`font-mono font-bold text-xs block ${
                row.canCollectNow ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
              }`}
            >
              Now: ₹{row.currentAvailableBalance.toFixed(2)}
            </span>
          )}
          <span className="font-mono text-[11px] text-slate-400">
            Then: ₹{(val ?? 0).toFixed(2)}
          </span>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => {
        const tone: FinancePillTone =
          val === 'RECOVERED' ? 'emerald' : val === 'WAIVED' ? 'blue' : 'amber'
        const label =
          val === 'OPEN' ? 'Pending Recovery' : val === 'RECOVERED' ? 'Collected' : 'Waived'
        return <FinanceStatusPill label={label} tone={tone} />
      },
    },
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_, row) =>
        row.status === 'OPEN' ? (
          canExecuteFinance ? (
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                disabled={recoverMutation.isPending || row.canCollectNow === false}
                title={
                  row.canCollectNow === false
                    ? 'Insufficient available commission wallet balance'
                    : 'Collect pending fee from driver commission wallet'
                }
                onClick={() => handleRecover(row)}
                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Collect Now</span>
              </button>
              <button
                type="button"
                onClick={() => setWaiveTarget(row)}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <XCircle className="w-3 h-3" />
                <span>Waive</span>
              </button>
            </div>
          ) : (
            <span className="text-[11px] text-slate-400">Read-only</span>
          )
        ) : (
          <span className="text-[11px] text-slate-400">
            {row.waiverReason || (row.resolvedAt ? new Date(row.resolvedAt).toLocaleDateString('en-IN') : 'Closed')}
          </span>
        ),
    },
  ]

  const packColumns: DataTableColumn<WalletRechargeOptionItem>[] = [
    {
      key: 'label',
      label: 'Pack Label',
      align: 'left',
      render: (val: string | null) => (
        <span className="font-bold text-xs text-[#1F2B6D] dark:text-white">
          {val || 'Standard Top-Up Pack'}
        </span>
      ),
    },
    {
      key: 'amount',
      label: 'Recharge Amount',
      sortable: true,
      align: 'right',
      render: (val: number) => (
        <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
          ₹{val.toFixed(2)}
        </span>
      ),
    },
    {
      key: 'sortOrder',
      label: 'Sort Order',
      sortable: true,
      align: 'center',
      render: (val: number) => <span className="font-mono text-xs text-slate-500">{val}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => (
        <FinanceStatusPill label={val} tone={val === 'ACTIVE' ? 'emerald' : 'slate'} />
      ),
    },
    {
      key: 'id',
      label: 'Actions',
      align: 'right',
      render: (_, row) =>
        canExecuteFinance ? (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setPackError('')
                setPackModal({
                  mode: 'edit',
                  id: row.id,
                  amount: String(row.amount),
                  label: row.label ?? '',
                  sortOrder: String(row.sortOrder),
                })
              }}
              className="text-xs font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Pencil className="w-3 h-3" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              disabled={setPackStatusMutation.isPending}
              onClick={() => handleTogglePackStatus(row)}
              className={`text-xs font-semibold hover:underline cursor-pointer ${
                row.status === 'ACTIVE' ? 'text-amber-600' : 'text-emerald-600'
              }`}
            >
              {row.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-slate-400">Read-only</span>
        ),
    },
  ]

  const subColumns: DataTableColumn<DriverSubscriptionItem>[] = [
    {
      key: 'driverName',
      label: 'Driver',
      align: 'left',
      render: (_, row) => (
        <div>
          <span className="font-bold text-xs text-[#1F2B6D] dark:text-white block">
            {row.driverName}
          </span>
          <span className="text-[11px] font-mono text-slate-400">{row.driverCode}</span>
        </div>
      ),
    },
    {
      key: 'planName',
      label: 'Subscription Plan',
      align: 'left',
      render: (val: string, row) => (
        <div className="text-xs">
          <span className="font-semibold text-slate-800 dark:text-slate-200 block">{val}</span>
          <span className="text-[11px] text-slate-400">{row.billingPeriod}</span>
        </div>
      ),
    },
    {
      key: 'paidAmount',
      label: 'Amount Paid',
      align: 'right',
      render: (val: number | null, row) => (
        <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-white">
          ₹{(val ?? row.currentPlanPrice).toFixed(2)}
        </span>
      ),
    },
    {
      key: 'expiryDate',
      label: 'Expires On',
      align: 'left',
      render: (val: string | null) =>
        val ? (
          <span className="font-mono text-xs text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
            <Calendar className="w-3 h-3 text-slate-400" />
            {new Date(val).toLocaleDateString('en-IN')}
          </span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: string) => (
        <FinanceStatusPill
          label={val}
          tone={val === 'ACTIVE' ? 'emerald' : val === 'EXPIRED' ? 'slate' : 'amber'}
        />
      ),
    },
  ]

  return (
    <PageWrapper className={FINANCE_PAGE_WRAPPER_CLASS}>
      <FinancePageHeader
        title="Driver Wallets & Plans"
        description="Track prepaid commission wallets, manage manual adjustments and ride holds, recover missed fees, and configure subscription plans & recharge packs."
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() =>
                navigate(
                  SHOW_LEGACY_PAYOUT_SURFACES
                    ? '/financial-operations/settlements/drivers'
                    : '/financial-operations/driver-statement',
                )
              }
              className={FINANCE_OUTLINE_BTN_CLASS}
            >
              <BookOpen className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
              <span>Driver Statement</span>
            </button>
            {canExecuteFinance && activeTab === 'subscriptions' && (
              <button
                type="button"
                onClick={() => {
                  setPlanError('')
                  setPlanModal({
                    mode: 'create',
                    name: '',
                    billingPeriod: 'WEEKLY',
                    price: '',
                  })
                }}
                className={FINANCE_PRIMARY_BTN_CLASS}
              >
                <Plus className="w-4 h-4" />
                <span>Create Plan</span>
              </button>
            )}
            {canExecuteFinance && activeTab === 'recharge-packs' && (
              <button
                type="button"
                onClick={() => {
                  setPackError('')
                  setPackModal({
                    mode: 'create',
                    amount: '',
                    label: '',
                    sortOrder: String(rechargePacks.length),
                  })
                }}
                className={FINANCE_PRIMARY_BTN_CLASS}
              >
                <Plus className="w-4 h-4" />
                <span>New Recharge Pack</span>
              </button>
            )}
            {SHOW_LEGACY_PAYOUT_SURFACES && (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/financial-operations/driver-wallets')}
                  className={FINANCE_OUTLINE_BTN_CLASS}
                >
                  <Wallet className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                  <span>Driver Earnings Wallets</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/financial-operations/payouts')}
                  className={FINANCE_OUTLINE_BTN_CLASS}
                >
                  <Wallet className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                  <span>Go to Payouts</span>
                </button>
              </>
            )}
          </div>
        }
      />

      <InfoCardGrid cols={3} className="gap-3.5 w-full min-w-0">
        <InfoCard
          label="Commission Wallets Tracked"
          value={walletsQuery.data?.meta?.totalCount ?? wallets.length}
          icon={Wallet}
          variant="blue"
          subtitle="Prepaid recharge accounts"
        />
        <InfoCard
          label="Pending Fee Recoveries"
          value={
            failureStatus === 'OPEN'
              ? (failuresQuery.data?.meta?.totalCount ?? failures.length)
              : failures.filter((f) => f.status === 'OPEN').length
          }
          icon={AlertTriangle}
          variant="blue"
          subtitle="Uncollected commission or GST dues"
        />
        <InfoCard
          label="Active Subscription Plans"
          value={plans.filter((p) => p.status === 'ACTIVE').length}
          icon={CheckCircle2}
          variant="blue"
          subtitle={`${plans.reduce((s, p) => s + p.activeSubscribers, 0)} subscribed drivers`}
        />
      </InfoCardGrid>

      <FinanceUnderlineTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={handleTabChange}
      />

      {activeTab === 'wallets' && (
        <FinanceSectionCard
          title={`PREPAID COMMISSION WALLETS (${walletsQuery.data?.meta?.totalCount ?? wallets.length})`}
          subtitle="Drivers top up this wallet before accepting commission rides. Click History & Holds for transactions and ride reservations."
          icon={<Wallet className="w-[18px] h-[18px]" />}
          headerRight={
            <div className="flex items-center gap-1.5 flex-wrap">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Can Ride' },
                  { id: 'blocked', label: 'Blocked (Zero)' },
                  { id: 'holds', label: 'With Ride Holds' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setWalletStatus(s.id)
                    setWalletPage(1)
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    walletStatus === s.id
                      ? 'bg-[#1F2B6D] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          }
        >
          <div className="p-4 border-b border-slate-100 dark:border-slate-800">
            <FinanceFilterBar
              hasActiveFilters={Boolean(walletSearch.trim() || walletStatus !== 'all')}
              onReset={() => {
                setWalletSearch('')
                setWalletStatus('all')
                setWalletPage(1)
              }}
            >
              <FinanceSearchInput
                value={walletSearch}
                onChange={(val) => {
                  setWalletSearch(val)
                  setWalletPage(1)
                }}
                placeholder="Search by driver name, code, or phone..."
                className="lg:col-span-12"
              />
            </FinanceFilterBar>
          </div>
          <DataTable
            columns={walletColumns}
            data={wallets}
            compact={true}
            isLoading={walletsQuery.isLoading}
            isError={walletsQuery.isError}
            onRetry={() => void walletsQuery.refetch()}
            selectable={false}
            hideToolbar={true}
            hidePagination={true}
            className="border-0 shadow-none rounded-none bg-transparent"
            resultLabel="wallets"
            emptyState={{
              title: 'No commission wallets yet',
              description: 'Driver prepaid commission wallets will appear once drivers select Commission mode or recharge.',
            }}
          />
          <FinanceServerPagination
            currentPage={walletsQuery.data?.meta?.currentPage ?? walletPage}
            pageSize={walletsQuery.data?.meta?.pageSize ?? limit}
            totalCount={walletsQuery.data?.meta?.totalCount ?? wallets.length}
            totalPages={walletsQuery.data?.meta?.totalPages ?? 1}
            onPageChange={setWalletPage}
            label="wallets"
          />
        </FinanceSectionCard>
      )}

      {activeTab === 'recoveries' && (
        <FinanceSectionCard
          title={`PENDING FEE RECOVERIES (${failuresQuery.data?.meta?.totalCount ?? failures.length})`}
          subtitle="If a ride finished with insufficient commission wallet balance, you can collect it once the driver recharges or waive it."
          icon={<AlertTriangle className="w-[18px] h-[18px]" />}
          headerRight={
            <div className="flex items-center gap-1.5">
              {(['OPEN', 'RECOVERED', 'WAIVED', 'all'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setFailureStatus(s)
                    setFailurePage(1)
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    failureStatus === s
                      ? 'bg-[#1F2B6D] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s === 'all' ? 'All' : s}
                </button>
              ))}
            </div>
          }
        >
          <DataTable
            columns={failureColumns}
            data={failures}
            compact={true}
            isLoading={failuresQuery.isLoading}
            isError={failuresQuery.isError}
            onRetry={() => void failuresQuery.refetch()}
            selectable={false}
            hideToolbar={true}
            hidePagination={true}
            className="border-0 shadow-none rounded-none bg-transparent"
            resultLabel="recoveries"
            emptyState={{
              title: 'All caught up!',
              description: 'No pending commission recovery failures right now.',
            }}
          />
          <FinanceServerPagination
            currentPage={failuresQuery.data?.meta?.currentPage ?? failurePage}
            pageSize={failuresQuery.data?.meta?.pageSize ?? limit}
            totalCount={failuresQuery.data?.meta?.totalCount ?? failures.length}
            totalPages={failuresQuery.data?.meta?.totalPages ?? 1}
            onPageChange={setFailurePage}
            label="recoveries"
          />
        </FinanceSectionCard>
      )}

      {activeTab === 'subscriptions' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Configured Subscription Plans ({plans.length})
              </h3>
              {!canExecuteFinance && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-0.5">
                  Read-only access: creating or modifying subscription plans requires finance:execute permission.
                </p>
              )}
            </div>
            {canExecuteFinance && (
              <button
                type="button"
                onClick={() => {
                  setPlanError('')
                  setPlanModal({
                    mode: 'create',
                    name: '',
                    billingPeriod: 'WEEKLY',
                    price: '',
                  })
                }}
                className={FINANCE_OUTLINE_BTN_CLASS}
              >
                <Plus className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />
                <span>Create Plan</span>
              </button>
            )}
          </div>
          {plansQuery.isError ? (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-4 flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                Failed to load subscription plans from the server.
              </p>
              <button
                type="button"
                onClick={() => void plansQuery.refetch()}
                className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : plans.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {plans.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">{p.name}</p>
                      <p className="text-[11px] text-slate-400">
                        ₹{p.price.toFixed(0)} · {p.billingPeriod}
                      </p>
                    </div>
                    <FinanceStatusPill
                      label={`${p.activeSubscribers} active · ${p.status}`}
                      tone={p.status === 'ACTIVE' ? 'emerald' : 'slate'}
                    />
                  </div>
                  {canExecuteFinance && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          setPlanError('')
                          setPlanModal({
                            mode: 'edit',
                            id: p.id,
                            name: p.name,
                            billingPeriod:
                              p.billingPeriod === 'DAILY' || p.billingPeriod === 'MONTHLY'
                                ? p.billingPeriod
                                : 'WEEKLY',
                            price: String(p.price),
                          })
                        }}
                        className="text-[11px] font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        disabled={setPlanStatusMutation.isPending}
                        onClick={() => handleTogglePlanStatus(p)}
                        className={`text-[11px] font-semibold hover:underline cursor-pointer ${
                          p.status === 'ACTIVE' ? 'text-amber-600' : 'text-emerald-600'
                        }`}
                      >
                        {p.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  No subscription plans configured yet
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {canExecuteFinance
                    ? 'Create a daily, weekly, or monthly zero-commission subscription plan for drivers.'
                    : 'No active or archived subscription plans were found.'}
                </p>
              </div>
              {canExecuteFinance && (
                <button
                  type="button"
                  onClick={() => {
                    setPlanError('')
                    setPlanModal({
                      mode: 'create',
                      name: '',
                      billingPeriod: 'WEEKLY',
                      price: '',
                    })
                  }}
                  className={FINANCE_PRIMARY_BTN_CLASS}
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Plan</span>
                </button>
              )}
            </div>
          )}

          <FinanceSectionCard
            title={`DRIVER SUBSCRIPTIONS (${subsQuery.data?.meta?.totalCount ?? subs.length})`}
            subtitle="Purchased subscription passes and expiry status."
            icon={<CreditCard className="w-[18px] h-[18px]" />}
            headerRight={
              <div className="flex items-center gap-1.5">
                {(['all', 'ACTIVE', 'EXPIRED'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setSubStatus(s)
                      setSubPage(1)
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      subStatus === s
                        ? 'bg-[#1F2B6D] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {s === 'all' ? 'All' : s}
                  </button>
                ))}
              </div>
            }
          >
            <DataTable
              columns={subColumns}
              data={subs}
              compact={true}
              isLoading={subsQuery.isLoading}
              isError={subsQuery.isError}
              onRetry={() => void subsQuery.refetch()}
              selectable={false}
              hideToolbar={true}
              hidePagination={true}
              className="border-0 shadow-none rounded-none bg-transparent"
              resultLabel="subscriptions"
              emptyState={{
                title: 'No driver subscriptions yet',
                description: 'Driver subscription passes appear here after checkout succeeds.',
              }}
            />
            <FinanceServerPagination
              currentPage={subsQuery.data?.meta?.currentPage ?? subPage}
              pageSize={subsQuery.data?.meta?.pageSize ?? limit}
              totalCount={subsQuery.data?.meta?.totalCount ?? subs.length}
              totalPages={subsQuery.data?.meta?.totalPages ?? 1}
              onPageChange={setSubPage}
              label="subscriptions"
            />
          </FinanceSectionCard>
        </div>
      )}

      {activeTab === 'recharge-packs' && (
        <FinanceSectionCard
          title={`RECHARGE PACKS (${rechargePacks.length})`}
          subtitle="Preset driver top-up packs offered inside the Zaroorat Driver App within configured recharge bounds."
          icon={<Package className="w-[18px] h-[18px]" />}
          headerRight={
            <div className="flex items-center gap-2 flex-wrap">
              {rechargeBounds && (
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                  Bounds: ₹{rechargeBounds.minRecharge} – ₹{rechargeBounds.maxRecharge}
                </span>
              )}
              {canExecuteFinance && (
                <button
                  type="button"
                  onClick={() => {
                    setPackError('')
                    setPackModal({
                      mode: 'create',
                      amount: '',
                      label: '',
                      sortOrder: String(rechargePacks.length),
                    })
                  }}
                  className="px-3 py-1 rounded-lg bg-[#1F2B6D] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>New Recharge Pack</span>
                </button>
              )}
            </div>
          }
        >
          <DataTable
            columns={packColumns}
            data={rechargePacks}
            compact={true}
            isLoading={rechargeOptionsQuery.isLoading}
            isError={rechargeOptionsQuery.isError}
            onRetry={() => void rechargeOptionsQuery.refetch()}
            selectable={false}
            hideToolbar={true}
            hidePagination={true}
            className="border-0 shadow-none rounded-none bg-transparent"
            resultLabel="recharge packs"
            emptyState={{
              title: 'No recharge packs configured',
              description: 'Add preset amounts (e.g. ₹200, ₹500, ₹1000) to guide driver commission recharges.',
            }}
          />
        </FinanceSectionCard>
      )}

      <FinanceDetailsModal
        isOpen={Boolean(historyDriver)}
        onClose={() => {
          setHistoryDriver(null)
          setReleaseTarget(null)
          setReleaseReason('')
          setReleaseError('')
        }}
        badge={<Wallet className="w-5 h-5" />}
        title={`Commission Wallet & Holds — ${historyDriver?.driverName ?? ''}`}
        subtitle="Prepaid recharges, ride commission/GST deductions, admin adjustments, and active trip holds."
        maxWidthClass="max-w-2xl"
      >
        <div className="flex items-center gap-2 mb-3 border-b border-slate-100 dark:border-slate-800 pb-2.5">
          <button
            type="button"
            onClick={() => setHistoryTab('txns')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
              historyTab === 'txns'
                ? 'bg-[#1F2B6D] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Transactions ({(txnsQuery.data ?? []).length})
          </button>
          <button
            type="button"
            onClick={() => setHistoryTab('holds')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              historyTab === 'holds'
                ? 'bg-[#1F2B6D] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Lock className="w-3 h-3" />
            <span>Active Ride Holds ({activeReservationsCount})</span>
          </button>
        </div>

        {historyTab === 'txns' ? (
          txnsQuery.isLoading ? (
            <div className="py-8 text-center text-xs text-slate-400">Loading wallet history…</div>
          ) : (txnsQuery.data ?? []).length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">No wallet transactions yet.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(txnsQuery.data ?? []).map((t) => {
                const isCredit = ['MANUAL_RECHARGE', 'ADMIN_CREDIT', 'REFUND_REVERSAL'].includes(
                  t.txnType,
                )
                return (
                  <div key={t.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-800 dark:text-slate-200">
                        {t.description || t.txnType.replace(/_/g, ' ')}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400">
                        {new Date(t.createdAt).toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`font-mono font-bold block ${
                          isCredit ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {isCredit ? '+' : '-'}₹{Math.abs(t.amount).toFixed(2)}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        Bal: ₹{t.balanceAfter.toFixed(2)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          )
        ) : reservationsQuery.isLoading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading ride reservations…</div>
        ) : reservations.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">No ride holds recorded.</div>
        ) : (
          <div className="space-y-3">
            {reservations.map((r) => {
              const isTerminal = [
                'COMPLETED',
                'CANCELLED_BY_CUSTOMER',
                'CANCELLED_BY_DRIVER',
                'CANCELLED_BY_SYSTEM',
                'NO_DRIVERS_FOUND',
                'CANCELLED',
                'CANCELLED_BY_RIDER',
                'EXPIRED',
              ].includes(r.rideStatus)
              return (
                <div
                  key={r.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <p className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400">
                      {r.rideCode} · {r.rideStatus}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Comm ₹{r.commissionAmount.toFixed(2)} + GST ₹{r.gstRecoveryAmount.toFixed(2)} = ₹
                      {r.totalReservedAmount.toFixed(2)} (rev {r.revision})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <FinanceStatusPill
                      label={r.status}
                      tone={r.status === 'ACTIVE' ? 'amber' : r.status === 'CONSUMED' ? 'emerald' : 'slate'}
                    />
                    {canExecuteFinance && r.status === 'ACTIVE' && isTerminal && (
                      <button
                        type="button"
                        onClick={() => {
                          setReleaseTarget(r)
                          setReleaseReason('')
                          setReleaseError('')
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Release Hold
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
            {releaseTarget && canExecuteFinance && (
              <form
                onSubmit={handleReleaseSubmit}
                className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/20 p-3 space-y-2"
              >
                <p className="text-xs font-bold text-amber-800 dark:text-amber-200">
                  Release stale hold on ride {releaseTarget.rideCode} (₹
                  {releaseTarget.totalReservedAmount.toFixed(2)})
                </p>
                {releaseError && (
                  <p className="text-xs font-semibold text-rose-600">{releaseError}</p>
                )}
                <input
                  type="text"
                  value={releaseReason}
                  onChange={(e) => setReleaseReason(e.target.value)}
                  placeholder="Reason for releasing stale hold (min 3 chars)"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReleaseTarget(null)}
                    className="px-3 py-1 rounded-lg border border-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={releaseMutation.isPending || releaseReason.trim().length < 3}
                    className="px-3 py-1 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Confirm Release
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </FinanceDetailsModal>

      <FinanceFormModal
        isOpen={Boolean(adjustTarget)}
        onClose={() => {
          setAdjustTarget(null)
          setAdjustError('')
        }}
        icon={<SlidersHorizontal className="w-5 h-5" />}
        title={`Adjust Commission Wallet — ${adjustTarget?.driverName ?? ''}`}
        subtitle={`Current Bal: ₹${(adjustTarget?.balance ?? 0).toFixed(2)} · Active Hold: ₹${(adjustTarget?.reservedBalance ?? 0).toFixed(2)} · Available: ₹${(adjustTarget?.availableBalance ?? adjustTarget?.balance ?? 0).toFixed(2)}`}
        onSubmit={handleAdjustSubmit}
        isSubmitting={adjustMutation.isPending}
        submitLabel={adjustDirection === 'CREDIT' ? 'Credit Wallet' : 'Debit Wallet'}
        submitTone={adjustDirection === 'CREDIT' ? 'emerald' : 'rose'}
        submitDisabled={
          !adjustAmount ||
          Number(adjustAmount) <= 0 ||
          adjustReason.trim().length < 3
        }
      >
        <div className="space-y-3">
          {adjustError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {adjustError}
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Adjustment Direction
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['CREDIT', 'DEBIT'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setAdjustDirection(dir)}
                  className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                    adjustDirection === dir
                      ? dir === 'CREDIT'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300'
                        : 'border-rose-600 bg-rose-50 text-rose-700 dark:bg-rose-950/30 dark:text-rose-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {dir === 'CREDIT' ? 'Credit (+ Add Balance)' : 'Debit (- Deduct Balance)'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Amount (INR)
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={adjustAmount}
              onChange={(e) => setAdjustAmount(e.target.value)}
              placeholder="e.g. 250"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Audit Reason (required)
            </label>
            <textarea
              rows={2}
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              placeholder="e.g. Manual goodwill top-up or reversal of duplicate commission"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </FinanceFormModal>

      <FinanceFormModal
        isOpen={Boolean(planModal)}
        onClose={() => {
          setPlanModal(null)
          setPlanError('')
        }}
        icon={<CreditCard className="w-5 h-5" />}
        title={planModal?.mode === 'edit' ? 'Edit Subscription Plan' : 'Create Subscription Plan'}
        subtitle="Configure unlimited zero-commission driver pass pricing and validity cycle."
        onSubmit={handlePlanSubmit}
        isSubmitting={createPlanMutation.isPending || updatePlanMutation.isPending}
        submitLabel={planModal?.mode === 'edit' ? 'Save Plan Changes' : 'Create Plan'}
        submitTone="primary"
      >
        <div className="space-y-3">
          {planError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {planError}
            </div>
          )}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Plan Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={planModal?.name ?? ''}
              onChange={(e) => {
                setPlanError('')
                setPlanModal((prev) => (prev ? { ...prev, name: e.target.value } : prev))
              }}
              placeholder="e.g. Weekly Unlimited Pass"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Billing Period
              </label>
              <select
                value={planModal?.billingPeriod ?? 'WEEKLY'}
                onChange={(e) =>
                  setPlanModal((prev) =>
                    prev
                      ? {
                          ...prev,
                          billingPeriod: e.target.value as 'DAILY' | 'WEEKLY' | 'MONTHLY',
                        }
                      : prev,
                  )
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="DAILY">DAILY</option>
                <option value="WEEKLY">WEEKLY</option>
                <option value="MONTHLY">MONTHLY</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Price (INR) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={planModal?.price ?? ''}
                onChange={(e) => {
                  setPlanError('')
                  setPlanModal((prev) => (prev ? { ...prev, price: e.target.value } : prev))
                }}
                placeholder="e.g. 499"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        </div>
      </FinanceFormModal>

      <FinanceFormModal
        isOpen={Boolean(packModal)}
        onClose={() => {
          setPackModal(null)
          setPackError('')
        }}
        icon={<Package className="w-5 h-5" />}
        title={packModal?.mode === 'edit' ? 'Edit Recharge Pack' : 'New Recharge Pack'}
        subtitle={
          rechargeBounds
            ? `Amount must stay within configured recharge bounds (₹${rechargeBounds.minRecharge} – ₹${rechargeBounds.maxRecharge}).`
            : 'Preset quick-recharge amount displayed inside the Driver App.'
        }
        onSubmit={handlePackSubmit}
        isSubmitting={createPackMutation.isPending || updatePackMutation.isPending}
        submitLabel={packModal?.mode === 'edit' ? 'Save Pack Changes' : 'Create Pack'}
        submitTone="primary"
        submitDisabled={!packModal?.amount || Number(packModal.amount) <= 0}
      >
        <div className="space-y-3">
          {packError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {packError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Amount (INR)
              </label>
              <input
                type="number"
                min={rechargeBounds?.minRecharge ?? 1}
                max={rechargeBounds?.maxRecharge}
                step="1"
                value={packModal?.amount ?? ''}
                onChange={(e) =>
                  setPackModal((prev) => (prev ? { ...prev, amount: e.target.value } : prev))
                }
                placeholder="e.g. 500"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Sort Order
              </label>
              <input
                type="number"
                min="0"
                step="1"
                value={packModal?.sortOrder ?? '0'}
                onChange={(e) =>
                  setPackModal((prev) => (prev ? { ...prev, sortOrder: e.target.value } : prev))
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Badge Label (optional)
            </label>
            <input
              type="text"
              value={packModal?.label ?? ''}
              onChange={(e) =>
                setPackModal((prev) => (prev ? { ...prev, label: e.target.value } : prev))
              }
              placeholder="e.g. Most Popular"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </FinanceFormModal>

      <FinanceFormModal
        isOpen={Boolean(waiveTarget)}
        onClose={() => setWaiveTarget(null)}
        icon={<XCircle className="w-5 h-5" />}
        title="Waive Pending Fee Due"
        subtitle={`Write off ₹${(waiveTarget?.amount ?? 0).toFixed(2)} so the driver isn't charged later.`}
        onSubmit={handleWaiveSubmit}
        isSubmitting={waiveMutation.isPending}
        submitLabel="Waive Due"
        submitTone="rose"
        submitDisabled={!waiveReason.trim()}
      >
        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            Reason for Waiving (required)
          </label>
          <textarea
            rows={2}
            value={waiveReason}
            onChange={(e) => setWaiveReason(e.target.value)}
            placeholder="e.g. Goodwill waiver for cancelled/disputed ride"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          />
        </div>
      </FinanceFormModal>

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
      />
    </PageWrapper>
  )
}

export default DriverMonetizationPage
