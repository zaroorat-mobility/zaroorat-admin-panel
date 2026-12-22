import React, { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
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
import { useCities, useUpdateCity } from '../hooks'
import type { CityListItem } from '../types'
import { Plus, Edit2, ToggleLeft, ToggleRight, AlertCircle, X } from 'lucide-react'
import { CreateCityModal } from '../components/CreateCityModal'

type CityTab = 'all' | 'active' | 'inactive'

function parseCityTab(value: string | null): CityTab {
  if (value === 'active' || value === 'inactive') return value
  return 'all'
}

export const CitiesListPage: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'geography:write')
  const [searchParams, setSearchParams] = useSearchParams()
  const { data = [], isLoading, isFetching, refetch } = useCities()
  const updateCityMutation = useUpdateCity()
  const tab = parseCityTab(searchParams.get('tab'))
  const [search, setSearch] = useState('')
  const [stateFilter, setStateFilter] = useState('all')
  const [boundaryFilter, setBoundaryFilter] = useState('all')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null)
  const [pendingToggleCity, setPendingToggleCity] = useState<CityListItem | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [successInfo, setSuccessInfo] = useState<{
    title: string
    message: string
    targetTab?: CityTab
  } | null>(null)

  const setTab = (next: CityTab) => {
    setSearchParams(
      (prev) => {
        const updated = new URLSearchParams(prev)
        if (next === 'all') updated.delete('tab')
        else updated.set('tab', next)
        return updated
      },
      { replace: true },
    )
  }

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleConfirmToggle = async () => {
    if (!pendingToggleCity) return
    const target = pendingToggleCity
    const nextActive = !target.isActive
    setActionError(null)
    try {
      await updateCityMutation.mutateAsync({
        id: target.id,
        payload: { isActive: nextActive },
      })
      setPendingToggleCity(null)
      void handleRefresh()
      setSuccessInfo({
        title: nextActive ? 'City Activated' : 'City Deactivated',
        message: nextActive
          ? `${target.name} (${target.code}) is now active and available for operations.`
          : `${target.name} (${target.code}) is now inactive and listed under the Inactive tab. New pickups are disabled immediately.`,
        targetTab: nextActive ? 'active' : 'inactive',
      })
    } catch (err: unknown) {
      setPendingToggleCity(null)
      const message =
        err instanceof Error
          ? err.message
          : `Failed to ${nextActive ? 'activate' : 'deactivate'} ${target.name}.`
      setActionError(message)
    }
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
      if (stateFilter !== 'all' && c.state !== stateFilter) return false
      if (boundaryFilter === 'configured' && !c.hasBoundary) return false
      if (boundaryFilter === 'none' && c.hasBoundary) return false
      if (q) {
        const hay = `${c.name} ${c.code} ${c.state ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [boundaryFilter, data, search, stateFilter, tab])

  const hasFilters = Boolean(
    search.trim() || stateFilter !== 'all' || boundaryFilter !== 'all' || tab !== 'all',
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
          <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-semibold text-xs">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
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
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            {row.code !== 'GLOBAL' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={
                  row.isActive ? (
                    <ToggleLeft className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                  ) : (
                    <ToggleRight className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  )
                }
                onClick={() => {
                  setActionError(null)
                  setPendingToggleCity(row)
                }}
              >
                {row.isActive ? 'Deactivate' : 'Activate'}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Edit2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
              onClick={() => setSelectedCityId(row.id)}
            >
              Edit
            </Button>
          </div>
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
          value={tab}
          onChange={(v) => setTab(parseCityTab(v))}
          options={[
            { value: 'all', label: 'All statuses' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
          className="lg:col-span-2"
        />
      </ExecutiveFilterBar>

      {actionError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setActionError(null)}
            className="rounded p-0.5 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-900/50"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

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
          onRowClick={canWrite ? (row) => setSelectedCityId(row.id) : undefined}
        />
      </SectionCard>

      <CreateCityModal
        isOpen={isCreateModalOpen || Boolean(selectedCityId)}
        cityId={selectedCityId || undefined}
        onSelectExistingCity={(existing) => {
          setIsCreateModalOpen(false)
          setSelectedCityId(existing.id)
        }}
        onClose={() => {
          setIsCreateModalOpen(false)
          setSelectedCityId(null)
        }}
        onSuccess={(saved) => {
          const wasEdit = Boolean(selectedCityId)
          const previousCity = wasEdit ? data.find((c) => c.id === selectedCityId) : undefined
          const statusChanged = previousCity ? previousCity.isActive !== saved.isActive : false
          setIsCreateModalOpen(false)
          setSelectedCityId(null)
          void handleRefresh()
          setSuccessInfo({
            title: wasEdit ? 'City Updated Successfully' : 'City Launched Successfully',
            message: `${saved.name} (${saved.code}) configuration and boundary settings have been saved. Status: ${saved.isActive ? 'Active' : 'Inactive'}.`,
            targetTab: statusChanged ? (saved.isActive ? 'active' : 'inactive') : undefined,
          })
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingToggleCity)}
        title={pendingToggleCity?.isActive ? 'Deactivate City?' : 'Activate City?'}
        description={
          pendingToggleCity?.isActive
            ? 'New pickups and driver map zone enforcement stop immediately for this city. It will move to the Inactive tab.'
            : 'Activating re-enables bookings and zone enforcement if all required setup checks pass.'
        }
        itemName={
          pendingToggleCity ? `${pendingToggleCity.name} (${pendingToggleCity.code})` : undefined
        }
        confirmText={pendingToggleCity?.isActive ? 'Deactivate' : 'Activate'}
        variant={pendingToggleCity?.isActive ? 'warning' : 'info'}
        loading={updateCityMutation.isPending}
        onConfirm={() => void handleConfirmToggle()}
        onCancel={() => setPendingToggleCity(null)}
      />

      <SuccessModal
        isOpen={Boolean(successInfo)}
        onClose={() => setSuccessInfo(null)}
        onPrimaryAction={() => {
          const nextTab = successInfo?.targetTab
          setSuccessInfo(null)
          if (nextTab && tab !== 'all' && tab !== nextTab) {
            setTab(nextTab)
          }
        }}
        onSecondaryAction={
          successInfo?.targetTab && tab !== 'all' && tab !== successInfo.targetTab
            ? () => setSuccessInfo(null)
            : undefined
        }
        title={successInfo?.title}
        message={successInfo?.message}
        primaryButtonText={
          successInfo?.targetTab && tab !== 'all' && tab !== successInfo.targetTab
            ? `View ${successInfo.targetTab === 'inactive' ? 'Inactive' : 'Active'} Tab`
            : 'Done'
        }
        secondaryButtonText={
          successInfo?.targetTab && tab !== 'all' && tab !== successInfo.targetTab
            ? 'Stay Here'
            : undefined
        }
      />
    </PageWrapper>
  )
}

export default CitiesListPage
