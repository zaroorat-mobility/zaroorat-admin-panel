import React, { useMemo, useState } from 'react'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Modal } from '@/shared/components/ui/Modal'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import CustomSelect from '@/shared/components/ui/CustomSelect'
import SearchableDropdown from '@/shared/components/ui/SearchableDropdown'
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
import { useCountries, useCreateState, useStates, useUpdateState } from '../hooks'
import type { State, StateDivisionType } from '../types'
import { Plus, MapPin, Edit2, AlertCircle } from 'lucide-react'

export interface CatalogStateItem {
  code: string
  name: string
  divisionType: StateDivisionType
  lgdCode: number
  isoCode: string
}

export const INDIAN_STATES_CATALOG: CatalogStateItem[] = [
  { code: 'AP', name: 'Andhra Pradesh', divisionType: 'STATE', lgdCode: 28, isoCode: 'IN-AP' },
  { code: 'AR', name: 'Arunachal Pradesh', divisionType: 'STATE', lgdCode: 12, isoCode: 'IN-AR' },
  { code: 'AS', name: 'Assam', divisionType: 'STATE', lgdCode: 18, isoCode: 'IN-AS' },
  { code: 'BR', name: 'Bihar', divisionType: 'STATE', lgdCode: 10, isoCode: 'IN-BR' },
  { code: 'CG', name: 'Chhattisgarh', divisionType: 'STATE', lgdCode: 22, isoCode: 'IN-CG' },
  { code: 'GA', name: 'Goa', divisionType: 'STATE', lgdCode: 30, isoCode: 'IN-GA' },
  { code: 'GJ', name: 'Gujarat', divisionType: 'STATE', lgdCode: 24, isoCode: 'IN-GJ' },
  { code: 'HR', name: 'Haryana', divisionType: 'STATE', lgdCode: 6, isoCode: 'IN-HR' },
  { code: 'HP', name: 'Himachal Pradesh', divisionType: 'STATE', lgdCode: 2, isoCode: 'IN-HP' },
  { code: 'JH', name: 'Jharkhand', divisionType: 'STATE', lgdCode: 20, isoCode: 'IN-JH' },
  { code: 'KA', name: 'Karnataka', divisionType: 'STATE', lgdCode: 29, isoCode: 'IN-KA' },
  { code: 'KL', name: 'Kerala', divisionType: 'STATE', lgdCode: 32, isoCode: 'IN-KL' },
  { code: 'MP', name: 'Madhya Pradesh', divisionType: 'STATE', lgdCode: 23, isoCode: 'IN-MP' },
  { code: 'MH', name: 'Maharashtra', divisionType: 'STATE', lgdCode: 27, isoCode: 'IN-MH' },
  { code: 'MN', name: 'Manipur', divisionType: 'STATE', lgdCode: 14, isoCode: 'IN-MN' },
  { code: 'ML', name: 'Meghalaya', divisionType: 'STATE', lgdCode: 17, isoCode: 'IN-ML' },
  { code: 'MZ', name: 'Mizoram', divisionType: 'STATE', lgdCode: 15, isoCode: 'IN-MZ' },
  { code: 'NL', name: 'Nagaland', divisionType: 'STATE', lgdCode: 13, isoCode: 'IN-NL' },
  { code: 'OD', name: 'Odisha', divisionType: 'STATE', lgdCode: 21, isoCode: 'IN-OD' },
  { code: 'PB', name: 'Punjab', divisionType: 'STATE', lgdCode: 3, isoCode: 'IN-PB' },
  { code: 'RJ', name: 'Rajasthan', divisionType: 'STATE', lgdCode: 8, isoCode: 'IN-RJ' },
  { code: 'SK', name: 'Sikkim', divisionType: 'STATE', lgdCode: 11, isoCode: 'IN-SK' },
  { code: 'TN', name: 'Tamil Nadu', divisionType: 'STATE', lgdCode: 33, isoCode: 'IN-TN' },
  { code: 'TG', name: 'Telangana', divisionType: 'STATE', lgdCode: 36, isoCode: 'IN-TG' },
  { code: 'TR', name: 'Tripura', divisionType: 'STATE', lgdCode: 16, isoCode: 'IN-TR' },
  { code: 'UP', name: 'Uttar Pradesh', divisionType: 'STATE', lgdCode: 9, isoCode: 'IN-UP' },
  { code: 'UK', name: 'Uttarakhand', divisionType: 'STATE', lgdCode: 5, isoCode: 'IN-UK' },
  { code: 'WB', name: 'West Bengal', divisionType: 'STATE', lgdCode: 19, isoCode: 'IN-WB' },
  { code: 'AN', name: 'Andaman and Nicobar Islands', divisionType: 'UNION_TERRITORY', lgdCode: 35, isoCode: 'IN-AN' },
  { code: 'CH', name: 'Chandigarh', divisionType: 'UNION_TERRITORY', lgdCode: 4, isoCode: 'IN-CH' },
  { code: 'DH', name: 'Dadra and Nagar Haveli and Daman and Diu', divisionType: 'UNION_TERRITORY', lgdCode: 26, isoCode: 'IN-DH' },
  { code: 'DL', name: 'Delhi', divisionType: 'UNION_TERRITORY', lgdCode: 7, isoCode: 'IN-DL' },
  { code: 'JK', name: 'Jammu and Kashmir', divisionType: 'UNION_TERRITORY', lgdCode: 1, isoCode: 'IN-JK' },
  { code: 'LA', name: 'Ladakh', divisionType: 'UNION_TERRITORY', lgdCode: 37, isoCode: 'IN-LA' },
  { code: 'LD', name: 'Lakshadweep', divisionType: 'UNION_TERRITORY', lgdCode: 31, isoCode: 'IN-LD' },
  { code: 'PY', name: 'Puducherry', divisionType: 'UNION_TERRITORY', lgdCode: 34, isoCode: 'IN-PY' },
]

