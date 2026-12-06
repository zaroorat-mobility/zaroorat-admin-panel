import React, { useMemo, useState } from 'react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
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
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { useCities } from '../hooks'
import type { CityListItem } from '../types'
import { Plus, Edit2 } from 'lucide-react'
import { CreateCityModal } from '../components/CreateCityModal'

type CityTab = 'all' | 'active' | 'inactive'

export const CitiesListPage: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'geography:write')
  const { data = [], isLoading, isFetching, refetch } = useCities()
  const [tab, setTab] = useState<CityTab>('all')
  const [search, setSearch] = useState('')
  const [stateFilter, setStateFilter] = useState('all')
  const [boundaryFilter, setBoundaryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [successInfo, setSuccessInfo] = useState<{ title: string; message: string } | null>(null)

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const stateOptions = useMemo(() => {
    const names = Array.from(
      new Set(data.map((c) => c.state).filter((s): s is string => Boolean(s && s.trim()))),
    ).sort()
    return [
      { value: 'all', label: 'All states / UTs' },
      ...names.map((name) => ({ value: name, label: name })),
    ]
  }, [data])

  const tabs: ExecutiveTabItem[] = useMemo(
    () => [
      { id: 'all', label: 'All Cities', count: data.length },
      { id: 'active', label: 'Active', count: data.filter((c) => c.isActive).length },
      { id: 'inactive', label: 'Inactive', count: data.filter((c) => !c.isActive).length },
    ],
    [data],
  )

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase()
    return data.filter((c) => {
      if (tab === 'active' && !c.isActive) return false
      if (tab === 'inactive' && c.isActive) return false
      if (statusFilter === 'active' && !c.isActive) return false
      if (statusFilter === 'inactive' && c.isActive) return false
      if (stateFilter !== 'all' && c.state !== stateFilter) return false
      if (boundaryFilter === 'configured' && !c.hasBoundary) return false
      if (boundaryFilter === 'none' && c.hasBoundary) return false
      if (q) {
        const hay = `${c.name} ${c.code} ${c.state ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [boundaryFilter, data, search, stateFilter, statusFilter, tab])

  const hasFilters = Boolean(
    search.trim() ||
      stateFilter !== 'all' ||
      boundaryFilter !== 'all' ||
      statusFilter !== 'all' ||
      tab !== 'all',
  )

  const columns: DataTableColumn<CityListItem>[] = [
    {
      key: 'code',
      label: 'Code',
      render: (v: string) => (
        <span className="font-mono font-bold text-xs text-[#1F2B6D] dark:text-blue-400">{v}</span>
      ),
    },
    {
      key: 'name',
      label: 'Name',
      render: (v: string) => (
        <span className="font-semibold text-xs text-slate-900 dark:text-slate-100">{v}</span>
      ),
    },
    { key: 'state', label: 'State', render: (v: string | null) => v ?? '—' },
    { key: 'zoneCount', label: 'Zones', align: 'center' },
    {
      key: 'hasBoundary',
      label: 'Boundary',
      render: (v: boolean) =>
        v ? (
          <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-xs font-semibold border border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900">
            Configured
          </span>
        ) : (
          <span className="text-slate-400 bg-slate-50 px-2 py-0.5 rounded text-xs border border-slate-200 dark:bg-slate-800 dark:border-slate-700">
            None
          </span>
        ),
    },
    {
      key: 'isActive',
      label: 'Status',
      align: 'center',
      render: (v: boolean) =>
        v ? (
          <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold text-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Active
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-slate-400 font-semibold text-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            Inactive
          </span>
        ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (_: unknown, row: CityListItem) =>
        canWrite ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<Edit2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
            onClick={(e) => {
              e.stopPropagation()
              setSelectedCityId(row.id)
            }}
          >
            Edit
          </Button>
        ) : null,
    },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Cities"
        description="Operational cities and launch boundaries."
        backTo="/geographic-management"
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
        actions={
          canWrite ? (
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={() => {
                setSelectedCityId(null)
                setIsCreateModalOpen(true)
              }}
              icon={<Plus className="h-4 w-4" />}
            >
              Add City
            </Button>
          ) : undefined
        }
      />

      <PillTabs tabs={tabs} activeTab={tab} onChange={(id) => setTab(id as CityTab)} />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setTab('all')
          setSearch('')
          setStateFilter('all')
          setBoundaryFilter('all')
          setStatusFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search by city name, code, or state..."
          className="lg:col-span-4"
        />
        <ExecutiveFilterSelect
          label="State / UT"
          value={stateFilter}
          onChange={setStateFilter}
          options={stateOptions}
          className="lg:col-span-3"
        />
        <ExecutiveFilterSelect
          label="Boundary"
          value={boundaryFilter}
          onChange={setBoundaryFilter}
          options={[
            { value: 'all', label: 'All boundaries' },
            { value: 'configured', label: 'Configured' },
            { value: 'none', label: 'No boundary' },
          ]}
          className="lg:col-span-3"
        />
        <ExecutiveFilterSelect
          label="Status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'all', label: 'All statuses' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
          className="lg:col-span-2"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title="Operational Cities"
        description="Configured service cities, boundary polygons, and active zone counts"
        count={filteredData.length}
      >
        <DataTable
          columns={columns}
          data={filteredData}
          isLoading={isLoading}
          hideToolbar
          emptyMessage="No cities match the selected filters."
          onRowClick={(row) => setSelectedCityId(row.id)}
        />
      </SectionCard>

      <CreateCityModal
        isOpen={isCreateModalOpen || Boolean(selectedCityId)}
        cityId={selectedCityId || undefined}
        onClose={() => {
          setIsCreateModalOpen(false)
          setSelectedCityId(null)
        }}
        onSuccess={(saved) => {
          const wasEdit = Boolean(selectedCityId)
          setIsCreateModalOpen(false)
          setSelectedCityId(null)
          void handleRefresh()
          setSuccessInfo({
            title: wasEdit ? 'City Updated Successfully' : 'City Launched Successfully',
            message: `${saved.name} (${saved.code}) configuration and boundary settings have been saved.`,
          })
        }}
      />

      <SuccessModal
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

export default CitiesListPage
