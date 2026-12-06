import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { listSurgeZones, updateSurgeZone, type SurgeZoneListItem } from '../api/surge'
import { Edit2, Plus, ToggleLeft, ToggleRight } from 'lucide-react'
import { CreateSurgeZoneModal } from '../components/CreateSurgeZoneModal'

export const SurgeZonesPage: React.FC = () => {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'pricing:write')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [editZoneId, setEditZoneId] = useState<string | null>(null)
  const [pendingToggle, setPendingToggle] = useState<SurgeZoneListItem | null>(null)
  const [successInfo, setSuccessInfo] = useState<{ title: string; message: string } | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [tab, setTab] = useState<'all' | 'active' | 'inactive'>('all')
  const [search, setSearch] = useState('')
  const [cityFilter, setCityFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')

  const { data = [], isLoading, isFetching, refetch } = useQuery({
    queryKey: ['surge-zones'],
    queryFn: listSurgeZones,
  })

  const cityOptions = useMemo(() => {
    const codes = Array.from(new Set(data.map((z) => z.cityCode).filter(Boolean))).sort()
    return [
      { value: 'all', label: 'All cities' },
      ...codes.map((code) => ({ value: code, label: code })),
    ]
  }, [data])

  const tabs: ExecutiveTabItem[] = useMemo(
    () => [
      { id: 'all', label: 'All Surge Zones', count: data.length },
      { id: 'active', label: 'Active', count: data.filter((z) => z.isActive).length },
      { id: 'inactive', label: 'Inactive', count: data.filter((z) => !z.isActive).length },
    ],
    [data],
  )

  const filteredZones = useMemo(() => {
    const q = search.trim().toLowerCase()
    return data.filter((z) => {
      if (tab === 'active' && !z.isActive) return false
      if (tab === 'inactive' && z.isActive) return false
      if (statusFilter === 'active' && !z.isActive) return false
      if (statusFilter === 'inactive' && z.isActive) return false
      if (cityFilter !== 'all' && z.cityCode !== cityFilter) return false
      if (q) {
        const hay = `${z.name} ${z.cityCode}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [cityFilter, data, search, statusFilter, tab])

  const hasFilters = Boolean(
    search.trim() || cityFilter !== 'all' || statusFilter !== 'all' || tab !== 'all',
  )

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      updateSurgeZone(id, { isActive }),
    onSuccess: (_res, vars) => {
      const zoneName = pendingToggle?.name ?? 'Surge zone'
      setPendingToggle(null)
      void qc.invalidateQueries({ queryKey: ['surge-zones'] })
      setLastUpdated(formatExecutiveTimestamp())
      setSuccessInfo({
        title: vars.isActive ? 'Surge Zone Activated' : 'Surge Zone Deactivated',
        message: `${zoneName} is now ${vars.isActive ? 'active' : 'inactive'}.`,
      })
    },
  })

  const columns: DataTableColumn<SurgeZoneListItem>[] = [
    {
      key: 'name',
      label: 'Name',
      render: (v: string) => (
        <span className="font-bold text-xs text-slate-900 dark:text-slate-100">{v}</span>
      ),
    },
    { key: 'cityCode', label: 'City' },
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
        const dropActions: DropdownAction[] = []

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
            onClick: () => setPendingToggle(row),
          })
        }

        if (dropActions.length === 0) return null
        return (
          <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={<Edit2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
              onClick={() => setEditZoneId(row.id)}
            >
              Edit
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
        title="Surge Zones"
        description="Areas used by surge rules. The price and times are set in Surge Rules."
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
              onClick={() => setIsCreateModalOpen(true)}
              icon={<Plus className="h-4 w-4" />}
            >
              Add Surge Zone
            </Button>
          ) : undefined
        }
      />

      <p className="text-xs text-slate-500 dark:text-slate-400">
        A surge zone never blocks a ride. It only marks where a surge rule can raise the fare.
      </p>

      <PillTabs
        tabs={tabs}
        activeTab={tab}
        onChange={(id) => setTab(id as 'all' | 'active' | 'inactive')}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setTab('all')
          setSearch('')
          setCityFilter('all')
          setStatusFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search by surge zone name or city..."
          className="lg:col-span-5"
        />
        <ExecutiveFilterSelect
          label="City"
          value={cityFilter}
          onChange={setCityFilter}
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
        title="Surge Zone Boundaries"
        description="Configured geographic regions available to Surge Pricing rules"
        count={filteredZones.length}
      >
        <DataTable
          columns={columns}
          data={filteredZones}
          isLoading={isLoading}
          hideToolbar
          emptyMessage="No surge zones match the selected filters."
          onRowClick={(row) => {
            if (canWrite) {
              setEditZoneId(row.id)
            } else {
              navigate(`/geographic-management/surge-zones/${row.id}/edit`)
            }
          }}
        />
      </SectionCard>

      <CreateSurgeZoneModal
        isOpen={isCreateModalOpen || Boolean(editZoneId)}
        zoneId={editZoneId || undefined}
        onClose={() => {
          setIsCreateModalOpen(false)
          setEditZoneId(null)
        }}
        onSuccess={() => {
          const wasEdit = Boolean(editZoneId)
          setIsCreateModalOpen(false)
          setEditZoneId(null)
          void qc.invalidateQueries({ queryKey: ['surge-zones'] })
          setLastUpdated(formatExecutiveTimestamp())
          setSuccessInfo({
            title: wasEdit ? 'Surge Zone Updated' : 'Surge Zone Created',
            message: 'Surge zone geometry and city configuration have been saved.',
          })
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingToggle)}
        title={pendingToggle?.isActive ? 'Deactivate Surge Zone?' : 'Activate Surge Zone?'}
        description={
          pendingToggle?.isActive
            ? 'Deactivating removes this area from active surge rule matching.'
            : 'Activating makes this area available to linked surge pricing rules.'
        }
        itemName={pendingToggle?.name}
        confirmText={pendingToggle?.isActive ? 'Deactivate' : 'Activate'}
        variant={pendingToggle?.isActive ? 'warning' : 'info'}
        loading={toggleMutation.isPending}
        onConfirm={() => {
          if (pendingToggle) {
            toggleMutation.mutate({ id: pendingToggle.id, isActive: !pendingToggle.isActive })
          }
        }}
        onCancel={() => setPendingToggle(null)}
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

export default SurgeZonesPage
