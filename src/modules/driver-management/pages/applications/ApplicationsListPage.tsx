import React, { useEffect, useMemo, useState } from 'react'
import { useMatch, useNavigate, useParams } from 'react-router-dom'
import { useApplications, useApplicationStats, useDeleteApplication } from '../../hooks'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { Button } from '@/shared/components/ui/Button'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  ExecutiveDateInput,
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
import { useToast } from '@/shared/context/toast'
import {
  ClipboardList,
  ShieldCheck,
  ShieldAlert,
  Plus,
  Trash2,
  Eye,
  Edit,
  Clock,
  Ban,
  AlertTriangle,
} from 'lucide-react'
import { ApplicationSourceBadge, ActionDropdown, ManualRegistrationModal } from '../../components'
import type { DriverApplicationEntity } from '../../types'

type ApplicationTab =
  | 'all'
  | 'pending_review'
  | 'under_review'
  | 'resubmission_required'
  | 'approved'
  | 'rejected'

export const ApplicationsListPage: React.FC = () => {
  const navigate = useNavigate()
  const { id: routeEditId } = useParams<{ id: string }>()
  const isNewRoute = Boolean(useMatch('/driver-management/applications/new'))
  const isEditRoute = Boolean(useMatch('/driver-management/applications/:id/edit'))
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteSuccessOpen, setDeleteSuccessOpen] = useState(false)
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false)
  const [editingApplicationId, setEditingApplicationId] = useState<string | undefined>(undefined)
  const [activeTab, setActiveTab] = useState<ApplicationTab>('all')
  const [search, setSearch] = useState('')
  const [vehicleFilter, setVehicleFilter] = useState('all')
  const [sourceFilter, setSourceFilter] = useState('all')
  const [submittedFrom, setSubmittedFrom] = useState('')
  const [submittedTo, setSubmittedTo] = useState('')
  const { error: showError } = useToast()

  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  useEffect(() => {
    if (isNewRoute) {
      setEditingApplicationId(undefined)
      setIsRegisterModalOpen(true)
    } else if (isEditRoute && routeEditId) {
      setEditingApplicationId(routeEditId)
      setIsRegisterModalOpen(true)
    }
  }, [isNewRoute, isEditRoute, routeEditId])

  const openCreateModal = () => {
    setEditingApplicationId(undefined)
    setIsRegisterModalOpen(true)
  }

  const openEditModal = (appId: string) => {
    setEditingApplicationId(appId)
    setIsRegisterModalOpen(true)
  }

  const handleCloseRegistrationModal = () => {
    setIsRegisterModalOpen(false)
    setEditingApplicationId(undefined)
    if (isNewRoute || isEditRoute) {
      navigate('/driver-management/applications', { replace: true })
    }
  }

  // ponytail: DataTable pages client-side, so only the newest 100 (backend max) are listed;
  // add server-side paging to DataTable when applications outgrow that.
  const { data, isLoading, isFetching, isError, refetch } = useApplications({ limit: 100 })
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useApplicationStats()
  const { mutate: deleteApp, isPending: isDeleting } = useDeleteApplication()

  // Keep last updated timestamp synchronized whenever realtime data arrives
  React.useEffect(() => {
    if (data || stats) {
      setLastUpdated(formatExecutiveTimestamp())
    }
  }, [data, stats])

  const handleRefresh = () => {
    void refetch()
    void refetchStats()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const columns: DataTableColumn<DriverApplicationEntity>[] = [
    {
      key: "applicationId",
      label: "Application ID",
      sortable: true,
      align: "left",
      render: (value) => (
        <span className="font-mono text-xs font-bold text-[#1F2B6D] dark:text-[#8B93D9]">{value}</span>
      ),
    },
    {
      key: "driverName",
      label: "Driver Name",
      sortable: true,
      align: "left",
      render: (value, row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#1F2B6D] text-white flex items-center justify-center font-bold text-xs flex-shrink-0 shadow-sm">
            {value.charAt(0).toUpperCase()}
          </div>
          <div className="flex flex-col text-left min-w-0">
            <p className="font-bold text-xs text-slate-800 dark:text-white hover:text-[#1F2B6D] dark:hover:text-[#8B93D9] transition-colors truncate">
              {value}
            </p>
            <p className="text-[10px] text-slate-400 font-mono truncate">{row.mobileNumber}</p>
          </div>
        </div>
      ),
    },
    {
      key: "vehicleType",
      label: "Vehicle Category",
      sortable: true,
      render: (value) => (
        <span className="capitalize font-semibold text-xs text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-300 px-2 py-0.5 rounded">
          {value}
        </span>
      ),
    },
    {
      key: "source",
      label: "Source",
      sortable: true,
      render: (value) => <ApplicationSourceBadge source={value} />,
    },
    {
      key: "submittedAt",
      label: "Submission Date",
      sortable: true,
      render: (value) => (
        <span className="text-xs text-slate-600 dark:text-slate-400">
          {new Date(value).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      key: "applicationStatus",
      label: "Review Status",
      sortable: true,
      render: (value) => <StatusBadge status={value} />,
    },
    {
      key: "actions",
      label: "Actions",
      align: "center",
      render: (_, row) => (
        <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => navigate(`/driver-management/applications/${row.id}`)}
          >
            Review
          </Button>
          <ActionDropdown
            actions={[
              {
                label: "Review Details",
                icon: <Eye className="h-3.5 w-3.5" />,
                onClick: () => navigate(`/driver-management/applications/${row.id}`),
              },
              {
                label: "Edit Application",
                icon: <Edit className="h-3.5 w-3.5" />,
                onClick: () => openEditModal(row.id),
              },
              {
                label: "Delete Record",
                icon: <Trash2 className="h-3.5 w-3.5" />,
                onClick: () => setDeleteId(row.id),
                variant: 'danger',
              },
            ]}
          />
        </div>
      ),
    },
  ]

  const activeData = useMemo(() => data?.data ?? [], [data?.data])

  const totalApps = stats?.total ?? 0
  const pendingReview = stats?.pendingReview ?? 0
  const underReview = stats?.underReview ?? 0
  const resubmissionRequired =
    (stats as any)?.resubmissionRequired != null ? (stats as any).resubmissionRequired : '—'
  const approved = stats?.approved ?? 0
  const rejected = stats?.rejected ?? 0

  const tabCounts = useMemo(() => {
    const counts = {
      all: activeData.length,
      pending_review: 0,
      under_review: 0,
      resubmission_required: 0,
      approved: 0,
      rejected: 0,
    }
    for (const row of activeData) {
      const status = String(row.applicationStatus || '').toLowerCase()
      if (status === 'pending_review' || status === 'submitted') counts.pending_review++
      else if (status === 'under_review') counts.under_review++
      else if (status === 'resubmission_required') counts.resubmission_required++
      else if (status === 'approved') counts.approved++
      else if (status === 'rejected') counts.rejected++
    }
    return counts
  }, [activeData])

  const filteredData = useMemo(() => {
    const q = search.trim().toLowerCase()
    const fromBound = submittedFrom ? new Date(`${submittedFrom}T00:00:00`) : null
    const toBound = submittedTo ? new Date(`${submittedTo}T23:59:59.999`) : null

    return activeData.filter((row) => {
      const status = String(row.applicationStatus || '').toLowerCase()
      if (activeTab === 'pending_review' && status !== 'pending_review' && status !== 'submitted') {
        return false
      }
      if (activeTab === 'under_review' && status !== 'under_review') return false
      if (activeTab === 'resubmission_required' && status !== 'resubmission_required') return false
      if (activeTab === 'approved' && status !== 'approved') return false
      if (activeTab === 'rejected' && status !== 'rejected') return false

      if (vehicleFilter !== 'all' && String(row.vehicleType || '').toLowerCase() !== vehicleFilter) {
        return false
      }
      if (sourceFilter !== 'all' && String(row.source || '').toLowerCase() !== sourceFilter) {
        return false
      }

      if (fromBound || toBound) {
        const subDate = row.submittedAt ? new Date(row.submittedAt) : null
        if (!subDate || Number.isNaN(subDate.getTime())) return false
        if (fromBound && subDate < fromBound) return false
        if (toBound && subDate > toBound) return false
      }

      if (q) {
        const hit =
          row.driverName.toLowerCase().includes(q) ||
          row.mobileNumber.toLowerCase().includes(q) ||
          row.applicationId.toLowerCase().includes(q)
        if (!hit) return false
      }

      return true
    })
  }, [activeData, activeTab, vehicleFilter, sourceFilter, submittedFrom, submittedTo, search])

  const tabs: ExecutiveTabItem[] = useMemo(
    () => [
      { id: 'all', label: 'All Applications', count: tabCounts.all, icon: ClipboardList },
      { id: 'pending_review', label: 'Pending Review', count: tabCounts.pending_review, icon: ShieldAlert },
      { id: 'under_review', label: 'Under Review', count: tabCounts.under_review, icon: Clock },
      {
        id: 'resubmission_required',
        label: 'Resubmission',
        count: tabCounts.resubmission_required,
        icon: AlertTriangle,
      },
      { id: 'approved', label: 'Approved', count: tabCounts.approved, icon: ShieldCheck },
      { id: 'rejected', label: 'Rejected', count: tabCounts.rejected, icon: Ban },
    ],
    [tabCounts],
  )

  const hasFilters = Boolean(
    search.trim() || vehicleFilter !== 'all' || sourceFilter !== 'all' || submittedFrom || submittedTo,
  )

  const handleDeleteConfirm = () => {
    if (deleteId) {
      deleteApp(deleteId, {
        onSuccess: () => {
          setDeleteId(null)
          refetch()
          setDeleteSuccessOpen(true)
        },
        onError: (err: unknown) => {
          setDeleteId(null)
          showError(
            "Delete unavailable",
            err instanceof Error ? err.message : "Could not delete this application",
          )
        },
      })
    }
  }

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Driver Applications"
        description="Verify driver partner applications, KYC compliance files, and transport permits."
        liveIndicator
        lastUpdated={lastUpdated}
        onRefresh={handleRefresh}
        isRefreshing={isFetching}
        actions={
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={openCreateModal}
            icon={<Plus className="w-4 h-4" />}
          >
            Manual Registration
          </Button>
        }
      />

      {/* ─── 2. Top 6 Metric KPI Cards (Single-Color Brand Navy) ────────── */}
      <InfoCardGrid className="grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <InfoCard
          label="Total Applications"
          value={totalApps}
          icon={ClipboardList}
          variant="blue"
          loading={statsLoading}
          subtitle="All time submitted"
        />
        <InfoCard
          label="Pending Review"
          value={pendingReview}
          icon={ShieldAlert}
          variant="blue"
          loading={statsLoading}
          subtitle="Awaiting initial audit"
        />
        <InfoCard
          label="Under Review"
          value={underReview}
          icon={Clock}
          variant="blue"
          loading={statsLoading}
          subtitle="In document verification"
        />
        <InfoCard
          label="Resubmission Required"
          value={resubmissionRequired}
          icon={AlertTriangle}
          variant="blue"
          loading={statsLoading}
          subtitle="Fix requested by reviewer"
        />
        <InfoCard
          label="Approved"
          value={approved}
          icon={ShieldCheck}
          variant="blue"
          loading={statsLoading}
          subtitle="Ready for onboarding"
        />
        <InfoCard
          label="Rejected"
          value={rejected}
          icon={Ban}
          variant="blue"
          loading={statsLoading}
          subtitle="Needs attention / re-upload"
        />
      </InfoCardGrid>

      <PillTabs
        tabs={tabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as ApplicationTab)}
      />

      <ExecutiveFilterBar
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('')
          setVehicleFilter('all')
          setSourceFilter('all')
          setSubmittedFrom('')
          setSubmittedTo('')
        }}
      >
        <ExecutiveSearchInput
          label="Search"
          value={search}
          onChange={setSearch}
          placeholder="Search by driver name, mobile, or application ID..."
          className="lg:col-span-4"
        />
        <ExecutiveFilterSelect
          label="Vehicle Category"
          value={vehicleFilter}
          onChange={setVehicleFilter}
          options={[
            { value: 'all', label: 'All categories' },
            { value: 'cab', label: 'Cab' },
            { value: 'auto', label: 'Auto' },
            { value: 'bike', label: 'Bike' },
          ]}
          className="lg:col-span-2"
        />
        <ExecutiveFilterSelect
          label="Source"
          value={sourceFilter}
          onChange={setSourceFilter}
          options={[
            { value: 'all', label: 'All sources' },
            { value: 'driver_app', label: 'Driver App' },
            { value: 'admin_manual', label: 'Admin Manual' },
          ]}
          className="lg:col-span-2"
        />
        <ExecutiveDateInput
          label="Submitted From"
          placeholder="From date"
          value={submittedFrom}
          onChange={setSubmittedFrom}
          className="lg:col-span-2"
        />
        <ExecutiveDateInput
          label="Submitted To"
          placeholder="To date"
          value={submittedTo}
          onChange={setSubmittedTo}
          className="lg:col-span-2"
        />
      </ExecutiveFilterBar>

      {/* ─── 3. Applications Table ─────────────────────────────────────────── */}
      <SectionCard
        title={`Driver Applications (${filteredData.length})`}
        subtitle="Click any row to review KYC documents, vehicle compliance, and onboarding decision"
        icon={<ClipboardList className="w-4 h-4" />}
      >
        <DataTable
          data={filteredData}
          columns={columns}
          isLoading={isLoading}
          isError={isError}
          onRetry={handleRefresh}
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          onRowClick={(row) => navigate(`/driver-management/applications/${row.id}`)}
          hideToolbar
          compact
          resultLabel="applications"
          emptyState={{
            title: 'No driver applications found',
            description: hasFilters
              ? 'No applications match the active search or filter criteria.'
              : 'Submitted driver onboarding applications will appear here.',
            actionLabel: !hasFilters ? 'Manual Registration' : undefined,
            onAction: !hasFilters ? openCreateModal : undefined,
          }}
        />
      </SectionCard>

      <ManualRegistrationModal
        isOpen={isRegisterModalOpen}
        onClose={handleCloseRegistrationModal}
        applicationId={editingApplicationId}
        onSuccess={handleRefresh}
      />

      <ConfirmationModal
        isOpen={!!deleteId}
        onCancel={() => setDeleteId(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete Registration Record"
        description="Are you absolutely sure you want to purge this driver registration log? This operation is permanent."
        confirmText="Purge Record"
        variant="danger"
        loading={isDeleting}
      />

      <SuccessModal
        isOpen={deleteSuccessOpen}
        onClose={() => setDeleteSuccessOpen(false)}
        title="Registration Record Deleted"
        message="The selected driver application record has been permanently removed."
        primaryButtonText="Back to Applications"
      />
    </PageWrapper>
  )
}

export default ApplicationsListPage
