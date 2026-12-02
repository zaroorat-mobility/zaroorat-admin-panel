import React, { useState } from 'react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Button } from '@/shared/components/ui/Button'
import {
  ExecutivePageHeader,
  SectionCard,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  formatExecutiveTimestamp,
} from '@/shared/components/executive'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { useCities } from '../hooks'
import type { CityListItem } from '../types'
import { Plus, Edit2 } from 'lucide-react'
import { CreateCityModal } from '../components/CreateCityModal'

export const CitiesListPage: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const canWrite = hasPermission(user, 'geography:write')
  const { data = [], isLoading, isFetching, refetch } = useCities()
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [successInfo, setSuccessInfo] = useState<{ title: string; message: string } | null>(null)

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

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

      <SectionCard
        title="Operational Cities"
        description="Configured service cities, boundary polygons, and active zone counts"
        count={data.length}
      >
        <DataTable
          columns={columns}
          data={data}
          isLoading={isLoading}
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
