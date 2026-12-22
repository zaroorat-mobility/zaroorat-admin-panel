import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { Button } from '@/shared/components/ui/Button'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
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
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { useActivateServiceZone, useCities, useDeactivateServiceZone, useServiceZones } from '../hooks'
import type { ServiceZoneListItem, ServiceZoneType } from '../types'
import { Edit2, Eye, Plus, ToggleLeft, ToggleRight } from 'lucide-react'
import { CreateServiceZoneModal } from '../components/CreateServiceZoneModal'

export const ServiceZonesListPage: React.FC = () => {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'geography:write')
  const [tab, setTab] = useState<ServiceZoneType | 'ALL'>('ALL')
  const [cityCode, setCityCode] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [editZoneId, setEditZoneId] = useState<string | null>(null)
  const [pendingToggleZone, setPendingToggleZone] = useState<ServiceZoneListItem | null>(null)
  const [successInfo, setSuccessInfo] = useState<{
    title: string
    message: string
    primaryText: string
    detailZoneId?: string
  } | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const { data: cities = [] } = useCities()
  const { data = [], isLoading, isFetching, refetch } = useServiceZones({
    ...(cityCode ? { cityCode } : {}),
    ...(tab !== 'ALL' ? { zoneType: tab } : {}),
  })
  const activateZone = useActivateServiceZone()
  const deactivateZone = useDeactivateServiceZone()

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleConfirmToggle = async () => {
    if (!pendingToggleZone) return
    const target = pendingToggleZone
    try {
      if (target.isActive) {
        await deactivateZone.mutateAsync(target.id)
      } else {
        await activateZone.mutateAsync(target.id)
      }
      setPendingToggleZone(null)
      void handleRefresh()
      setSuccessInfo({
        title: target.isActive ? 'Zone Deactivated' : 'Zone Activated',
        message: `${target.name} (${target.code}) is now ${target.isActive ? 'inactive' : 'active'}.`,
        primaryText: 'Done',
      })
    } catch {
      setPendingToggleZone(null)
    }
  }

  const cityOptions = useMemo(
    () => [
      { value: '', label: 'All cities' },
      ...cities
        .filter((c) => c.code !== 'GLOBAL')
        .map((c) => ({
          value: c.code,
          label: `${c.name} (${c.code})${c.isActive ? '' : ' — Inactive'}`,
        })),
    ],
    [cities],
  )

  const filteredZones = useMemo(() => {
    const q = search.trim().toLowerCase()
    return data.filter((z) => {
      if (statusFilter === 'active' && !z.isActive) return false
      if (statusFilter === 'inactive' && z.isActive) return false
      if (q) {
        const hay = `${z.name} ${z.code} ${z.cityCode}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [data, search, statusFilter])

  const hasFilters = Boolean(cityCode || search.trim() || statusFilter !== 'all' || tab !== 'ALL')

  const tabs: ExecutiveTabItem[] = [
    { id: 'ALL', label: 'All' },
    { id: 'SERVICE', label: 'Service' },
    { id: 'AIRPORT', label: 'Airport' },
    { id: 'RESTRICTED', label: 'Restricted' },
  ]

  const columns: DataTableColumn<ServiceZoneListItem>[] = [
    {
      key: 'name',
      label: 'Name',
      render: (v: string) => (
        <span className="font-bold text-xs text-slate-900 dark:text-slate-100">{v}</span>
      ),
    },
    {
      key: 'code',
      label: 'Code',
      render: (v: string) => (
        <span className="font-mono text-xs font-semibold text-[#1F2B6D] dark:text-blue-400">
          {v}
        </span>
      ),
    },
    {
      key: 'zoneType',
      label: 'Type',
      render: (v: ServiceZoneType) => {
        if (v === 'AIRPORT') {
          return (
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900">
              Airport
            </span>
          )
        }
        if (v === 'RESTRICTED') {
          return (
            <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900">
              Restricted
            </span>
          )
        }
        return (
          <span className="text-[11px] font-bold text-[#1F2B6D] bg-[#1F2B6D]/[0.07] border border-[#1F2B6D]/15 px-2 py-0.5 rounded-full dark:bg-slate-800 dark:text-blue-400 dark:border-slate-700">
            Service
          </span>
        )
      },
    },
    {
      key: 'cityCode',
      label: 'City',
      render: (v: string) => <span className="font-bold text-xs">{v}</span>,
    },
    { key: 'fareRuleCount', label: 'Fare Rules', align: 'center' },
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
      render: (_, row) => {
        const dropActions: DropdownAction[] = [
          {
            label: 'View Details',
            icon: <Eye className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
            onClick: () => navigate(`/geographic-management/service-zones/${row.id}`),
          },
        ]

        if (canWrite) {
          dropActions.push({
            label: 'Edit Zone',
            icon: <Edit2 className="h-3.5 w-3.5 text-[#1F2B6D] dark:text-blue-400" />,
            onClick: () => setEditZoneId(row.id),
          })

          dropActions.push({
            label: row.isActive ? 'Deactivate Zone' : 'Activate Zone',
            icon: row.isActive ? (
              <ToggleLeft className="h-3.5 w-3.5" />
            ) : (
              <ToggleRight className="h-3.5 w-3.5" />
            ),
            onClick: () => setPendingToggleZone(row),
          })
        }

        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Eye className="w-3.5 h-3.5" />}
              onClick={() => navigate(`/geographic-management/service-zones/${row.id}`)}
            >
              View
            </Button>
            <ActionDropdown actions={dropActions} />
          </div>
        )
      },
    },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Service Zones"
        description="Coverage, airport, and restricted geofences."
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
                setEditZoneId(null)
                setIsCreateModalOpen(true)
              }}
              icon={<Plus className="h-4 w-4" />}
            >
              Add Zone
            </Button>
          ) : undefined
        }
      />

      <PillTabs
        tabs={tabs}
        activeTab={tab}
        onChange={(id) => setTab(id as ServiceZoneType | 'ALL')}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setTab('ALL')
          setCityCode('')
          setSearch('')
          setStatusFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search by zone name, code, or city..."
          className="lg:col-span-5"
        />
        <ExecutiveFilterSelect
          label="City"
          value={cityCode}
          onChange={setCityCode}
          options={cityOptions}
          className="lg:col-span-4"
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
          className="lg:col-span-3"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title="Service Geofences"
        description="Operational coverage, airport pickup zones, and restricted geofences"
        count={filteredZones.length}
      >
        <DataTable
          columns={columns}
          data={filteredZones}
          isLoading={isLoading}
          hideToolbar
          emptyMessage="No service zones match the selected filters."
          onRowClick={(row) => navigate(`/geographic-management/service-zones/${row.id}`)}
        />
      </SectionCard>

      <CreateServiceZoneModal
        isOpen={isCreateModalOpen || Boolean(editZoneId)}
        zoneId={editZoneId || undefined}
        initialCityCode={cityCode || undefined}
        initialZoneType={tab !== 'ALL' ? tab : undefined}
        onClose={() => {
          setIsCreateModalOpen(false)
          setEditZoneId(null)
        }}
        onSuccess={(savedZone) => {
          const wasEdit = Boolean(editZoneId)
          setIsCreateModalOpen(false)
          setEditZoneId(null)
          void handleRefresh()
          setSuccessInfo({
            title: wasEdit ? 'Service Zone Updated' : 'Service Zone Created',
            message: `Zone "${savedZone.name}" (${savedZone.code}) has been saved successfully.`,
            primaryText: 'View Zone Details',
            detailZoneId: savedZone.id,
          })
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingToggleZone)}
        title={pendingToggleZone?.isActive ? 'Deactivate Service Zone?' : 'Activate Service Zone?'}
        description={
          pendingToggleZone?.isActive
            ? 'Deactivating immediately suspends rides and rule enforcement for this geofence.'
            : 'Activating enables live dispatch and fare rule evaluation for this geofence.'
        }
        itemName={
          pendingToggleZone ? `${pendingToggleZone.name} (${pendingToggleZone.code})` : undefined
        }
        confirmText={pendingToggleZone?.isActive ? 'Deactivate' : 'Activate'}
        variant={pendingToggleZone?.isActive ? 'warning' : 'info'}
        loading={activateZone.isPending || deactivateZone.isPending}
        onConfirm={() => void handleConfirmToggle()}
        onCancel={() => setPendingToggleZone(null)}
      />

      <SuccessModal
        isOpen={Boolean(successInfo)}
        onClose={() => setSuccessInfo(null)}
        onPrimaryAction={() => {
          const id = successInfo?.detailZoneId
          setSuccessInfo(null)
          if (id) navigate(`/geographic-management/service-zones/${id}`)
        }}
        onSecondaryAction={
          successInfo?.detailZoneId ? () => setSuccessInfo(null) : undefined
        }
        title={successInfo?.title}
        message={successInfo?.message}
        primaryButtonText={successInfo?.primaryText}
        secondaryButtonText={successInfo?.detailZoneId ? 'Stay on List' : undefined}
      />
    </PageWrapper>
  )
}

export default ServiceZonesListPage
