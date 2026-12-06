import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Layers, Percent, SlidersHorizontal, ArrowUpRight } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { Pagination } from '@/shared/components/Pagination'
import {
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  StatusPill,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { useCommissionConfigs, useFareRules } from '../hooks'

type CentralCommissionRow = {
  id: string
  rateDisplay: string
  commissionRatePct: number
  isEnabled: boolean
  baseRule: string
  status: string
  scopesSummary: string
  applyTo: string
  version: number
}

type LegacyCommissionRow = {
  id: string
  cityCode: string
  serviceZoneName: string
  vehicleTypeName: string
  vehicleType: string
  serviceType: string
  commissionRatePct: number | null
  effectiveFrom: string
  effectiveTo: string | null
  status: string
  version: number
}

const PAGE_SIZE = 10

/// Authoritative Driver Commission view (Rev 5 Phase 5).
/// Central commission rules live in `commission_configurations` (managed via the
/// Commission & Taxation Governance console) and take precedence over legacy per-fare-rule rates.
export const CommissionRulesPage: React.FC = () => {
  const navigate = useNavigate()
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('active')
  const [search, setSearch] = useState('')
  const [cityFilter, setCityFilter] = useState('all')
  const [centralPage, setCentralPage] = useState(1)
  const [legacyPage, setLegacyPage] = useState(1)
  const [selectedCentralIds, setSelectedCentralIds] = useState<Set<string>>(new Set())
  const [selectedLegacyIds, setSelectedLegacyIds] = useState<Set<string>>(new Set())
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const centralConfigs = useCommissionConfigs()
  const rules = useFareRules({ page: 1, limit: 100, status })

  const allCentral = useMemo(() => centralConfigs.data ?? [], [centralConfigs.data])
  const activeCentral = useMemo(
    () => allCentral.filter((c) => c.status === 'ACTIVE'),
    [allCentral],
  )
  const allLegacyRules = useMemo(() => rules.data?.data ?? [], [rules.data?.data])

  const cityOptions = useMemo(() => {
    const codes = new Set<string>()
    for (const c of allCentral) {
      for (const s of c.scopes) {
        if (s.cityCode && s.cityCode !== '__GLOBAL__') codes.add(s.cityCode)
      }
    }
    for (const r of allLegacyRules) {
      if (r.cityCode) codes.add(r.cityCode)
    }
    return [
      { value: 'all', label: 'All cities / scopes' },
      ...Array.from(codes)
        .sort()
        .map((c) => ({ value: c, label: c })),
    ]
  }, [allCentral, allLegacyRules])

  const statusTabs: ExecutiveTabItem[] = useMemo(
    () => [
      { id: 'active', label: 'Active', count: activeCentral.length },
      { id: 'inactive', label: 'Inactive', count: allCentral.length - activeCentral.length },
      { id: 'all', label: 'All Rules', count: allCentral.length },
    ],
    [activeCentral.length, allCentral.length],
  )

  const filteredCentral = useMemo<CentralCommissionRow[]>(() => {
    const q = search.trim().toLowerCase()
    return allCentral
      .filter((c) => {
        if (status === 'active' && c.status !== 'ACTIVE') return false
        if (status === 'inactive' && c.status === 'ACTIVE') return false
        if (
          cityFilter !== 'all' &&
          !c.scopes.some((s) => (s.cityCode ?? 'GLOBAL') === cityFilter)
        ) {
          return false
        }
        if (q) {
          const scopesText = c.scopes
            .map((s) => `${s.scopeLevel} ${s.cityCode ?? ''} ${s.vehicleTypeId ?? ''}`)
            .join(' ')
          const hay = `${c.commissionRatePct} ${c.baseRule} ${c.status} ${c.applyTo} ${scopesText}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .map((c) => ({
        id: c.id,
        rateDisplay: c.isEnabled ? `${c.commissionRatePct}%` : 'Disabled (0%)',
        commissionRatePct: c.commissionRatePct,
        isEnabled: c.isEnabled,
        baseRule: c.baseRule,
        status: c.status,
        scopesSummary: c.scopes
          .map(
            (s) =>
              `${s.scopeLevel}${s.cityCode ? `:${s.cityCode}` : ''}${s.vehicleTypeId ? `:${s.vehicleTypeId.slice(0, 8)}` : ''} (${s.isEnforced && !s.closedAt ? 'active' : 'closed'})`,
          )
          .join(', '),
        applyTo: c.applyTo,
        version: c.version,
      }))
  }, [allCentral, cityFilter, search, status])

  const filteredLegacyRules = useMemo<LegacyCommissionRow[]>(() => {
    const q = search.trim().toLowerCase()
    return allLegacyRules
      .filter((r) => {
        if (cityFilter !== 'all' && r.cityCode !== cityFilter) return false
        if (q) {
          const hay = `${r.cityCode} ${r.serviceZoneName ?? ''} ${r.vehicleTypeName ?? ''} ${r.vehicleType} ${r.serviceType ?? ''}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .map((r) => ({
        id: r.id,
        cityCode: r.cityCode,
        serviceZoneName: r.serviceZoneName ?? 'Citywide',
        vehicleTypeName: r.vehicleTypeName ?? r.vehicleType,
        vehicleType: r.vehicleType,
        serviceType: r.serviceType ?? 'All',
        commissionRatePct: r.commissionRatePct ?? null,
        effectiveFrom: r.effectiveFrom,
        effectiveTo: r.effectiveTo ?? null,
        status: r.status,
        version: r.version,
      }))
  }, [allLegacyRules, cityFilter, search])

  const centralTotalPages = Math.max(1, Math.ceil(filteredCentral.length / PAGE_SIZE))
  const safeCentralPage = Math.min(centralPage, centralTotalPages)
  const paginatedCentral = useMemo(
    () =>
      filteredCentral.slice((safeCentralPage - 1) * PAGE_SIZE, safeCentralPage * PAGE_SIZE),
    [filteredCentral, safeCentralPage],
  )

  const legacyTotalPages = Math.max(1, Math.ceil(filteredLegacyRules.length / PAGE_SIZE))
  const safeLegacyPage = Math.min(legacyPage, legacyTotalPages)
  const paginatedLegacy = useMemo(
    () =>
      filteredLegacyRules.slice((safeLegacyPage - 1) * PAGE_SIZE, safeLegacyPage * PAGE_SIZE),
    [filteredLegacyRules, safeLegacyPage],
  )

  const hasFilters = Boolean(search.trim() || cityFilter !== 'all' || status !== 'active')

  const handleRefresh = async () => {
    await Promise.allSettled([centralConfigs.refetch(), rules.refetch()])
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleResetFilters = () => {
    setSearch('')
    setCityFilter('all')
    setStatus('active')
    setCentralPage(1)
    setLegacyPage(1)
  }

  const centralColumns: DataTableColumn<CentralCommissionRow>[] = [
    {
      key: 'commissionRatePct',
      label: 'Rate',
      sortable: true,
      align: 'left',
      render: (_: unknown, row) => (
        <span className="font-bold text-[#1F2B6D] dark:text-white font-mono">
          {row.rateDisplay}
        </span>
      ),
    },
    {
      key: 'baseRule',
      label: 'Base Rule',
      sortable: true,
      align: 'left',
      render: (_: unknown, row) => (
        <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">
          {row.baseRule}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      align: 'center',
      render: (_: unknown, row) => (
        <StatusPill
          label={row.status}
          tone={row.status === 'ACTIVE' ? 'emerald' : 'slate'}
        />
      ),
    },
    {
      key: 'scopesSummary',
      label: 'Scopes',
      align: 'left',
      render: (_: unknown, row) => (
        <span className="text-[11px] text-slate-600 dark:text-slate-300">
          {row.scopesSummary || 'Global'}
        </span>
      ),
    },
    {
      key: 'applyTo',
      label: 'Apply To',
      align: 'left',
      render: (_: unknown, row) => (
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
          {row.applyTo}
        </span>
      ),
    },
    {
      key: 'version',
      label: 'Version',
      sortable: true,
      align: 'center',
      render: (_: unknown, row) => (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
          v{row.version}
        </span>
      ),
    },
  ]

  const legacyColumns: DataTableColumn<LegacyCommissionRow>[] = [
    {
      key: 'cityCode',
      label: 'City',
      sortable: true,
      align: 'left',
      render: (_: unknown, row) => (
        <span className="font-bold text-[#1F2B6D] dark:text-white text-xs">{row.cityCode}</span>
      ),
    },
    {
      key: 'serviceZoneName',
      label: 'Zone',
      sortable: true,
      align: 'left',
      render: (_: unknown, row) => (
        <span className="text-xs text-slate-700 dark:text-slate-300">{row.serviceZoneName}</span>
      ),
    },
    {
      key: 'vehicleTypeName',
      label: 'Vehicle Type',
      sortable: true,
      align: 'left',
      render: (_: unknown, row) => (
        <div>
          <span className="font-semibold text-xs text-slate-800 dark:text-slate-200">
            {row.vehicleTypeName}
          </span>
          <div className="text-[10px] text-slate-400 font-mono">{row.vehicleType}</div>
        </div>
      ),
    },
    {
      key: 'serviceType',
      label: 'Service',
      align: 'left',
      render: (_: unknown, row) => (
        <span className="text-xs text-slate-600 dark:text-slate-300">{row.serviceType}</span>
      ),
    },
    {
      key: 'commissionRatePct',
      label: 'Rule Commission',
      sortable: true,
      align: 'right',
      render: (_: unknown, row) =>
        row.commissionRatePct != null ? (
          <span className="font-bold font-mono text-[#1F2B6D] dark:text-white">
            {row.commissionRatePct}%
          </span>
        ) : (
          <span className="text-[11px] text-slate-400">Governed centrally</span>
        ),
    },
    {
      key: 'effectiveFrom',
      label: 'Effective',
      align: 'left',
      render: (_: unknown, row) => (
        <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
          {row.effectiveFrom} → {row.effectiveTo ?? '∞'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      align: 'center',
      render: (_: unknown, row) => (
        <StatusPill
          label={row.status}
          tone={row.status.toLowerCase() === 'active' ? 'emerald' : 'slate'}
        />
      ),
    },
    {
      key: 'version',
      label: 'Version',
      sortable: true,
      align: 'center',
      render: (_: unknown, row) => (
        <span className="font-mono text-xs text-slate-600 dark:text-slate-300">v{row.version}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      render: (_: unknown, row) => (
        <button
          type="button"
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-[#1F2B6D] dark:text-blue-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
          onClick={(e) => {
            e.stopPropagation()
            navigate(`/pricing-management/fare-rules/${row.id}/edit`)
          }}
        >
          <span>Edit rule</span>
          <ArrowUpRight className="w-3 h-3" />
        </button>
      ),
    },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Driver Commission"
        description="Central commission configurations govern Commission-model drivers with deterministic scope precedence (Zone+Vehicle > Zone > City+Vehicle > City > Global)."
        backTo="/pricing-management"
        backTitle="Back to Pricing Control Center"
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={centralConfigs.isFetching || rules.isFetching}
        actions={
          <button
            type="button"
            onClick={() => navigate('/pricing-management/gst')}
            className={EXECUTIVE_PRIMARY_BTN_CLASS}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Manage Central Commission &amp; GST</span>
          </button>
        }
      />

      <PillTabs
        tabs={statusTabs}
        activeTab={status}
        onChange={(id) => {
          setStatus(id as typeof status)
          setCentralPage(1)
          setLegacyPage(1)
        }}
      />

      <ExecutiveFilterBar hasActiveFilters={hasFilters} onReset={handleResetFilters}>
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={(val) => {
            setSearch(val)
            setCentralPage(1)
            setLegacyPage(1)
          }}
          placeholder="Search by scope, city, vehicle, or base rule..."
          className="lg:col-span-5"
        />
        <ExecutiveFilterSelect
          label="City / Scope"
          value={cityFilter}
          onChange={(val) => {
            setCityFilter(val)
            setCentralPage(1)
            setLegacyPage(1)
          }}
          options={cityOptions}
          className="lg:col-span-4"
        />
        <ExecutiveFilterSelect
          label="Status"
          value={status}
          onChange={(v) => {
            setStatus(v as typeof status)
            setCentralPage(1)
            setLegacyPage(1)
          }}
          options={[
            { value: 'active', label: 'Active rules' },
            { value: 'inactive', label: 'Inactive rules' },
            { value: 'all', label: 'All rules' },
          ]}
          className="lg:col-span-3"
        />
      </ExecutiveFilterBar>

      {/* ─── Central Rev 5 Commission Configurations ──────────────────────────── */}
      <SectionCard
        title={`Central Commission Configurations (${filteredCentral.length})`}
        subtitle={`${activeCentral.length} active maker-checker approved rules stored in PostgreSQL`}
        icon={<Percent className="w-4 h-4" />}
      >
        <DataTable
          data={paginatedCentral}
          columns={centralColumns}
          hideToolbar
          hidePagination
          compact
          isLoading={centralConfigs.isLoading}
          isError={Boolean(centralConfigs.error)}
          onRetry={handleRefresh}
          selectable={false}
          selectedIds={selectedCentralIds}
          onSelectionChange={setSelectedCentralIds}
          resultLabel="central commission rules"
          emptyState={{
            title: 'No central commission rules found',
            description:
              allCentral.length === 0
                ? 'Use "Manage Central Commission & GST" to create a central commission configuration.'
                : 'No central commission configurations match the active filters.',
          }}
        />
        <Pagination
          currentPage={safeCentralPage}
          totalPages={centralTotalPages}
          pageSize={PAGE_SIZE}
          totalCount={filteredCentral.length}
          onPageChange={setCentralPage}
        />
      </SectionCard>

      {/* ─── Legacy Fare-Rule Commission Reference ────────────────────────────── */}
      <SectionCard
        title={`Legacy Per-Fare-Rule Commission Overrides (${filteredLegacyRules.length})`}
        subtitle="Fare-rule level fallback rates (used only when no central rule applies)"
        icon={<Layers className="w-4 h-4" />}
      >
        <DataTable
          data={paginatedLegacy}
          columns={legacyColumns}
          hideToolbar
          hidePagination
          compact
          isLoading={rules.isLoading}
          isError={Boolean(rules.error)}
          onRetry={handleRefresh}
          selectable={false}
          selectedIds={selectedLegacyIds}
          onSelectionChange={setSelectedLegacyIds}
          onRowClick={(row) => navigate(`/pricing-management/fare-rules/${row.id}/edit`)}
          resultLabel="fare rules"
          emptyState={{
            title: 'No legacy fare-rule overrides found',
            description: hasFilters
              ? 'No fare rules match the active search or city/status filters.'
              : 'No fare-rule commission overrides exist.',
          }}
        />
        <Pagination
          currentPage={safeLegacyPage}
          totalPages={legacyTotalPages}
          pageSize={PAGE_SIZE}
          totalCount={filteredLegacyRules.length}
          onPageChange={setLegacyPage}
        />
      </SectionCard>
    </PageWrapper>
  )
}

export default CommissionRulesPage
