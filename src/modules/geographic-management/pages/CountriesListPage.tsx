import React, { useMemo, useState } from 'react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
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
import { useCountries } from '../hooks'
import type { Country } from '../types'

type CountryTab = 'all' | 'active' | 'inactive'

export const CountriesListPage: React.FC = () => {
  const { data = [], isLoading, isFetching, refetch } = useCountries()
  const [tab, setTab] = useState<CountryTab>('all')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const tabs: ExecutiveTabItem[] = useMemo(
    () => [
      { id: 'all', label: 'All Countries', count: data.length },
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
      if (q && !c.name.toLowerCase().includes(q) && !c.code.toLowerCase().includes(q)) return false
      return true
    })
  }, [data, search, statusFilter, tab])

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all' || tab !== 'all')

  const columns: DataTableColumn<Country>[] = [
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
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Countries"
        description="Reference countries available for geographic hierarchy and localization."
        backTo="/geographic-management"
        lastUpdated={lastUpdated}
        onRefresh={() => void handleRefresh()}
        isRefreshing={isFetching}
      />

      <PillTabs tabs={tabs} activeTab={tab} onChange={(id) => setTab(id as CountryTab)} />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setTab('all')
          setSearch('')
          setStatusFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search by country name or ISO code..."
          className="lg:col-span-8"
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
          className="lg:col-span-4"
        />
      </ExecutiveFilterBar>

      <SectionCard
        title="Countries Directory"
        description="Configured operational reference countries"
        count={filteredData.length}
      >
        <DataTable
          columns={columns}
          data={filteredData}
          isLoading={isLoading}
          hideToolbar
          emptyMessage="No countries match the selected filters."
        />
      </SectionCard>
    </PageWrapper>
  )
}

export default CountriesListPage