type ModalMode = 'create' | 'edit' | null

export const StatesListPage: React.FC = () => {
  const user = useAuthStore((s) => s.user)
  const canWrite =
    !user ||
    user.roles?.includes('system_admin') ||
    user.roles?.includes('admin') ||
    hasPermission(user, 'geography:write')

  const { data: countries = [] } = useCountries()
  const { data: states = [], isLoading, isFetching, refetch } = useStates({ countryCode: 'IN' })
  const createState = useCreateState()
  const updateState = useUpdateState()

  const [modalMode, setModalMode] = useState<ModalMode>(null)
  const [editing, setEditing] = useState<State | null>(null)
  const [countryCode, setCountryCode] = useState('IN')
  const [selectedCatalogCode, setSelectedCatalogCode] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false)
  const [successInfo, setSuccessInfo] = useState<{ title: string; message: string } | null>(null)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())
  const [divisionTab, setDivisionTab] = useState<'ALL' | StateDivisionType>('ALL')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const divisionTabs: ExecutiveTabItem[] = useMemo(
    () => [
      { id: 'ALL', label: 'All Divisions', count: states.length },
      {
        id: 'STATE',
        label: 'States',
        count: states.filter((s) => s.divisionType === 'STATE').length,
      },
      {
        id: 'UNION_TERRITORY',
        label: 'Union Territories',
        count: states.filter((s) => s.divisionType === 'UNION_TERRITORY').length,
      },
    ],
    [states],
  )

  const filteredStates = useMemo(() => {
    const q = search.trim().toLowerCase()
    return states.filter((s) => {
      if (divisionTab !== 'ALL' && s.divisionType !== divisionTab) return false
      if (statusFilter === 'active' && !s.isActive) return false
      if (statusFilter === 'inactive' && s.isActive) return false
      if (q) {
        const hay = `${s.name} ${s.code} ${s.isoCode ?? ''} ${s.lgdCode ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [divisionTab, search, states, statusFilter])

  const hasFilters = Boolean(search.trim() || statusFilter !== 'all' || divisionTab !== 'ALL')

  const existingCodes = useMemo(() => new Set(states.map((s) => s.code.toUpperCase())), [states])

  const catalogList = useMemo(
    () => [...INDIAN_STATES_CATALOG].sort((a, b) => a.name.localeCompare(b.name)),
    [],
  )

  const catalogDropdownItems = useMemo(
    () =>
      catalogList.map((item) => ({
        id: item.code,
        name: `${item.name} (${item.code})${existingCodes.has(item.code) ? ' • Added' : ''}`,
      })),
    [catalogList, existingCodes],
  )

  const countryOptions = useMemo(() => {
    if (countries.length === 0) return [{ label: 'India (IN)', value: 'IN' }]
    return countries.map((c) => ({ label: `${c.name} (${c.code})`, value: c.code }))
  }, [countries])

  const openCreate = () => {
    setModalMode('create')
    setEditing(null)
    setSelectedCatalogCode('')
    setCode('')
    setName('')
    setCountryCode('IN')
    setIsActive(true)
    setFormError(null)
    setConfirmSaveOpen(false)
  }

  const openEdit = (row: State) => {
    setModalMode('edit')
    setEditing(row)
    setSelectedCatalogCode(row.code)
    setCode(row.code)
    setName(row.name)
    setCountryCode(row.countryCode)
    setIsActive(row.isActive)
    setFormError(null)
    setConfirmSaveOpen(false)
  }

  const closeModal = () => {
    if (createState.isPending || updateState.isPending || confirmSaveOpen) return
    setModalMode(null)
    setEditing(null)
    setFormError(null)
  }

  const handleCatalogSelect = (catCode: string) => {
    setSelectedCatalogCode(catCode)
    const match = catalogList.find((c) => c.code === catCode)
    if (match) {
      setCode(match.code)
      setName(match.name)
      setIsActive(true)
    }
  }

  const handleRefresh = async () => {
    await refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const handleRequestSave = () => {
    if (!name.trim() || (modalMode === 'create' && !code.trim())) {
      setFormError('Please provide both State Code and State Name.')
      return
    }
    setFormError(null)
    setConfirmSaveOpen(true)
  }

  const handleConfirmSave = async () => {
    setFormError(null)
    const cleanCode = code.trim().toUpperCase()
    const cleanName = name.trim()
    try {
      if (modalMode === 'create') {
        const match = catalogList.find((c) => c.code === cleanCode)
        await createState.mutateAsync({
          countryCode,
          code: cleanCode,
          name: cleanName,
          divisionType: match?.divisionType ?? 'STATE',
          lgdCode: match?.lgdCode ?? null,
          isoCode: match?.isoCode ?? null,
          isActive,
        })
        setConfirmSaveOpen(false)
        setModalMode(null)
        setEditing(null)
        setSuccessInfo({
          title: 'State Added Successfully',
          message: `${cleanName} (${cleanCode}) is now saved for operational cities.`,
        })
      } else if (editing) {
        await updateState.mutateAsync({
          id: editing.id,
          payload: { name: cleanName, isActive },
        })
        setConfirmSaveOpen(false)
        setModalMode(null)
        setEditing(null)
        setSuccessInfo({
          title: 'State Updated Successfully',
          message: `Updates to ${cleanName} (${cleanCode}) have been saved.`,
        })
      }
      setLastUpdated(formatExecutiveTimestamp())
    } catch (err: unknown) {
      setConfirmSaveOpen(false)
      const msg = err instanceof Error ? err.message : 'Failed to save state'
      setFormError(msg)
    }
  }

  const columns: DataTableColumn<State>[] = [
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
        <span className="text-slate-900 dark:text-slate-100 font-semibold text-xs">{v}</span>
      ),
    },
    {
      key: 'countryCode',
      label: 'Country',
      render: () => <span className="text-slate-600 dark:text-slate-300 text-xs">India</span>,
    },
    {
      key: 'isActive',
      label: 'Status',
      align: 'center',
      render: (v: boolean) => (
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
            v ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${v ? 'bg-emerald-500' : 'bg-rose-500'}`} />
          {v ? 'Active' : 'Inactive'}
        </span>
      ),
    },
    ...(canWrite
      ? [
          {
            key: 'id',
            label: 'Actions',
            align: 'right',
            render: (_: string, row: State) => (
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={<Edit2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />}
                onClick={(e) => {
                  e.stopPropagation()
                  openEdit(row)
                }}
              >
                Edit
              </Button>
            ),
          } as DataTableColumn<State>,
        ]
      : []),
  ]

  const isSaving = createState.isPending || updateState.isPending
  const isCreate = modalMode === 'create'

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="States"
        description="Add and manage states or union territories for operational cities."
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
              onClick={openCreate}
              icon={<Plus className="h-4 w-4" />}
            >
              Add State
            </Button>
          ) : undefined
        }
      />

      <PillTabs
        tabs={divisionTabs}
        activeTab={divisionTab}
        onChange={(id) => setDivisionTab(id as 'ALL' | StateDivisionType)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setDivisionTab('ALL')
          setSearch('')
          setStatusFilter('all')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search by state name, code, ISO, or LGD code..."
          className="lg:col-span-5"
        />
        <ExecutiveFilterSelect
          label="Division Type"
          value={divisionTab}
          onChange={(v) => setDivisionTab(v as 'ALL' | StateDivisionType)}
          options={[
            { value: 'ALL', label: 'All divisions' },
            { value: 'STATE', label: 'State' },
            { value: 'UNION_TERRITORY', label: 'Union Territory' },
          ]}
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
        title="Operational States & Territories"
        description="Configured administrative states available when launching new cities"
        count={filteredStates.length}
      >
        <DataTable
          columns={columns}
          data={filteredStates}
          isLoading={isLoading}
          hideToolbar
          emptyMessage="No states or union territories match the selected filters."
          pageSizeOptions={[10, 20, 50]}
        />
      </SectionCard>

      <Modal
        isOpen={Boolean(modalMode)}
        onClose={closeModal}
        size="md"
        icon={<MapPin className="w-5 h-5" />}
        title={isCreate ? 'Add State' : `Edit ${editing?.name}`}
        subtitle={
          isCreate
            ? 'Create a new state or union territory.'
            : 'Update state operational details.'
        }
        footer={
          <>
            <Button type="button" variant="outline" onClick={closeModal} disabled={isSaving}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={handleRequestSave}
              loading={isSaving}
              disabled={isSaving || !name.trim() || (isCreate && !code.trim())}
              icon={<Plus className="w-4 h-4" />}
            >
              {isCreate ? 'Create State' : 'Save Changes'}
            </Button>
          </>
        }
      >
        <div className="space-y-4 text-left">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <CustomSelect
            label="Country *"
            options={countryOptions}
            value={countryCode}
            onChange={setCountryCode}
            disabled={!isCreate || isSaving}
          />

          {isCreate && (
            <SearchableDropdown
              label="Select State from Official Catalog"
              items={catalogDropdownItems}
              selectedId={selectedCatalogCode}
              onSelect={(val) => handleCatalogSelect(String(val))}
              placeholder="Search Indian state or union territory..."
            />
          )}

          {isCreate && (
            <Input
              label="State Code *"
              placeholder="e.g. MH"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              maxLength={10}
              helperText="Official state code (e.g. MH for Maharashtra)."
              className="uppercase font-mono"
              disabled={isSaving}
            />
          )}

          <Input
            label="State Name *"
            placeholder="e.g. Maharashtra"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isSaving}
          />

          <label className="flex items-start gap-2.5 cursor-pointer select-none p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#1F2B6D]"
            />
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">Active</span>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Inactive states will not be available for operational cities.
              </p>
            </div>
          </label>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmSaveOpen}
        title={isCreate ? 'Create Operational State?' : 'Save State Changes?'}
        description={
          isCreate
            ? 'Adds this state to the geographic catalog for operational city launches.'
            : 'Updates the display name and operational availability of this state.'
        }
        itemName={`${name.trim()} (${code.trim().toUpperCase()})`}
        confirmText={isCreate ? 'Create State' : 'Save Changes'}
        variant="info"
        loading={isSaving}
        onConfirm={() => void handleConfirmSave()}
        onCancel={() => setConfirmSaveOpen(false)}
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

export default StatesListPage
