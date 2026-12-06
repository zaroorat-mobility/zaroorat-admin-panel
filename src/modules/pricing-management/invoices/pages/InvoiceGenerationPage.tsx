import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { Pagination } from '@/shared/components/Pagination'
import {
  ExecutiveDateInput,
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutivePageHeader,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  formatExecutiveTimestamp,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { ActionDropdown, type DropdownAction } from '@/modules/driver-management/components/ActionDropdown'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import {
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Coins,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Hash,
  MapPin,
  Plus,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react'
import {
  useActivateComplianceTemplate,
  useApproveComplianceTemplatePreview,
  useComplianceTemplates,
  useCreateComplianceTemplate,
  useCreateDocumentSeries,
  useDeactivateComplianceTemplate,
  useDeactivateDocumentSeries,
  useDeleteComplianceTemplate,
  useDeleteDocumentSeries,
  useDocumentSeries,
  useFiscalDocuments,
  useLegalEntities,
  usePricingSummary,
  useVoidFiscalDocument,
} from '../../hooks'
import { PricingManagementService } from '../../services'
import type {
  ComplianceTemplateDto,
  DocumentSeriesDto,
  FiscalDocumentDto,
  FiscalDocumentType,
} from '../../api/fiscal.api'
import { PricingSuccessModal } from '../../components/PricingSuccessModal'
import {
  PricingDetailsModal,
  DetailsKpiCard,
  DetailsSpecList,
  DetailsSpecRow,
} from '../../components/PricingDetailsModal'
import {
  FiscalDocumentDetailsModal,
  DOCUMENT_TYPE_LABELS,
} from '../components/FiscalDocumentDetailsModal'
import { ComplianceTemplateDetailsModal } from '../components/ComplianceTemplateDetailsModal'
import {
  CreateDocumentSeriesModal,
  type GstRegistrationOption,
} from '../components/CreateDocumentSeriesModal'
import { UploadComplianceTemplateModal } from '../components/UploadComplianceTemplateModal'
import { VoidFiscalDocumentModal } from '../components/VoidFiscalDocumentModal'
import { DefaultInvoicePreviewModal } from '../components/DefaultInvoicePreviewModal'

type ActiveTab = 'documents' | 'series' | 'templates'

function currentIndianFinancialYear(now = new Date()): string {
  const year = now.getFullYear()
  const startYear = now.getMonth() >= 3 ? year : year - 1
  const endShort = String((startYear + 1) % 100).padStart(2, '0')
  return `${startYear}-${endShort}`
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  const maybe = err as {
    response?: { data?: { error?: { message?: string }; message?: string } }
    message?: string
  }
  return (
    maybe?.response?.data?.error?.message ||
    maybe?.response?.data?.message ||
    maybe?.message ||
    fallback
  )
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

function formatNextInvoiceNumber(prefix: string, lastSequence: number): string {
  return `${prefix}${String(lastSequence + 1).padStart(6, '0')}`
}

export const InvoiceGenerationPage: React.FC = () => {
  const navigate = useNavigate()
  const { success: showSuccess, error: showError } = useToast()
  const user = useAuthStore((state) => state.user)
  const canWrite = hasPermission(user, 'pricing:write')
  const canFinanceExecute = hasPermission(user, 'finance:execute')

  // Active tab
  const [activeTab, setActiveTab] = useState<ActiveTab>('documents')

  // Tab 1 filters & pagination
  const [docPage, setDocPage] = useState(1)
  const [searchQuery, setSearchQuery] = useState('')
  const [recipientFilter, setRecipientFilter] = useState<'all' | 'RIDER' | 'DRIVER'>('all')
  const [docTypeFilter, setDocTypeFilter] = useState<'' | FiscalDocumentType>('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'ISSUED' | 'VOIDED'>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  // Tab 2 & 3 filters & pagination
  const [seriesSearch, setSeriesSearch] = useState('')
  const [seriesPage, setSeriesPage] = useState(1)
  const [templateSearch, setTemplateSearch] = useState('')
  const [templateTypeFilter, setTemplateTypeFilter] = useState<'' | FiscalDocumentType>('')
  const [templatePage, setTemplatePage] = useState(1)
  const [lastUpdated, setLastUpdated] = useState(() => formatExecutiveTimestamp())

  // Selection sets required by shared DataTable
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(new Set())
  const [selectedSeriesIds, setSelectedSeriesIds] = useState<Set<string>>(new Set())
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<Set<string>>(new Set())

  // Busy states
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [exportingCsv, setExportingCsv] = useState(false)

  // Executive Modals
  const [inspectDoc, setInspectDoc] = useState<FiscalDocumentDto | null>(null)
  const [inspectSeries, setInspectSeries] = useState<DocumentSeriesDto | null>(null)
  const [previewTemplate, setPreviewTemplate] = useState<ComplianceTemplateDto | null>(null)
  const [voidTarget, setVoidTarget] = useState<FiscalDocumentDto | null>(null)
  const [createSeriesOpen, setCreateSeriesOpen] = useState(false)
  const [uploadTemplateOpen, setUploadTemplateOpen] = useState(false)
  const [defaultPreviewOpen, setDefaultPreviewOpen] = useState(false)
  const [pendingTemplateAction, setPendingTemplateAction] = useState<{
    type: 'approve_preview' | 'activate' | 'deactivate' | 'delete'
    template: ComplianceTemplateDto
  } | null>(null)
  const [pendingSeriesAction, setPendingSeriesAction] = useState<{
    type: 'delete' | 'deactivate'
    series: DocumentSeriesDto
  } | null>(null)
  const [successModal, setSuccessModal] = useState<{
    title: string
    message: string
    primaryText: string
  } | null>(null)

  const isoFrom = dateFrom ? `${dateFrom}T00:00:00.000Z` : undefined
  const isoTo = dateTo ? `${dateTo}T23:59:59.999Z` : undefined

  // Queries
  const docsQ = useFiscalDocuments({
    page: docPage,
    limit: 25,
    recipientType: recipientFilter,
    documentType: docTypeFilter || undefined,
    status: statusFilter,
    from: isoFrom,
    to: isoTo,
    search: searchQuery.trim() || undefined,
  })
  const seriesQ = useDocumentSeries()
  const templatesQ = useComplianceTemplates()
  const legalEntitiesQ = useLegalEntities()
  const summaryQ = usePricingSummary()

  // Mutations
  const voidMutation = useVoidFiscalDocument()
  const createSeriesMutation = useCreateDocumentSeries()
  const deactivateSeriesMutation = useDeactivateDocumentSeries()
  const deleteSeriesMutation = useDeleteDocumentSeries()
  const createTemplateMutation = useCreateComplianceTemplate()
  const approvePreviewMutation = useApproveComplianceTemplatePreview()
  const activateTemplateMutation = useActivateComplianceTemplate()
  const deactivateTemplateMutation = useDeactivateComplianceTemplate()
  const deleteTemplateMutation = useDeleteComplianceTemplate()

  const documents = docsQ.data?.data ?? []
  const seriesList = seriesQ.data ?? []
  const templateList = templatesQ.data ?? []
  const issuanceEnabled = summaryQ.data?.flags.fiscalDocumentsIssue ?? false

  const allGstRegistrations = useMemo<GstRegistrationOption[]>(() => {
    const entities = legalEntitiesQ.data ?? []
    return entities.flatMap((le) =>
      le.gstRegistrations
        .filter((reg) => reg.isActive)
        .map((reg) => ({
          id: reg.id,
          gstin: reg.gstin,
          stateCode: reg.stateCode,
          stateName: reg.stateName,
          legalEntityName: le.legalEntityName,
          label: `${reg.gstin} · ${reg.stateName} (${reg.stateCode}) — ${le.legalEntityName}`,
        })),
    )
  }, [legalEntitiesQ.data])

  // KPI Metrics (100% live from PostgreSQL)
  const totalDocsCount = docsQ.data?.meta?.totalCount ?? documents.length
  const issuedDocsCount = useMemo(
    () => documents.filter((d) => d.status === 'ISSUED').length,
    [documents],
  )
  const voidedDocsCount = useMemo(
    () => documents.filter((d) => d.status === 'VOIDED').length,
    [documents],
  )
  const totalInvoicedAmount = useMemo(
    () =>
      documents
        .filter((d) => d.status === 'ISSUED')
        .reduce((sum, d) => sum + d.totalAmount, 0),
    [documents],
  )
  const totalGstCollected = useMemo(
    () =>
      documents
        .filter((d) => d.status === 'ISSUED')
        .reduce((sum, d) => sum + d.totalTaxAmount, 0),
    [documents],
  )
  const activeSeriesCount = useMemo(
    () => seriesList.filter((s) => s.isActive).length,
    [seriesList],
  )
  const activeTemplatesCount = useMemo(
    () => templateList.filter((t) => t.isActive).length,
    [templateList],
  )

  const filteredSeries = useMemo(() => {
    if (!seriesSearch.trim()) return seriesList
    const q = seriesSearch.toLowerCase()
    return seriesList.filter(
      (s) =>
        s.prefix.toLowerCase().includes(q) ||
        s.gstin.toLowerCase().includes(q) ||
        s.stateName.toLowerCase().includes(q) ||
        s.legalEntityName.toLowerCase().includes(q) ||
        DOCUMENT_TYPE_LABELS[s.documentType].toLowerCase().includes(q),
    )
  }, [seriesList, seriesSearch])

  const filteredTemplates = useMemo(() => {
    return templateList.filter((t) => {
      if (templateTypeFilter && t.documentType !== templateTypeFilter) return false
      if (!templateSearch.trim()) return true
      const q = templateSearch.toLowerCase()
      return (
        t.name.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q) ||
        DOCUMENT_TYPE_LABELS[t.documentType].toLowerCase().includes(q)
      )
    })
  }, [templateList, templateSearch, templateTypeFilter])

  const PAGE_SIZE = 25
  const seriesTotalPages = Math.max(1, Math.ceil(filteredSeries.length / PAGE_SIZE))
  const safeSeriesPage = Math.min(seriesPage, seriesTotalPages)
  const paginatedSeries = useMemo(
    () => filteredSeries.slice((safeSeriesPage - 1) * PAGE_SIZE, safeSeriesPage * PAGE_SIZE),
    [filteredSeries, safeSeriesPage],
  )

  const templateTotalPages = Math.max(1, Math.ceil(filteredTemplates.length / PAGE_SIZE))
  const safeTemplatePage = Math.min(templatePage, templateTotalPages)
  const paginatedTemplates = useMemo(
    () =>
      filteredTemplates.slice((safeTemplatePage - 1) * PAGE_SIZE, safeTemplatePage * PAGE_SIZE),
    [filteredTemplates, safeTemplatePage],
  )

  const hasDocFilters = Boolean(
    searchQuery || recipientFilter !== 'all' || docTypeFilter || statusFilter !== 'all' || dateFrom || dateTo,
  )

  const handleResetDocFilters = () => {
    setSearchQuery('')
    setRecipientFilter('all')
    setDocTypeFilter('')
    setStatusFilter('all')
    setDateFrom('')
    setDateTo('')
    setDocPage(1)
  }

  const handleRefreshAll = () => {
    void docsQ.refetch()
    void seriesQ.refetch()
    void templatesQ.refetch()
    void summaryQ.refetch()
    setLastUpdated(formatExecutiveTimestamp())
  }

  const executiveTabs: ExecutiveTabItem[] = [
    {
      id: 'documents',
      label: 'Issued Documents',
      count: totalDocsCount,
      icon: FileText,
    },
    {
      id: 'series',
      label: 'Document Series',
      count: seriesList.length,
      icon: Hash,
    },
    {
      id: 'templates',
      label: 'Compliance Templates',
      count: templateList.length,
      icon: ShieldCheck,
    },
  ]

  const handleDownloadPdf = async (doc: FiscalDocumentDto) => {
    setDownloadingId(doc.id)
    try {
      const blob = await PricingManagementService.downloadFiscalPdfBlob(doc.id)
      triggerBlobDownload(blob, `${doc.documentNumber}.pdf`)
      showSuccess('PDF Ready', `Downloaded official PDF for ${doc.documentNumber}.`)
    } catch (err) {
      showError('PDF Download Failed', getApiErrorMessage(err, 'Failed to download PDF'))
    } finally {
      setDownloadingId(null)
    }
  }

  const handleExportCsv = async () => {
    setExportingCsv(true)
    try {
      const blob = await PricingManagementService.exportFiscalDocumentsCsvBlob({
        recipientType: recipientFilter,
        documentType: docTypeFilter || undefined,
        status: statusFilter,
        from: isoFrom,
        to: isoTo,
        search: searchQuery.trim() || undefined,
      })
      const stamp = new Date().toISOString().slice(0, 10)
      triggerBlobDownload(blob, `zaroorat-fiscal-documents-${stamp}.csv`)
      showSuccess('Audited CSV Exported', 'Export recorded in server admin audit log.')
    } catch (err) {
      showError('CSV Export Failed', getApiErrorMessage(err, 'CSV export failed'))
    } finally {
      setExportingCsv(false)
    }
  }

  const handleConfirmVoid = async (id: string, reason: string) => {
    const docNum = voidTarget?.documentNumber ?? id
    try {
      await voidMutation.mutateAsync({ id, reason })
      setVoidTarget(null)
      setSuccessModal({
        title: 'Fiscal Document Voided',
        message: `${docNum} has been permanently voided. Its original sequence number remains immutable in the fiscal ledger.`,
        primaryText: 'Done',
      })
    } catch (err) {
      showError('Void Failed', getApiErrorMessage(err, 'Failed to void document'))
    }
  }

  const handleCreateSeries = async (payload: {
    gstRegistrationId: string
    documentType: FiscalDocumentType
    financialYear: string
    prefix: string
  }) => {
    try {
      await createSeriesMutation.mutateAsync(payload)
      setCreateSeriesOpen(false)
      setActiveTab('series')
      setSuccessModal({
        title: 'Document Series Created',
        message: `Gapless numbering series "${payload.prefix}" (${payload.financialYear}) has been saved to PostgreSQL.`,
        primaryText: 'View Document Series',
      })
    } catch (err) {
      showError('Could Not Create Series', getApiErrorMessage(err, 'Failed to create document series'))
    }
  }

  const handleCreateTemplate = async (payload: {
    documentType: FiscalDocumentType
    name: string
    fileName: string
    mimeType: 'text/html'
    content: string
    versionNote: string | null
    activateImmediately: boolean
  }) => {
    try {
      const { activateImmediately, ...createPayload } = payload
      const created = await createTemplateMutation.mutateAsync(createPayload)
      if (activateImmediately && created?.id) {
        await approvePreviewMutation.mutateAsync(created.id)
        await activateTemplateMutation.mutateAsync(created.id)
      }
      setUploadTemplateOpen(false)
      setActiveTab('templates')
      setSuccessModal({
        title: activateImmediately ? 'Invoice Template Approved & Activated' : 'Invoice Template Saved as Draft',
        message: activateImmediately
          ? `Template "${payload.name}" passed preview approval and is now live for ${DOCUMENT_TYPE_LABELS[payload.documentType]}.`
          : `Template "${payload.name}" has been saved as a draft. Approve its preview before activating.`,
        primaryText: 'View Compliance Templates',
      })
    } catch (err) {
      showError('Template Validation Failed', getApiErrorMessage(err, 'Failed to save template'))
    }
  }

  const handleConfirmTemplateAction = async () => {
    if (!pendingTemplateAction) return
    const { type, template } = pendingTemplateAction
    try {
      if (type === 'approve_preview') {
        const updated = await approvePreviewMutation.mutateAsync(template.id)
        if (previewTemplate?.id === template.id) setPreviewTemplate(updated)
        setPendingTemplateAction(null)
        setSuccessModal({
          title: 'Template Preview Approved',
          message: `"${template.name}" preview is approved and ready to activate for ${DOCUMENT_TYPE_LABELS[template.documentType]}.`,
          primaryText: 'View Compliance Templates',
        })
        return
      }
      if (type === 'activate') {
        if (!template.previewApproved) {
          setPendingTemplateAction(null)
          showError(
            'Preview Approval Required',
            'Compliance templates cannot be activated before preview approval.',
          )
          return
        }
        const updated = await activateTemplateMutation.mutateAsync(template.id)
        if (previewTemplate?.id === template.id) setPreviewTemplate(updated)
        setPendingTemplateAction(null)
        setSuccessModal({
          title: 'Invoice Template Activated',
          message: `"${template.name}" is now active for ${DOCUMENT_TYPE_LABELS[template.documentType]}.`,
          primaryText: 'View Compliance Templates',
        })
        return
      }
      if (type === 'deactivate') {
        const updated = await deactivateTemplateMutation.mutateAsync(template.id)
        if (previewTemplate?.id === template.id) setPreviewTemplate(updated)
        setPendingTemplateAction(null)
        setSuccessModal({
          title: 'Invoice Template Deactivated',
          message: `"${template.name}" has been deactivated.`,
          primaryText: 'View Compliance Templates',
        })
        return
      }
      await deleteTemplateMutation.mutateAsync(template.id)
      if (previewTemplate?.id === template.id) setPreviewTemplate(null)
      setPendingTemplateAction(null)
      setSuccessModal({
        title: 'Invoice Template Deleted',
        message: `Unused template "${template.name}" was permanently deleted.`,
        primaryText: 'View Compliance Templates',
      })
    } catch (err) {
      setPendingTemplateAction(null)
      const heading =
        type === 'approve_preview'
          ? 'Preview Approval Failed'
          : type === 'activate'
            ? 'Activation Failed'
            : type === 'deactivate'
              ? 'Deactivation Failed'
              : 'Delete Failed'
      showError(heading, getApiErrorMessage(err, `Could not ${type} compliance template`))
    }
  }

  const handleConfirmSeriesAction = async () => {
    if (!pendingSeriesAction) return
    const { type, series } = pendingSeriesAction
    try {
      if (type === 'deactivate' || series.lastSequence > 0) {
        const updated = await deactivateSeriesMutation.mutateAsync(series.id)
        if (inspectSeries?.id === series.id) setInspectSeries(updated)
        setPendingSeriesAction(null)
        setSuccessModal({
          title: 'Document Series Retired',
          message: `Series "${series.prefix}" (FY ${series.financialYear}) has been deactivated while preserving all ${series.lastSequence} issued fiscal document(s).`,
          primaryText: 'View Document Series',
        })
        return
      }
      await deleteSeriesMutation.mutateAsync(series.id)
      if (inspectSeries?.id === series.id) setInspectSeries(null)
      setPendingSeriesAction(null)
      setSuccessModal({
        title: 'Document Series Deleted',
        message: `Unused series "${series.prefix}" (FY ${series.financialYear}) has been deleted.`,
        primaryText: 'View Document Series',
      })
    } catch (err) {
      setPendingSeriesAction(null)
      showError(
        type === 'deactivate' || series.lastSequence > 0 ? 'Retirement Failed' : 'Delete Failed',
        getApiErrorMessage(err, 'Could not complete document series action'),
      )
    }
  }

  // ─── Column Definitions (Shared DataTable) ──────────────────────────────────

  const documentColumns: DataTableColumn<FiscalDocumentDto>[] = useMemo(
    () => [
      {
        key: 'documentNumber',
        label: 'Document #',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: FiscalDocumentDto) => (
          <div>
            <span className="font-mono font-bold text-[#1F2B6D] dark:text-white text-xs whitespace-nowrap">
              {row.documentNumber}
            </span>
            <p className="text-[10.5px] text-slate-400 font-mono">
              {new Date(row.issuedAt).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </div>
        ),
      },
      {
        key: 'documentType',
        label: 'Type / Ride',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: FiscalDocumentDto) => (
          <div>
            <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs whitespace-nowrap">
              {DOCUMENT_TYPE_LABELS[row.documentType]}
            </span>
            <p className="text-[10.5px] font-mono text-slate-400">{row.rideCode ?? '—'}</p>
          </div>
        ),
      },
      {
        key: 'recipientName',
        label: 'Recipient',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: FiscalDocumentDto) => (
          <div>
            <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs">
              {row.recipientName}
            </span>
            <p className="text-[10px] uppercase font-bold text-slate-400">{row.recipientType}</p>
          </div>
        ),
      },
      {
        key: 'supplierGstin',
        label: 'GSTIN / Jurisdiction',
        align: 'left',
        render: (_: unknown, row: FiscalDocumentDto) => (
          <div>
            <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
              {row.supplierGstin}
            </span>
            <p className="text-[10.5px] text-slate-400">
              {row.supplierStateCode} → {row.placeOfSupplyStateCode} (
              {row.isInterState ? 'IGST' : 'CGST+SGST'})
            </p>
          </div>
        ),
      },
      {
        key: 'taxableValue',
        label: 'Taxable',
        sortable: true,
        align: 'right',
        render: (_: unknown, row: FiscalDocumentDto) => (
          <span className="font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
            ₹{row.taxableValue.toFixed(2)}
          </span>
        ),
      },
      {
        key: 'totalTaxAmount',
        label: 'GST',
        sortable: true,
        align: 'right',
        render: (_: unknown, row: FiscalDocumentDto) => (
          <div className="text-right">
            <span className="font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
              ₹{row.totalTaxAmount.toFixed(2)}
            </span>
            <p className="text-[10px] font-mono text-slate-400">
              {row.isInterState
                ? `IGST ${row.igstRatePct}%`
                : `C ${row.cgstRatePct}% + S ${row.sgstRatePct}%`}
            </p>
          </div>
        ),
      },
      {
        key: 'totalAmount',
        label: 'Total',
        sortable: true,
        align: 'right',
        render: (_: unknown, row: FiscalDocumentDto) => (
          <span className="font-mono font-bold text-slate-900 dark:text-white text-xs sm:text-[13px] whitespace-nowrap">
            ₹{row.totalAmount.toFixed(2)}
          </span>
        ),
      },
      {
        key: 'status',
        label: 'Status',
        sortable: true,
        align: 'center',
        render: (_: unknown, row: FiscalDocumentDto) =>
          row.status === 'ISSUED' ? (
            <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-[#E8FAF0] text-[#10B981] dark:bg-emerald-950/20 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-900/50">
              Issued
            </span>
          ) : (
            <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-[#FEE2E2] text-[#EF4444] dark:bg-rose-950/20 dark:text-rose-400 border border-rose-200/60 dark:border-rose-900/50">
              Voided
            </span>
          ),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'center',
        render: (_: unknown, row: FiscalDocumentDto) => {
          const dropActions: DropdownAction[] = [
            {
              label: 'View Details',
              icon: <Eye className="w-4 h-4" />,
              onClick: () => setInspectDoc(row),
            },
            {
              label: 'Download Official PDF',
              icon: <Download className="w-4 h-4" />,
              onClick: () => void handleDownloadPdf(row),
            },
          ]

          if (canFinanceExecute && row.status === 'ISSUED') {
            dropActions.push({
              label: 'Void Document',
              icon: <XCircle className="w-4 h-4 text-rose-500" />,
              onClick: () => setVoidTarget(row),
              variant: 'danger',
            })
          }

          return (
            <div
              className="flex items-center justify-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                disabled={downloadingId === row.id}
                onClick={() => void handleDownloadPdf(row)}
                title="Download Official PDF"
                className="p-1.5 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <ActionDropdown actions={dropActions} />
            </div>
          )
        },
      },
    ],
    [canFinanceExecute, downloadingId],
  )

  const seriesColumns: DataTableColumn<DocumentSeriesDto>[] = useMemo(
    () => [
      {
        key: 'prefix',
        label: 'Series Prefix',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: DocumentSeriesDto) => (
          <div>
            <span className="font-mono font-bold text-[#1F2B6D] dark:text-white text-xs sm:text-[13px]">
              {row.prefix}
            </span>
            <p className="text-[10.5px] text-slate-400 font-mono">
              Next: {formatNextInvoiceNumber(row.prefix, row.lastSequence)}
            </p>
          </div>
        ),
      },
      {
        key: 'documentType',
        label: 'Document Type',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: DocumentSeriesDto) => (
          <span className="font-semibold text-slate-700 dark:text-slate-200 text-xs">
            {DOCUMENT_TYPE_LABELS[row.documentType]}
          </span>
        ),
      },
      {
        key: 'financialYear',
        label: 'Financial Year',
        sortable: true,
        align: 'center',
        render: (_: unknown, row: DocumentSeriesDto) => (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 font-mono text-xs font-bold text-slate-700 dark:text-slate-200">
            FY {row.financialYear}
          </span>
        ),
      },
      {
        key: 'gstin',
        label: 'State GSTIN / Legal Entity',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: DocumentSeriesDto) => (
          <div>
            <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
              {row.gstin}
            </span>
            <p className="text-[10.5px] text-slate-400">
              {row.stateName} ({row.stateCode}) · {row.legalEntityName}
            </p>
          </div>
        ),
      },
      {
        key: 'lastSequence',
        label: 'Issued Count',
        sortable: true,
        align: 'right',
        render: (_: unknown, row: DocumentSeriesDto) => (
          <span className="font-mono font-bold text-slate-900 dark:text-white text-xs sm:text-[13px]">
            {row.lastSequence}
          </span>
        ),
      },
      {
        key: 'isActive',
        label: 'Status',
        sortable: true,
        align: 'center',
        render: (_: unknown, row: DocumentSeriesDto) =>
          row.isActive ? (
            <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-[#E8FAF0] text-[#10B981] border border-emerald-200/60">
              Active
            </span>
          ) : (
            <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-500">
              Inactive
            </span>
          ),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'center',
        render: (_: unknown, row: DocumentSeriesDto) => {
          const dropActions: DropdownAction[] = [
            {
              label: 'View Details',
              icon: <Eye className="w-4 h-4" />,
              onClick: () => setInspectSeries(row),
            },
          ]

          if (canWrite) {
            if (row.isActive && row.lastSequence > 0) {
              dropActions.push({
                label: 'Retire / Deactivate',
                icon: <ToggleLeft className="w-4 h-4 text-amber-600" />,
                onClick: () => setPendingSeriesAction({ type: 'deactivate', series: row }),
              })
            }
            dropActions.push({
              label: 'Delete Series',
              icon: <Trash2 className="w-4 h-4 text-rose-500" />,
              variant: 'danger',
              onClick: () => {
                if (row.lastSequence > 0 && !row.isActive) {
                  showError(
                    'Series Cannot Be Deleted',
                    `Series "${row.prefix}" already issued ${row.lastSequence} fiscal document(s) and is retired for GST audit retention.`,
                  )
                  return
                }
                setPendingSeriesAction({
                  type: row.lastSequence > 0 ? 'deactivate' : 'delete',
                  series: row,
                })
              },
            })
          }

          return (
            <div
              className="flex items-center justify-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setInspectSeries(row)}
                title="View Series Details"
                className="p-1.5 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              <ActionDropdown actions={dropActions} />
            </div>
          )
        },
      },
    ],
    [canWrite],
  )

  const templateColumns: DataTableColumn<ComplianceTemplateDto>[] = useMemo(
    () => [
      {
        key: 'name',
        label: 'Template Name',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: ComplianceTemplateDto) => (
          <div>
            <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-[13px]">
              {row.name}
            </span>
            {row.versionNote && (
              <p className="text-[10.5px] text-slate-400 truncate max-w-[260px]">
                {row.versionNote}
              </p>
            )}
          </div>
        ),
      },
      {
        key: 'version',
        label: 'Version',
        sortable: true,
        align: 'center',
        render: (_: unknown, row: ComplianceTemplateDto) => (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            v{row.version}
          </span>
        ),
      },
      {
        key: 'documentType',
        label: 'Document Type',
        sortable: true,
        align: 'left',
        render: (_: unknown, row: ComplianceTemplateDto) => (
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {DOCUMENT_TYPE_LABELS[row.documentType]}
          </span>
        ),
      },
      {
        key: 'fileName',
        label: 'File Name',
        align: 'left',
        render: (_: unknown, row: ComplianceTemplateDto) => (
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {row.fileName}
          </span>
        ),
      },
      {
        key: 'isActive',
        label: 'Status',
        sortable: true,
        align: 'center',
        render: (_: unknown, row: ComplianceTemplateDto) =>
          row.isActive ? (
            <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-[#E8FAF0] text-[#10B981] border border-emerald-200/60">
              Active
            </span>
          ) : row.previewApproved ? (
            <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-[#1F2B6D] dark:bg-blue-950/30 dark:text-blue-300 border border-blue-200/60">
              Approved
            </span>
          ) : (
            <span className="inline-flex items-center px-3 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300 border border-amber-200/60">
              Pending Preview
            </span>
          ),
      },
      {
        key: 'actions',
        label: 'Actions',
        align: 'center',
        render: (_: unknown, row: ComplianceTemplateDto) => {
          const dropActions: DropdownAction[] = [
            {
              label: 'Preview & Inspect',
              icon: <Eye className="w-4 h-4" />,
              onClick: () => setPreviewTemplate(row),
            },
          ]

          if (canWrite) {
            if (!row.previewApproved) {
              dropActions.push({
                label: 'Approve Preview',
                icon: <CheckCircle2 className="w-4 h-4 text-[#1F2B6D]" />,
                onClick: () => setPendingTemplateAction({ type: 'approve_preview', template: row }),
              })
            } else if (!row.isActive) {
              dropActions.push({
                label: 'Activate Now',
                icon: <ToggleRight className="w-4 h-4 text-emerald-600" />,
                onClick: () => setPendingTemplateAction({ type: 'activate', template: row }),
              })
            } else {
              dropActions.push({
                label: 'Deactivate Template',
                icon: <ToggleLeft className="w-4 h-4 text-amber-600" />,
                onClick: () => setPendingTemplateAction({ type: 'deactivate', template: row }),
              })
            }

            if (!row.isActive) {
              dropActions.push({
                label: 'Delete Template',
                icon: <Trash2 className="w-4 h-4 text-rose-500" />,
                variant: 'danger',
                onClick: () => setPendingTemplateAction({ type: 'delete', template: row }),
              })
            }
          }

          return (
            <div
              className="flex items-center justify-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setPreviewTemplate(row)}
                title="Preview Template"
                className="p-1.5 text-slate-500 hover:text-[#1F2B6D] dark:hover:text-slate-200 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              <ActionDropdown actions={dropActions} />
            </div>
          )
        },
      },
    ],
    [canWrite],
  )

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Invoices & Fiscal Documents"
        description="Immutable server-issued tax invoices, gapless state GSTIN numbering series, and versioned compliance templates."
        backTo="/pricing-management"
        backTitle="Back to Pricing Control Center"
        lastUpdated={lastUpdated}
        onRefresh={handleRefreshAll}
        isRefreshing={docsQ.isFetching || seriesQ.isFetching || templatesQ.isFetching}
        actions={
          <>
            <button
              type="button"
              onClick={() => setDefaultPreviewOpen(true)}
              className="px-3.5 py-2 rounded-[10px] border border-[#1F2B6D]/25 dark:border-blue-500/40 bg-blue-50/70 dark:bg-blue-950/30 shadow-2xs text-xs font-semibold text-[#1F2B6D] dark:text-blue-300 flex items-center gap-1.5 hover:bg-blue-100/70 dark:hover:bg-blue-950/50 transition cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview Default Invoice</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportCsv()}
              disabled={exportingCsv}
              className="px-3.5 py-2 rounded-[10px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-60"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>{exportingCsv ? 'Exporting…' : 'Audited CSV'}</span>
            </button>

            {canWrite && (
              <button
                type="button"
                onClick={() =>
                  activeTab === 'templates'
                    ? setUploadTemplateOpen(true)
                    : setCreateSeriesOpen(true)
                }
                className={EXECUTIVE_PRIMARY_BTN_CLASS}
              >
                {activeTab === 'templates' ? (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>Upload Template</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>Create Series</span>
                  </>
                )}
              </button>
            )}
          </>
        }
      />

      {/* ─── 2. Top 4 Executive KPI Cards (Matching Pricing Control Center) ──── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Issued Fiscal Documents */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-4">
            <div className="w-[42px] h-[42px] rounded-full bg-[#1F2B6D] flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none font-mono">
                {totalDocsCount}
              </p>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                Fiscal Documents
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            {issuedDocsCount} issued · {voidedDocsCount} voided
          </p>
        </div>

        {/* Card 2: Total Invoiced Volume */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-4">
            <div className="w-[42px] h-[42px] rounded-full bg-[#1F2B6D] flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <Coins className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none font-mono truncate">
                ₹{totalInvoicedAmount.toFixed(2)}
              </p>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                Issued Value
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 font-mono">
            Includes ₹{totalGstCollected.toFixed(2)} total GST
          </p>
        </div>

        {/* Card 3: Active Series & Templates */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-4">
            <div className="w-[42px] h-[42px] rounded-full bg-[#1F2B6D] flex items-center justify-center text-white shadow-sm flex-shrink-0">
              <Hash className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-extrabold text-[#1F2B6D] dark:text-white tracking-tight leading-none font-mono">
                {activeSeriesCount}
              </p>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                Active Document Series
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            {activeTemplatesCount} active compliance template{activeTemplatesCount === 1 ? '' : 's'}
          </p>
        </div>

        {/* Card 4: Fiscal Issuance Engine Flag */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div className="flex items-center gap-4">
            <div
              className={`w-[42px] h-[42px] rounded-full flex items-center justify-center text-white shadow-sm flex-shrink-0 ${
                issuanceEnabled ? 'bg-emerald-600' : 'bg-amber-500'
              }`}
            >
              {issuanceEnabled ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <div>
              <p
                className={`text-xl font-extrabold tracking-tight leading-none ${
                  issuanceEnabled
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {issuanceEnabled ? 'Enforced' : 'Flag OFF'}
              </p>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                Fiscal Issuance Flag
              </p>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            {issuanceEnabled
              ? 'Auto-issued on ride completion'
              : 'Default OFF — series & templates ready in DB'}
          </p>
        </div>
      </div>

      {/* Live Governance Notice when fiscalDocumentsIssue is OFF */}
      {!issuanceEnabled && (
        <div className="bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200/90 dark:border-amber-900/50 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Fiscal document issuance is currently OFF by default.</strong> You can
            configure gapless State GSTIN document series, preview the built-in default production
            invoice PDF, and manage templates now — invoices will issue automatically on completed
            rides once <code className="font-mono font-bold">documents.issue</code> is enabled.
          </p>
        </div>
      )}

      {/* ─── 3. Executive PillTabs ─────────────────────────────────────────────── */}
      <PillTabs
        tabs={executiveTabs}
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as ActiveTab)}
      />

      {/* ─── TAB 1: ISSUED FISCAL DOCUMENTS ─────────────────────────────────── */}
      {activeTab === 'documents' && (
        <div className="space-y-4">
          <ExecutiveFilterBar hasActiveFilters={hasDocFilters} onReset={handleResetDocFilters}>
            <ExecutiveSearchInput
              label="Search"
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val)
                setDocPage(1)
              }}
              placeholder="Document #, recipient, GSTIN..."
              className="lg:col-span-3"
            />
            <ExecutiveFilterSelect
              label="Recipient"
              value={recipientFilter}
              onChange={(val) => {
                setRecipientFilter(val as 'all' | 'RIDER' | 'DRIVER')
                setDocPage(1)
              }}
              options={[
                { value: 'all', label: 'All Recipients' },
                { value: 'RIDER', label: 'Riders' },
                { value: 'DRIVER', label: 'Drivers' },
              ]}
              className="lg:col-span-2"
            />
            <ExecutiveFilterSelect
              label="Document Type"
              value={docTypeFilter}
              onChange={(val) => {
                setDocTypeFilter(val as '' | FiscalDocumentType)
                setDocPage(1)
              }}
              options={[
                { value: '', label: 'All Types' },
                ...(Object.keys(DOCUMENT_TYPE_LABELS) as FiscalDocumentType[]).map((k) => ({
                  value: k,
                  label: DOCUMENT_TYPE_LABELS[k],
                })),
              ]}
              className="lg:col-span-2"
            />
            <ExecutiveFilterSelect
              label="Status"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val as 'all' | 'ISSUED' | 'VOIDED')
                setDocPage(1)
              }}
              options={[
                { value: 'all', label: 'All' },
                { value: 'ISSUED', label: 'Issued' },
                { value: 'VOIDED', label: 'Voided' },
              ]}
              className="lg:col-span-1"
            />
            <ExecutiveDateInput
              label="From Date"
              placeholder="Start date"
              value={dateFrom}
              onChange={(val) => {
                setDateFrom(val)
                setDocPage(1)
              }}
              className="lg:col-span-2"
            />
            <ExecutiveDateInput
              label="To Date"
              placeholder="End date"
              value={dateTo}
              onChange={(val) => {
                setDateTo(val)
                setDocPage(1)
              }}
              className="lg:col-span-2"
            />
          </ExecutiveFilterBar>

          <SectionCard
            title={`Issued Fiscal Documents (${totalDocsCount})`}
            subtitle="Click any row to inspect immutable line items, GST breakdown, and SHA-256 audit hash"
            icon={<FileText className="w-4 h-4" />}
          >
            <DataTable
              data={documents}
              columns={documentColumns}
              hideToolbar
              hidePagination
              compact
              isLoading={docsQ.isLoading}
              isError={docsQ.isError}
              onRetry={() => void docsQ.refetch()}
              selectable={false}
              selectedIds={selectedDocIds}
              onSelectionChange={setSelectedDocIds}
              onRowClick={(row) => setInspectDoc(row)}
              resultLabel="fiscal documents"
              emptyState={{
                title: 'No fiscal documents found',
                description: hasDocFilters
                  ? 'No issued or voided fiscal documents match the active filter criteria.'
                  : 'Generated passenger and driver tax invoices will appear here.',
              }}
            />
            <Pagination
              currentPage={docsQ.data?.meta?.currentPage ?? docPage}
              totalPages={docsQ.data?.meta?.totalPages ?? 1}
              pageSize={docsQ.data?.meta?.pageSize ?? 25}
              totalCount={totalDocsCount}
              onPageChange={setDocPage}
            />
          </SectionCard>
        </div>
      )}

      {/* ─── TAB 2: GAPLESS DOCUMENT SERIES ─────────────────────────────────── */}
      {activeTab === 'series' && (
        <div className="space-y-4">
          <ExecutiveFilterBar
            hasActiveFilters={Boolean(seriesSearch.trim())}
            onReset={() => {
              setSeriesSearch('')
              setSeriesPage(1)
            }}
          >
            <ExecutiveSearchInput
              label="Search Series"
              value={seriesSearch}
              onChange={(val) => {
                setSeriesSearch(val)
                setSeriesPage(1)
              }}
              placeholder="Search prefix, GSTIN, state, or legal entity..."
              className="lg:col-span-6"
            />
          </ExecutiveFilterBar>

          <SectionCard
            title={`Gapless Document Series (${filteredSeries.length})`}
            subtitle="Row-locked sequential numbering per State GSTIN, Document Type, and Financial Year"
            icon={<Hash className="w-4 h-4" />}
          >
            <DataTable
              data={paginatedSeries}
              columns={seriesColumns}
              hideToolbar
              hidePagination
              compact
              isLoading={seriesQ.isLoading}
              isError={seriesQ.isError}
              onRetry={() => void seriesQ.refetch()}
              selectable={false}
              selectedIds={selectedSeriesIds}
              onSelectionChange={setSelectedSeriesIds}
              onRowClick={(row) => setInspectSeries(row)}
              resultLabel="document series"
              emptyState={{
                title: 'No document series found',
                description: seriesSearch.trim()
                  ? 'No gapless numbering series match your search query.'
                  : 'Create a State GSTIN document series to start sequential numbering.',
              }}
            />
            <Pagination
              currentPage={safeSeriesPage}
              totalPages={seriesTotalPages}
              pageSize={PAGE_SIZE}
              totalCount={filteredSeries.length}
              onPageChange={setSeriesPage}
            />
          </SectionCard>
        </div>
      )}

      {/* ─── TAB 3: COMPLIANCE TEMPLATES ────────────────────────────────────── */}
      {activeTab === 'templates' && (
        <div className="space-y-4">
          <ExecutiveFilterBar
            hasActiveFilters={Boolean(templateSearch.trim() || templateTypeFilter)}
            onReset={() => {
              setTemplateSearch('')
              setTemplateTypeFilter('')
              setTemplatePage(1)
            }}
          >
            <ExecutiveSearchInput
              label="Search Templates"
              value={templateSearch}
              onChange={(val) => {
                setTemplateSearch(val)
                setTemplatePage(1)
              }}
              placeholder="Search template name or HTML filename..."
              className="lg:col-span-6"
            />
            <ExecutiveFilterSelect
              label="Document Type"
              value={templateTypeFilter}
              onChange={(val) => {
                setTemplateTypeFilter(val as '' | FiscalDocumentType)
                setTemplatePage(1)
              }}
              options={[
                { value: '', label: 'All Document Types' },
                ...(Object.keys(DOCUMENT_TYPE_LABELS) as FiscalDocumentType[]).map((k) => ({
                  value: k,
                  label: DOCUMENT_TYPE_LABELS[k],
                })),
              ]}
              className="lg:col-span-4"
            />
          </ExecutiveFilterBar>

          <SectionCard
            title={`Compliance Templates (${filteredTemplates.length})`}
            subtitle="Versioned HTML invoice layouts validated against supported server placeholders"
            icon={<ShieldCheck className="w-4 h-4" />}
          >
            <DataTable
              data={paginatedTemplates}
              columns={templateColumns}
              hideToolbar
              hidePagination
              compact
              isLoading={templatesQ.isLoading}
              isError={templatesQ.isError}
              onRetry={() => void templatesQ.refetch()}
              selectable={false}
              selectedIds={selectedTemplateIds}
              onSelectionChange={setSelectedTemplateIds}
              onRowClick={(row) => setPreviewTemplate(row)}
              resultLabel="compliance templates"
              emptyState={{
                title: 'No compliance templates found',
                description:
                  templateSearch.trim() || templateTypeFilter
                    ? 'No invoice templates match your active search or document type filter.'
                    : 'Upload an HTML compliance template or use the built-in default template.',
              }}
            />
            <Pagination
              currentPage={safeTemplatePage}
              totalPages={templateTotalPages}
              pageSize={PAGE_SIZE}
              totalCount={filteredTemplates.length}
              onPageChange={setTemplatePage}
            />
          </SectionCard>
        </div>
      )}

      {/* ─── Executive Modals ────────────────────────────────────────────────── */}
      <FiscalDocumentDetailsModal
        doc={inspectDoc}
        canWrite={canFinanceExecute}
        downloading={Boolean(inspectDoc && downloadingId === inspectDoc.id)}
        onClose={() => setInspectDoc(null)}
        onDownloadPdf={(doc) => void handleDownloadPdf(doc)}
        onVoid={(doc) => setVoidTarget(doc)}
      />

      {/* Document Series Details Popup (Shared PricingDetailsModal) */}
      <PricingDetailsModal
        isOpen={Boolean(inspectSeries)}
        onClose={() => setInspectSeries(null)}
        badge={<Hash className="w-4 h-4" />}
        title={inspectSeries?.prefix ?? 'Document Series'}
        subtitle={
          inspectSeries
            ? `${DOCUMENT_TYPE_LABELS[inspectSeries.documentType]} · Row-locked gapless sequence in PostgreSQL.`
            : undefined
        }
        statusBadges={
          inspectSeries
            ? [
                {
                  label: inspectSeries.isActive ? 'Active' : 'Inactive',
                  tone: inspectSeries.isActive ? 'emerald' : 'slate',
                },
                { label: `FY ${inspectSeries.financialYear}`, tone: 'blue' },
              ]
            : []
        }
      >
        {inspectSeries && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <DetailsKpiCard
                icon={<Hash className="w-3.5 h-3.5" />}
                label="Last Sequence"
                value={inspectSeries.lastSequence}
                sublabel="Documents issued so far"
              />
              <DetailsKpiCard
                icon={<Calendar className="w-3.5 h-3.5" />}
                label="Financial Year"
                value={inspectSeries.financialYear}
                sublabel="Indian FY (Apr–Mar)"
              />
              <DetailsKpiCard
                highlighted
                icon={<FileText className="w-3.5 h-3.5" />}
                label="Next Document #"
                value={formatNextInvoiceNumber(inspectSeries.prefix, inspectSeries.lastSequence)}
                sublabel="Assigned atomically"
              />
            </div>

            <DetailsSpecList>
              <DetailsSpecRow
                icon={<FileText className="w-4 h-4" />}
                label="Document Type"
                value={DOCUMENT_TYPE_LABELS[inspectSeries.documentType]}
              />
              <DetailsSpecRow
                icon={<Building2 className="w-4 h-4" />}
                label="Legal Entity"
                value={inspectSeries.legalEntityName}
              />
              <DetailsSpecRow
                icon={<ShieldCheck className="w-4 h-4" />}
                label="State GSTIN"
                value={<span className="font-mono">{inspectSeries.gstin}</span>}
              />
              <DetailsSpecRow
                icon={<MapPin className="w-4 h-4" />}
                label="State Jurisdiction"
                value={`${inspectSeries.stateName} (${inspectSeries.stateCode})`}
              />
              <DetailsSpecRow
                icon={<Calendar className="w-4 h-4" />}
                label="Created At"
                value={
                  <span className="font-mono">
                    {new Date(inspectSeries.createdAt).toLocaleString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                }
              />
            </DetailsSpecList>
          </>
        )}
      </PricingDetailsModal>

      <ComplianceTemplateDetailsModal
        template={previewTemplate}
        canWrite={canWrite}
        approvingPreview={approvePreviewMutation.isPending}
        activating={activateTemplateMutation.isPending}
        deactivating={deactivateTemplateMutation.isPending}
        deleting={deleteTemplateMutation.isPending}
        onClose={() => setPreviewTemplate(null)}
        onApprovePreview={(tpl) =>
          setPendingTemplateAction({ type: 'approve_preview', template: tpl })
        }
        onActivate={(tpl) => setPendingTemplateAction({ type: 'activate', template: tpl })}
        onDeactivate={(tpl) => setPendingTemplateAction({ type: 'deactivate', template: tpl })}
        onDelete={(tpl) => setPendingTemplateAction({ type: 'delete', template: tpl })}
      />

      <CreateDocumentSeriesModal
        isOpen={createSeriesOpen}
        gstRegistrations={allGstRegistrations}
        defaultFinancialYear={currentIndianFinancialYear()}
        isPending={createSeriesMutation.isPending}
        onClose={() => setCreateSeriesOpen(false)}
        onNavigateToGst={() => navigate('/pricing-management/gst')}
        onSubmit={handleCreateSeries}
      />

      <UploadComplianceTemplateModal
        isOpen={uploadTemplateOpen}
        isPending={
          createTemplateMutation.isPending ||
          approvePreviewMutation.isPending ||
          activateTemplateMutation.isPending
        }
        onClose={() => setUploadTemplateOpen(false)}
        onSubmit={handleCreateTemplate}
      />

      <DefaultInvoicePreviewModal
        isOpen={defaultPreviewOpen}
        gstRegistrations={allGstRegistrations}
        onClose={() => setDefaultPreviewOpen(false)}
      />

      <VoidFiscalDocumentModal
        target={voidTarget}
        isPending={voidMutation.isPending}
        onClose={() => setVoidTarget(null)}
        onConfirm={handleConfirmVoid}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingSeriesAction)}
        title={
          pendingSeriesAction?.series.lastSequence
            ? 'Retire Document Series Instead?'
            : 'Delete Document Series?'
        }
        description={
          pendingSeriesAction ? (
            pendingSeriesAction.series.lastSequence > 0 ? (
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 text-left">
                <p>
                  Series <strong className="font-mono">{pendingSeriesAction.series.prefix}</strong> has
                  already issued <strong>{pendingSeriesAction.series.lastSequence}</strong> fiscal
                  document(s). Permanent deletion is blocked to preserve historical GST records.
                </p>
                <p>
                  Deactivating / retiring the series will prevent new numbering from this series
                  while retaining all issued documents.
                </p>
              </div>
            ) : (
              `Permanently delete unused document series "${pendingSeriesAction.series.prefix}" (FY ${pendingSeriesAction.series.financialYear})?`
            )
          ) : (
            ''
          )
        }
        itemName={pendingSeriesAction?.series.prefix}
        confirmText={
          pendingSeriesAction?.series.lastSequence ? 'Retire / Deactivate Series' : 'Delete Series'
        }
        variant={pendingSeriesAction?.series.lastSequence ? 'warning' : 'danger'}
        loading={deleteSeriesMutation.isPending || deactivateSeriesMutation.isPending}
        onConfirm={() => void handleConfirmSeriesAction()}
        onCancel={() => setPendingSeriesAction(null)}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingTemplateAction)}
        title={
          pendingTemplateAction?.type === 'approve_preview'
            ? 'Approve Template Preview?'
            : pendingTemplateAction?.type === 'activate'
              ? 'Activate Invoice Template?'
              : pendingTemplateAction?.type === 'deactivate'
                ? 'Deactivate Invoice Template?'
                : 'Delete Invoice Template?'
        }
        description={
          pendingTemplateAction
            ? pendingTemplateAction.type === 'approve_preview'
              ? `Confirm preview approval for "${pendingTemplateAction.template.name}". Once approved, it can be activated for ${DOCUMENT_TYPE_LABELS[pendingTemplateAction.template.documentType]}.`
              : pendingTemplateAction.type === 'activate'
                ? `Activating "${pendingTemplateAction.template.name}" sets it as the live layout for newly issued ${DOCUMENT_TYPE_LABELS[pendingTemplateAction.template.documentType]} documents.`
                : pendingTemplateAction.type === 'deactivate'
                  ? `Deactivating "${pendingTemplateAction.template.name}" stops it from being used on new documents while preserving historical audit references.`
                  : `Permanently delete "${pendingTemplateAction.template.name}" (v${pendingTemplateAction.template.version})? Templates linked to issued fiscal documents cannot be deleted.`
            : ''
        }
        itemName={pendingTemplateAction?.template.name}
        confirmText={
          pendingTemplateAction?.type === 'approve_preview'
            ? 'Approve Preview'
            : pendingTemplateAction?.type === 'activate'
              ? 'Activate Template'
              : pendingTemplateAction?.type === 'deactivate'
                ? 'Deactivate Template'
                : 'Delete Template'
        }
        variant={
          pendingTemplateAction?.type === 'delete'
            ? 'danger'
            : pendingTemplateAction?.type === 'deactivate'
              ? 'warning'
              : 'info'
        }
        loading={
          approvePreviewMutation.isPending ||
          activateTemplateMutation.isPending ||
          deactivateTemplateMutation.isPending ||
          deleteTemplateMutation.isPending
        }
        onConfirm={() => void handleConfirmTemplateAction()}
        onCancel={() => setPendingTemplateAction(null)}
      />

      <PricingSuccessModal
        isOpen={Boolean(successModal)}
        onClose={() => setSuccessModal(null)}
        onPrimaryAction={() => setSuccessModal(null)}
        title={successModal?.title ?? 'Saved'}
        message={successModal?.message ?? ''}
        primaryButtonText={successModal?.primaryText ?? 'Done'}
      />
    </PageWrapper>
  )
}

export default InvoiceGenerationPage
