import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useVehicles } from '../../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { ActionDropdown } from '../../components'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { Button } from '@/shared/components/ui/Button'
import {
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
import { Car, Eye, BadgeAlert, ShieldCheck, User } from 'lucide-react'
import { cn } from '@/shared/utils'
import type { VehicleEntity } from '../../types'

type VehicleTab = 'all' | 'active' | 'inactive' | 'attention'
type ComplianceLevel = 'OK' | 'Medium' | 'Critical'

function getVehicleCompliance(row: VehicleEntity): {
  status: ComplianceLevel
  details: string
} {
  const nowMs = Date.now()
  const insDiff = row.insuranceExpiry
    ? (new Date(row.insuranceExpiry).getTime() - nowMs) / (1000 * 3600 * 24)
    : 999
  const pmtDiff = row.permitExpiry
    ? (new Date(row.permitExpiry).getTime() - nowMs) / (1000 * 3600 * 24)
    : 999

  if (insDiff < 7 || pmtDiff < 7) {
    return {
      status: 'Critical',
      details:
        insDiff < 7 && pmtDiff < 7
          ? 'Ins & Permit expired/expiring'
          : insDiff < 7
            ? 'Insurance expired/expiring'
            : 'Permit expired/expiring',
    }
  }
  if (insDiff < 30 || pmtDiff < 30) {
    return {
      status: 'Medium',
      details:
        insDiff < 30 && pmtDiff < 30
          ? 'Ins & Permit renew soon'
          : insDiff < 30
            ? 'Insurance renew soon'
            : 'Permit renew soon',
    }
  }
  return { status: 'OK', details: 'Documents valid' }
}

export const VehiclesListPage: React.FC = () => {
  const navigate = useNavigate()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [activeTab, setActiveTab] = useState<VehicleTab>('all')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [complianceFilter, setComplianceFilter] = useState('all')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const { data, isLoading, isError, isFetching, refetch } = useVehicles()

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const columns: DataTableColumn<VehicleEntity>[] = [
    {
      key: 'registrationPlate',
      label: 'Registration Number',
      sortable: true,
      align: 'left',
      render: (value, row) => (
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 text-[#1F2B6D] dark:text-blue-400 flex items-center justify-center shrink-0">
            <Car className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <span className="font-mono font-bold text-xs text-slate-800 dark:text-slate-100 uppercase tracking-wider bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
              {value}
            </span>
            {row.color && (
              <p className="text-[10px] text-slate-400 mt-0.5 capitalize truncate">{row.color}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'vehicleType',
      label: 'Vehicle Type',
      sortable: true,
      render: (value, row) => (
        <div>
          <span className="capitalize font-semibold text-xs text-slate-700 dark:text-slate-200">
            {value}
          </span>
          {(row.brand || row.model) && (
            <p className="text-[10px] text-slate-400 mt-0.5">
              {[row.brand, row.model].filter(Boolean).join(' ')}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'driverName',
      label: 'Driver Name',
      sortable: true,
      render: (value, row) => (
        <button
          type="button"
          className="cursor-pointer hover:underline text-[#1F2B6D] dark:text-blue-400 font-semibold text-xs text-left"
          onClick={(e) => {
            e.stopPropagation()
            navigate(`/driver-management/drivers/${row.driverId}`)
          }}
        >
          {value}
        </button>
      ),
    },
    {
      key: 'compliance',
      label: 'Compliance',
      sortable: false,
      align: 'center',
      render: (_, row) => {
        const { status, details } = getVehicleCompliance(row)

        const badgeColors: Record<ComplianceLevel, string> = {
          OK: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900',
          Medium: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/20 dark:text-amber-400 dark:border-amber-900',
          Critical: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900 font-bold',
        }

        return (
          <div className="flex flex-col items-center gap-0.5">
            <span
              className={cn(
                'px-2 py-0.5 rounded text-[10px] uppercase font-bold border',
                badgeColors[status],
              )}
            >
              {status === 'Critical' ? 'Action Required' : status}
            </span>
            <span className="text-[10px] text-slate-400 font-medium text-center">{details}</span>
          </div>
        )
      },
    },
    {
      key: 'isActive',
      label: 'Status',
      sortable: true,
      align: 'center',
      render: (value) => (
        <span
          className={cn(
            'inline-flex items-center gap-1.5 text-xs font-medium',
            value ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400',
          )}
        >
          <span
            className={cn(
              'w-1.5 h-1.5 rounded-full',
              value ? 'bg-emerald-500' : 'bg-slate-400',
            )}
          />
          {value ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      render: (_, row) => (
        <div
          className="flex items-center justify-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => navigate(`/vehicle-management/vehicles/${row.id}`)}
          >
            View
          </Button>
          <ActionDropdown
            actions={[
              {
                label: 'View Vehicle Details',
                icon: <Eye className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                onClick: () => navigate(`/vehicle-management/vehicles/${row.id}`),
              },
              {
                label: 'View Driver Profile',
                icon: <User className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                onClick: () => navigate(`/driver-management/drivers/${row.driverId}`),
              },
            ]}
          />
        </div>
      ),
    },
  ]

  const activeData = useMemo(() => data?.data ?? [], [data?.data])

  const totalVehicles = activeData.length
  const activeCount = useMemo(() => activeData.filter((v) => v.isActive).length, [activeData])
  const inactiveCount = useMemo(() => activeData.filter((v) => !v.isActive).length, [activeData])
  const attentionCount = useMemo(
    () => activeData.filter((v) => getVehicleCompliance(v).status !== 'OK').length,
    [activeData],
  )

  const criticalDocumentsCount = useMemo(() => {
    const today = new Date()
    return activeData.filter((v) => {
      const ins = v.insuranceExpiry ? new Date(v.insuranceExpiry) : null
      const pmt = v.permitExpiry ? new Date(v.permitExpiry) : null
      const isInsCritical = ins
        ? ins < today || (ins.getTime() - today.getTime()) / (1000 * 3600 * 24) <= 60
        : false
      const isPmtCritical = pmt
        ? pmt < today || (pmt.getTime() - today.getTime()) / (1000 * 3600 * 24) <= 60
        : false
      return isInsCritical || isPmtCritical
    }).length
  }, [activeData])

  const vehicleTypeOptions = useMemo(() => {
    const types = Array.from(
      new Set(
        activeData
          .map((v) => (v.vehicleType || '').trim().toLowerCase())
          .filter(Boolean),
      ),
    ).sort()
    return [
      { value: 'all', label: 'All vehicle types' },
      ...types.map((t) => ({
        value: t,
        label: t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, ' '),
      })),
    ]
  }, [activeData])

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase()
    return activeData.filter((row) => {
      if (activeTab === 'active' && !row.isActive) return false
      if (activeTab === 'inactive' && row.isActive) return false
      if (activeTab === 'attention' && getVehicleCompliance(row).status === 'OK') return false

      if (typeFilter !== 'all' && (row.vehicleType || '').toLowerCase() !== typeFilter) {
        return false
      }

      if (complianceFilter !== 'all') {
        const { status } = getVehicleCompliance(row)
        if (complianceFilter === 'critical' && status !== 'Critical') return false
        if (complianceFilter === 'medium' && status !== 'Medium') return false
        if (complianceFilter === 'ok' && status !== 'OK') return false
      }

      if (q) {
        const hay = [
          row.registrationPlate,
          row.driverName,
          row.vehicleType,
          row.brand,
          row.model,
          row.color,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }

      return true
    })
  }, [activeData, activeTab, search, typeFilter, complianceFilter])

  const hasFilters = Boolean(search.trim() || typeFilter !== 'all' || complianceFilter !== 'all')

  const tabs: ExecutiveTabItem[] = [
    { id: 'all', label: 'All Vehicles', count: totalVehicles },
    { id: 'active', label: 'Active', count: activeCount },
    { id: 'inactive', label: 'Inactive', count: inactiveCount },
    { id: 'attention', label: 'Compliance Alert', count: attentionCount },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Vehicles Directory"
        description="Verify active registered vehicles fleet, vehicle models, insurance covers and commercial permits."
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
      />

      <InfoCardGrid cols={4} className="gap-3.5">
        <InfoCard
          label="Total Fleet Size"
          value={totalVehicles}
          icon={Car}
          variant="blue"
          subtitle={`${activeCount} active • ${inactiveCount} inactive`}
          loading={isLoading}
        />
        <InfoCard
          label="Active Fleet Vehicles"
          value={activeCount}
          icon={ShieldCheck}
          variant="blue"
          subtitle="Roadworthy & verified"
          loading={isLoading}
        />
        <InfoCard
          label="Inactive Fleet Vehicles"
          value={inactiveCount}
          icon={Car}
          variant="blue"
          subtitle="Off road or unassigned"
          loading={isLoading}
        />
        <InfoCard
          label="Expiries/Warnings"
          value={criticalDocumentsCount}
          icon={BadgeAlert}
          variant="blue"
          subtitle={criticalDocumentsCount > 0 ? 'Needs attention' : 'All documents valid'}
          loading={isLoading}
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as VehicleTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setTypeFilter('all')
          setComplianceFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search by Registration Plate, Driver name, Brand..."
          className="lg:col-span-5"
        />
        <ExecutiveFilterSelect
          label="Vehicle Type"
          value={typeFilter}
          onChange={setTypeFilter}
          options={vehicleTypeOptions}
          className="lg:col-span-3"
        />
        <ExecutiveFilterSelect
          label="Compliance"
          value={complianceFilter}
          onChange={setComplianceFilter}
          options={[
            { value: 'all', label: 'All compliance states' },
            { value: 'critical', label: 'Action Required (< 7d)' },
            { value: 'medium', label: 'Renew Soon (< 30d)' },
            { value: 'ok', label: 'Documents Valid' },
          ]}
          className="lg:col-span-4"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title="Vehicles Fleet"
        description="Registered fleet vehicles, associated drivers, and compliance document status"
        count={filteredData.length}
      >
        <DataTable
          data={filteredData}
          columns={columns}
          isLoading={isLoading}
          isError={isError}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          hideToolbar
          compact
          emptyMessage="No vehicles match the selected filters."
          onRowClick={(row) => navigate(`/vehicle-management/vehicles/${row.id}`)}
        />
      </SectionCard>
    </PageWrapper>
  )
}

export default VehiclesListPage
