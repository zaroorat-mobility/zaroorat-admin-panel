import React, { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { InfoCard, InfoCardGrid } from '@/shared/components/InfoCard'
import { Button } from '@/shared/components/ui/Button'
import {
  ExecutiveDateInput,
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutiveSearchInput,
  PillTabs,
  SectionCard,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { ActionDropdown } from '@/modules/driver-management/components/ActionDropdown'
import { Modal } from '@/shared/components/ui/Modal'
import { ImagePreviewModal } from '@/modules/driver-management/components'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import { hasPermission } from '@/infrastructure/permissions'
import { useCities } from '@/modules/geographic-management/hooks'
import { buildServedLocationOptions } from '../utils/locationOptions'
import { useDocumentCompliance, useDocumentSettings, useUpdateDocumentSettings, useReviewDocument } from '../hooks'
import {
  FileText, Eye, Calendar, Settings,
  CheckCircle2, Phone, Download, Bell,
  RotateCcw, ArrowLeft, Filter,
  Car, CreditCard, Award,
  MessageSquare, Clock, MapPin,
  FileCheck, Shield, Send, ExternalLink, RefreshCw,
  FileWarning, ChevronLeft, ChevronRight,
  SlidersHorizontal, Check, AlertCircle
} from 'lucide-react'

// Vehicle thumbnails & document preview assets
import docInsuranceImg from '@/assets/images/vehicle-showcase/doc-insurance.png'

// ─── Types ────────────────────────────────────────────────────────────────────

export type DocExpiryTab = 'all' | 'expired' | 'expiring_7d' | 'expiring_30d'
export type ExpiryStatusType = 'expired' | 'expiring_7d' | 'expiring_30d' | 'valid'
export type VehicleType = 'bike' | 'auto' | 'cab_economy' | 'cab_premium'
export type DocCategory = 'insurance' | 'puc' | 'rc' | 'licence' | 'permit' | 'kyc' | 'id_proof' | 'police'

export interface DocumentExpiryRecord {
  id: string
  driverId: string
  driverName: string
  driverCode: string
  mobile: string
  email?: string
  avatarBg: string
  city: string
  documentCategory: DocCategory
  documentType: string
  documentNumber: string
  vehicleType: VehicleType
  vehiclePlate: string
  vehicleMakeModel: string
  vehicleCategoryLabel: string
  vehicleImg: string
  expiryDate: string
  expiryIso: string
  issueDate: string
  uploadedOn: string
  verifiedOn: string
  verifiedBy: string
  issuedBy: string
  status: ExpiryStatusType
  daysLeft: number | null
  verificationStatus: 'verified' | 'pending' | 'rejected'
  notes: string
  previewImg: string
  totalTrips?: number
  ratingAvg?: number
  joinedDate?: string
  drivingExpYears?: number
  walletBalance?: number
  engineNumber?: string
  chassisNumber?: string
  fuelType?: string
  seatsCapacity?: number
}

// ─── Date Formatter Helper ────────────────────────────────────────────────────

const formatDisplayDate = (dStr?: string | null): string => {
  if (!dStr || dStr === '—') return '—'
  if (/^\d{1,2}\s+[A-Za-z]{3}\s+\d{4}$/.test(dStr)) return dStr
  const d = new Date(dStr)
  if (isNaN(d.getTime())) return dStr
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

// ─── Document Types & Issuing Authority Mapping ───────────────────────────────

const DOC_TYPE_LABELS: Record<string, string> = {
  licence: 'Driving Licence',
  driving_licence: 'Driving Licence',
  id_proof: 'Aadhaar / ID Proof',
  aadhaar: 'Aadhaar / ID Proof',
  kyc: 'KYC Verification',
  police_verification: 'Police Verification',
  rc: 'Vehicle Registration (RC)',
  insurance: 'Insurance Certificate',
  permit: 'Commercial Permit',
  fitness: 'Fitness Certificate',
  puc: 'PUC Certificate',
}

const getIssuingAuthority = (docType: string): string => {
  const t = (docType || '').toUpperCase()
  if (t.includes('INSURANCE')) return 'Insurance Provider'
  if (t.includes('PUC')) return 'Authorized Emission Testing Center'
  if (t.includes('RC') || t.includes('REGISTRATION')) return 'Regional Transport Office (RTO)'
  if (t.includes('LICENSE') || t.includes('LICENCE')) return 'Licensing Authority (RTO)'
  if (t.includes('FITNESS') || t.includes('PERMIT')) return 'State Transport Authority (STA)'
  if (t.includes('AADHAAR')) return 'UIDAI'
  if (t.includes('PAN')) return 'Income Tax Department'
  if (t.includes('POLICE')) return 'J&K Police Department'
  return 'Transport Department'
}

// ─── Main Component ───────────────────────────────────────────────────────────

export const DocumentControllerPage: React.FC = () => {
  const navigate = useNavigate()
  const toast = useToast()

  // Tab & Filter States
  const [activeTab, setActiveTab] = useState<DocExpiryTab>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedDocType, setSelectedDocType] = useState('all')
  const [selectedExpiryStatus, setSelectedExpiryStatus] = useState('all')
  const [selectedVehicleType, setSelectedVehicleType] = useState('all')
  const [selectedCity, setSelectedCity] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  // Sorting & Pagination
  const [sortBy] = useState<'nearest' | 'furthest' | 'driver' | 'days_left'>('nearest')
  const [pageSize, setPageSize] = useState<number>(5)
  const [currentPage, setCurrentPage] = useState<number>(1)
  const [showColumnMenu, setShowColumnMenu] = useState(false)
  const [showStatusMenu, setShowStatusMenu] = useState(false)
  const [visibleColumns, setVisibleColumns] = useState({
    driver: true,
    docType: true,
    vehicle: true,
    expiryDate: true,
    status: true,
    daysLeft: true,
    actions: true,
  })

  // Selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // Drawer & Inspection
  const [drawerDoc, setDrawerDoc] = useState<DocumentExpiryRecord | null>(null)
  const [drawerTab, setDrawerTab] = useState<'info' | 'vehicle'>('info')

  // Modals
  const [reminderModalDoc, setReminderModalDoc] = useState<DocumentExpiryRecord | null>(null)
  const [isBulkReminder, setIsBulkReminder] = useState(false)
  const [reminderChannels, setReminderChannels] = useState({
    whatsapp: true,
    sms: true,
    push: true,
  })
  const [reminderUrgency, setReminderUrgency] = useState<'normal' | 'high' | 'urgent'>('high')
  const [customReminderMsg, setCustomReminderMsg] = useState('')

  const [reuploadModalDoc, setReuploadModalDoc] = useState<DocumentExpiryRecord | null>(null)
  const [reuploadReason, setReuploadReason] = useState('Document expired')
  const [reuploadNotes, setReuploadNotes] = useState('')

  const [previewModalImg, setPreviewModalImg] = useState<string | null>(null)
  const [previewModalTitle, setPreviewModalTitle] = useState('')

  // Expiry Settings Modal
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [alertThreshold, setAlertThreshold] = useState<number>(30)
  const [notifyByEmail, setNotifyByEmail] = useState(true)
  const [notifyByPush, setNotifyByPush] = useState(true)

  // Confirmation states before mutations/dispatches
  const [confirmAction, setConfirmAction] = useState<
    'reminder' | 'reupload' | 'settings' | null
  >(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  // Header state
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(() => new Date().toLocaleTimeString())

  const user = useAuthStore((state) => state.user)
  const canReadGeography = hasPermission(user, 'geography:read')

  // Live Backend Data Integration
  const { data: compliancePage, refetch: refetchCompliance } = useDocumentCompliance({ limit: 100 })
  const { data: servedCities } = useCities(true, { enabled: canReadGeography })
  const { data: settingsData } = useDocumentSettings()
  const { mutate: saveSettings, isPending: isSavingSettings } = useUpdateDocumentSettings()
  const { mutate: reviewDoc, isPending: isReviewing } = useReviewDocument()

  React.useEffect(() => {
    if (settingsData) {
      setAlertThreshold(settingsData.alertThresholdDays)
      setNotifyByEmail(settingsData.notifyEmail)
      setNotifyByPush(settingsData.notifyPush)
    }
  }, [settingsData])

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await refetchCompliance()
    setLastUpdated(new Date().toLocaleTimeString())
    setTimeout(() => setIsRefreshing(false), 500)
    toast.info('Refreshed', 'Document records updated.')
  }

  // Transform live backend compliance records into expiry records
  const allRecords = useMemo(() => {
    const liveSummaries = compliancePage?.data ?? []
    if (!liveSummaries.length) return []

    const liveItems: DocumentExpiryRecord[] = []
    liveSummaries.forEach((d) => {
      d.documents.forEach((doc) => {
        const formattedExp = formatDisplayDate(doc.expiryDate)
        const normType = (doc.docType || 'id_proof').toLowerCase()
        const docLabel = doc.documentType || DOC_TYPE_LABELS[normType] || normType.replace(/_/g, ' ').toUpperCase()

        // Calculate accurate days left and expiry status
        const hasExpiry = Boolean(doc.expiryDate && doc.expiryDate !== '—')
        let daysLeft: number | null = null
        let status: ExpiryStatusType = 'valid'

        if (hasExpiry) {
          if (doc.daysUntilExpiry !== undefined && doc.daysUntilExpiry !== null) {
            daysLeft = doc.daysUntilExpiry
          } else if (doc.expiryDate) {
            const expMs = new Date(doc.expiryDate).getTime()
            if (!isNaN(expMs)) {
              daysLeft = Math.ceil((expMs - Date.now()) / 86400000)
            }
          }

          if (daysLeft !== null) {
            if (daysLeft < 0) {
              status = 'expired'
            } else if (daysLeft <= 7) {
              status = 'expiring_7d'
            } else if (daysLeft <= 30) {
              status = 'expiring_30d'
            } else {
              status = 'valid'
            }
          }
        } else {
          // Documents without expiry date (e.g., Aadhaar, PAN card, photo, lifetime valid)
          daysLeft = null
          status = 'valid'
        }

        const vehicleTypeCode = (doc.vehicleType || d.vehicleType || 'cab_economy').toLowerCase() as VehicleType
        const vehiclePlate = doc.vehiclePlate || d.vehiclePlate || '—'
        const vehicleMakeModel = doc.vehicleMakeModel || d.vehicleMakeModel || 'Commercial Vehicle'
        const vehicleCategoryLabel = doc.vehicleCategoryLabel || d.vehicleCategoryLabel || 'Cab Economy'

        const dynamicNotes = doc.rejectionReason
          ? doc.rejectionReason
          : status === 'expired'
          ? 'Document expired'
          : daysLeft !== null
          ? `Document expiring in ${daysLeft} days.`
          : 'Document verified / active.'

        liveItems.push({
          id: doc.id,
          driverId: d.driverId,
          driverName: d.driverName,
          driverCode: d.driverCode ?? d.driverId.slice(0, 8),
          mobile: d.mobile,
          email: d.email || undefined,
          avatarBg: 'bg-[#1F2B6D]',
          city: d.city?.trim() || '—',
          documentCategory: (normType as DocCategory) || 'insurance',
          documentType: docLabel,
          documentNumber: doc.documentNumber || doc.id.slice(0, 10).toUpperCase(),
          vehicleType: vehicleTypeCode,
          vehiclePlate,
          vehicleMakeModel,
          vehicleCategoryLabel,
          vehicleImg: '',
          expiryDate: formattedExp,
          expiryIso: doc.expiryDate || '',
          issueDate: formatDisplayDate(doc.issueDate),
          uploadedOn: doc.uploadDate ? formatDisplayDate(doc.uploadDate) : '—',
          verifiedOn: doc.verifiedAt ? formatDisplayDate(doc.verifiedAt) : '—',
          verifiedBy: doc.verifiedBy || (doc.verificationStatus === 'verified' ? 'Admin Compliance' : '—'),
          issuedBy: getIssuingAuthority(docLabel),
          status,
          daysLeft,
          verificationStatus: doc.verificationStatus,
          notes: dynamicNotes,
          previewImg: doc.fileUrl || docInsuranceImg,
          totalTrips: d.totalTrips ?? 0,
          ratingAvg: d.ratingAvg ?? 5.0,
          joinedDate: d.onboardedOn,
          drivingExpYears: d.drivingExpYears ?? 0,
          walletBalance: d.walletBalance ?? 0,
          fuelType: d.fuelType || '—',
          seatsCapacity: d.seatsCapacity || undefined,
        })
      })
    })

    return liveItems
  }, [compliancePage])

  const locationOptions = useMemo(
    () =>
      buildServedLocationOptions(
        servedCities,
        allRecords.map((r) => r.city),
      ),
    [servedCities, allRecords],
  )

  // Stat Card Metrics - dynamically computed from compliancePage meta or live records
  const statCounts = useMemo(() => {
    if (compliancePage?.meta?.counts) {
      return compliancePage.meta.counts
    }
    const expired = allRecords.filter((r) => r.status === 'expired').length
    const expiring7d = allRecords.filter((r) => r.status === 'expiring_7d').length
    const expiring30d = allRecords.filter((r) => r.status === 'expiring_30d').length
    const valid = allRecords.filter((r) => r.status === 'valid').length
    return {
      expired,
      expiring7d,
      expiring30d,
      valid,
      total: allRecords.length,
    }
  }, [compliancePage, allRecords])

  const statExpiredCount = statCounts.expired
  const statExpiring7dCount = statCounts.expiring7d
  const statExpiring30dCount = statCounts.expiring30d
  const statValidCount = statCounts.valid

  // Tab count indicators
  const tabCounts = useMemo(() => {
    const expired = allRecords.filter((r) => r.status === 'expired').length
    const exp7d = allRecords.filter((r) => r.status === 'expiring_7d').length
    const exp30d = allRecords.filter((r) => r.status === 'expiring_30d').length
    return {
      all: allRecords.length,
      expired,
      exp7d,
      exp30d,
    }
  }, [allRecords])

  // Filtering Logic
  const filteredRecords = useMemo(() => {
    return allRecords.filter((r) => {
      // 1. Tab filter
      if (activeTab === 'expired' && r.status !== 'expired') return false
      if (activeTab === 'expiring_7d' && r.status !== 'expiring_7d') return false
      if (activeTab === 'expiring_30d' && r.status !== 'expiring_30d') return false

      // 2. Search query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        const matchName = r.driverName.toLowerCase().includes(q)
        const matchCode = r.driverCode.toLowerCase().includes(q)
        const matchPhone = r.mobile.replace(/\D/g, '').includes(q.replace(/\D/g, ''))
        const matchPlate = r.vehiclePlate.toLowerCase().includes(q)
        const matchModel = r.vehicleMakeModel.toLowerCase().includes(q)
        const matchDocNo = r.documentNumber.toLowerCase().includes(q)
        if (!matchName && !matchCode && !matchPhone && !matchPlate && !matchModel && !matchDocNo) {
          return false
        }
      }

      // 3. Document Type filter
      if (selectedDocType !== 'all') {
        if (r.documentCategory !== selectedDocType) return false
      }

      // 4. Expiry Status filter
      if (selectedExpiryStatus !== 'all') {
        if (r.status !== selectedExpiryStatus) return false
      }

      // 5. Vehicle Type filter
      if (selectedVehicleType !== 'all') {
        if (r.vehicleType !== selectedVehicleType) return false
      }

      // 6. City filter
      if (selectedCity !== 'all') {
        if (r.city.toLowerCase() !== selectedCity.toLowerCase()) return false
      }

      // 7. Date range filter (inclusive local date bounds)
      if (dateFrom || dateTo) {
        if (!r.expiryIso) return false
        const expDate = new Date(r.expiryIso)
        if (Number.isNaN(expDate.getTime())) return false
        if (dateFrom && expDate < new Date(`${dateFrom}T00:00:00`)) return false
        if (dateTo && expDate > new Date(`${dateTo}T23:59:59.999`)) return false
      }

      return true
    })
  }, [
    allRecords,
    activeTab,
    searchQuery,
    selectedDocType,
    selectedExpiryStatus,
    selectedVehicleType,
    selectedCity,
    dateFrom,
    dateTo,
  ])

  // Sorting Logic
  const sortedRecords = useMemo(() => {
    const list = [...filteredRecords]
    list.sort((a, b) => {
      if (sortBy === 'nearest') {
        const aVal = a.daysLeft ?? Infinity
        const bVal = b.daysLeft ?? Infinity
        return aVal - bVal
      }
      if (sortBy === 'furthest') {
        const aVal = a.daysLeft ?? -Infinity
        const bVal = b.daysLeft ?? -Infinity
        return bVal - aVal
      }
      if (sortBy === 'driver') return a.driverName.localeCompare(b.driverName)
      if (sortBy === 'days_left') {
        const aVal = a.daysLeft ?? Infinity
        const bVal = b.daysLeft ?? Infinity
        return aVal - bVal
      }
      return 0
    })
    return list
  }, [filteredRecords, sortBy])

  // Pagination Logic
  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / pageSize))
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return sortedRecords.slice(start, start + pageSize)
  }, [sortedRecords, currentPage, pageSize])

  // Handlers
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const ids = new Set(paginatedRecords.map((r) => r.id))
      setSelectedIds(ids)
    } else {
      setSelectedIds(new Set())
    }
  }

  const handleToggleSelect = (id: string) => {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedIds(next)
  }

  const handleResetFilters = () => {
    setSearchQuery('')
    setSelectedDocType('all')
    setSelectedExpiryStatus('all')
    setSelectedVehicleType('all')
    setSelectedCity('all')
    setDateFrom('')
    setDateTo('')
    setActiveTab('all')
    setCurrentPage(1)
    toast.info('Filters Reset', 'All search and filter parameters have been cleared.')
  }

  const handleOpenReminderModal = (doc: DocumentExpiryRecord) => {
    setReminderModalDoc(doc)
    setIsBulkReminder(false)
    setCustomReminderMsg(
      `Dear ${doc.driverName}, your ${doc.documentType} (No: ${doc.documentNumber}) for vehicle ${doc.vehiclePlate} expired on ${doc.expiryDate} / is expiring soon. Please upload your renewed document in the Zaroorat Driver App immediately to maintain active status.`
    )
  }

  const handleOpenBulkReminderModal = () => {
    if (selectedIds.size === 0) {
      toast.warning('No Documents Selected', 'Please check one or more documents from the table to send reminders.')
      return
    }
    setIsBulkReminder(true)
    setReminderModalDoc(null)
    setCustomReminderMsg(
      `Dear Driver Partner, one or more of your compliance documents have expired or are expiring soon. Please open the Zaroorat Driver App to renew and re-upload your documents to avoid account suspension.`
    )
  }

  const requestSendReminder = () => {
    const channels = []
    if (reminderChannels.whatsapp) channels.push('WhatsApp')
    if (reminderChannels.sms) channels.push('SMS')
    if (reminderChannels.push) channels.push('In-App Notification')

    if (channels.length === 0) {
      toast.error('Select Channel', 'Please select at least one notification channel.')
      return
    }
    setConfirmAction('reminder')
  }

  const handleSendReminder = () => {
    setConfirmAction(null)
    const channels = []
    if (reminderChannels.whatsapp) channels.push('WhatsApp')
    if (reminderChannels.sms) channels.push('SMS')
    if (reminderChannels.push) channels.push('In-App Notification')

    if (isBulkReminder) {
      const count = selectedIds.size
      setSelectedIds(new Set())
      setIsBulkReminder(false)
      setSuccessNotice({
        title: 'Bulk Reminders Sent',
        message: `Expiry renewal reminders dispatched to ${count} driver partners via ${channels.join(' & ')}.`,
      })
    } else if (reminderModalDoc) {
      const driverName = reminderModalDoc.driverName
      setReminderModalDoc(null)
      setSuccessNotice({
        title: 'Reminder Sent',
        message: `Expiry reminder sent to ${driverName} via ${channels.join(', ')}.`,
      })
    }
  }

  const handleOpenReuploadModal = (doc: DocumentExpiryRecord) => {
    setReuploadModalDoc(doc)
    setReuploadReason('Document expired')
    setReuploadNotes(`Your ${doc.documentType} has expired on ${doc.expiryDate}. Please upload a clear photo of the renewed original certificate.`)
  }

  const handleConfirmReupload = () => {
    setConfirmAction(null)
    if (!reuploadModalDoc) return
    const combinedReason = reuploadNotes?.trim()
      ? `${reuploadReason}: ${reuploadNotes.trim()}`
      : reuploadReason

    reviewDoc(
      {
        documentId: reuploadModalDoc.id,
        status: 'REJECTED',
        rejectionReason: combinedReason,
      },
      {
        onSuccess: () => {
          const driverName = reuploadModalDoc.driverName
          setReuploadModalDoc(null)
          refetchCompliance()
          setSuccessNotice({
            title: 'Re-upload Requested',
            message: `Re-upload request sent to ${driverName}. Document status is now marked for correction.`,
          })
        },
        onError: (err: any) => {
          toast.error(
            'Failed to Request Re-upload',
            err?.message || 'Could not update document status on server.'
          )
        },
      }
    )
  }

  const handleVerifyDirectly = (doc: DocumentExpiryRecord) => {
    reviewDoc(
      {
        documentId: doc.id,
        status: 'VERIFIED',
      },
      {
        onSuccess: () => {
          if (drawerDoc?.id === doc.id) {
            setDrawerDoc((prev) => (prev ? { ...prev, verificationStatus: 'verified' } : null))
          }
          refetchCompliance()
          setSuccessNotice({
            title: 'Document Verified',
            message: `${doc.documentType} for ${doc.driverName} has been verified successfully.`,
          })
        },
        onError: (err: any) => {
          toast.error('Verification Failed', err?.message || 'Could not verify document.')
        },
      }
    )
  }

  const handleExportCSV = () => {
    const listToExport = selectedIds.size > 0
      ? allRecords.filter((r) => selectedIds.has(r.id))
      : sortedRecords

    const headers = [
      'Driver ID',
      'Driver Name',
      'Mobile',
      'City',
      'Document Type',
      'Document Number',
      'Vehicle Plate',
      'Vehicle Make & Model',
      'Vehicle Category',
      'Expiry Date',
      'Days Left',
      'Status',
      'Issued By',
      'Uploaded On',
    ]

    const rows = listToExport.map((r) => [
      r.driverCode,
      r.driverName,
      r.mobile,
      r.city,
      r.documentType,
      r.documentNumber,
      r.vehiclePlate,
      r.vehicleMakeModel,
      r.vehicleCategoryLabel,
      r.expiryDate,
      r.daysLeft !== null ? r.daysLeft : 'No expiry',
      r.status,
      r.issuedBy,
      r.uploadedOn,
    ])

    const csvContent = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `document_expiry_report_${new Date().toISOString().split('T')[0]}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    toast.success('Export Complete', `Exported ${listToExport.length} documents to CSV.`)
  }

  const handleSaveSettings = () => {
    setConfirmAction(null)
    saveSettings(
      {
        alertThresholdDays: alertThreshold,
        notifyEmail: notifyByEmail,
        notifyPush: notifyByPush,
      },
      {
        onSuccess: () => {
          setIsSettingsOpen(false)
          setSuccessNotice({
            title: 'Expiry Settings Saved',
            message: `Alert threshold (${alertThreshold} days) and notification channels updated successfully.`,
          })
        },
        onError: (err: unknown) => {
          toast.error(
            'Failed to Save Settings',
            err instanceof Error ? err.message : 'Could not update expiry settings.',
          )
        },
      },
    )
  }

  // ─── Document Meta Helper (Single-Color Brand Navy) ─────────────────────────

  const getDocIcon = (category: DocCategory) => {
    const cls = 'w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400'
    switch (category) {
      case 'insurance':
        return <Shield className={cls} />
      case 'puc':
        return <FileCheck className={cls} />
      case 'rc':
        return <Car className={cls} />
      case 'licence':
        return <CreditCard className={cls} />
      case 'permit':
        return <Award className={cls} />
      default:
        return <FileText className={cls} />
    }
  }

  return (
    <PageWrapper className="space-y-4 pt-1 pb-6 px-3 sm:px-5">
      {/* ═════════════════════════════════════════════════════════════════════════
          1. HEADER WITH GEOGRAPHIC DASHBOARD & OVERVIEW STYLING
      ═════════════════════════════════════════════════════════════════════════ */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <button
            onClick={() => navigate('/driver-management/drivers')}
            className="mt-1 h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition shadow-2xs cursor-pointer"
            title="Back to Driver Management"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1F2B6D] dark:text-white">
                Document Expiry
              </h1>
              <button
                onClick={() => setIsSettingsOpen(true)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition cursor-pointer"
                title="Configure Expiry Alert Window"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Monitor driver and vehicle documents, track upcoming expiries, and take action.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 shadow-2xs">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
            Last updated {lastUpdated}
          </span>
          <button
            type="button"
            onClick={handleRefresh}
            title="Refresh data"
            className="p-2 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition shadow-2xs cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#1F2B6D]' : ''}`} />
          </button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            icon={<Download className="w-3.5 h-3.5" />}
          >
            Export
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleOpenBulkReminderModal}
            icon={<Bell className="w-3.5 h-3.5" />}
          >
            Send Reminder
          </Button>
        </div>
      </div>

      {/* ═════════════════════════════════════════════════════════════════════════
          2. TOP 4 METRIC KPI CARDS (Single-Color Brand Navy)
      ═════════════════════════════════════════════════════════════════════════ */}
      <InfoCardGrid cols={4} className="gap-3.5">
        <InfoCard
          label="Expired Documents"
          value={statExpiredCount}
          icon={FileWarning}
          variant="blue"
          subtitle={statExpiredCount > 0 ? `${statExpiredCount} non-compliant` : 'All clear'}
        />
        <InfoCard
          label="Expiring in 7 Days"
          value={statExpiring7dCount}
          icon={Clock}
          variant="blue"
          subtitle={statExpiring7dCount > 0 ? `${statExpiring7dCount} within 7 days` : 'None in 7 days'}
        />
        <InfoCard
          label="Expiring in 30 Days"
          value={statExpiring30dCount}
          icon={Calendar}
          variant="blue"
          subtitle={statExpiring30dCount > 0 ? `${statExpiring30dCount} within 30 days` : 'None in 30 days'}
        />
        <InfoCard
          label="Valid Documents"
          value={statValidCount}
          icon={CheckCircle2}
          variant="blue"
          subtitle={
            allRecords.length > 0
              ? `${Math.round((statValidCount / allRecords.length) * 100)}% compliance`
              : '100% compliant'
          }
        />
      </InfoCardGrid>

      <PillTabs
        tabs={
          [
            { id: 'all', label: 'All Documents', count: tabCounts.all, icon: FileText },
            { id: 'expired', label: 'Expired', count: tabCounts.expired, icon: FileWarning },
            { id: 'expiring_7d', label: 'Expiring in 7 Days', count: tabCounts.exp7d, icon: Clock },
            { id: 'expiring_30d', label: 'Expiring in 30 Days', count: tabCounts.exp30d, icon: Calendar },
          ] as ExecutiveTabItem[]
        }
        activeTab={activeTab}
        onChange={(id) => {
          setActiveTab(id as DocExpiryTab)
          setCurrentPage(1)
        }}
      />

      {/* ═════════════════════════════════════════════════════════════════════════
          3. EXECUTIVE FILTER BAR WITH SEARCH & SHARED DATE PICKERS
      ═════════════════════════════════════════════════════════════════════════ */}
      <ExecutiveFilterBar
        hasActiveFilters={Boolean(
          searchQuery.trim() ||
            selectedDocType !== 'all' ||
            selectedExpiryStatus !== 'all' ||
            selectedVehicleType !== 'all' ||
            selectedCity !== 'all' ||
            dateFrom ||
            dateTo,
        )}
        onReset={handleResetFilters}
      >
        <ExecutiveSearchInput
          label="Search"
          value={searchQuery}
          onChange={(val) => {
            setSearchQuery(val)
            setCurrentPage(1)
          }}
          placeholder="Search driver name, ID, phone, plate, or doc no..."
          className="lg:col-span-4"
        />
        <ExecutiveFilterSelect
          label="Document Type"
          value={selectedDocType}
          onChange={(val) => {
            setSelectedDocType(val)
            setCurrentPage(1)
          }}
          options={[
            { value: 'all', label: 'All Document Types' },
            { value: 'insurance', label: 'Insurance Certificate' },
            { value: 'puc', label: 'PUC Certificate' },
            { value: 'rc', label: 'Vehicle Registration (RC)' },
            { value: 'licence', label: 'Driving Licence' },
            { value: 'permit', label: 'Commercial Permit' },
          ]}
          className="lg:col-span-2"
        />
        <ExecutiveFilterSelect
          label="Expiry Status"
          value={selectedExpiryStatus}
          onChange={(val) => {
            setSelectedExpiryStatus(val)
            setCurrentPage(1)
          }}
          options={[
            { value: 'all', label: 'All Expiry Statuses' },
            { value: 'expired', label: 'Expired' },
            { value: 'expiring_7d', label: 'Expiring in 7 Days' },
            { value: 'expiring_30d', label: 'Expiring in 30 Days' },
            { value: 'valid', label: 'Valid Documents' },
          ]}
          className="lg:col-span-2"
        />
        <ExecutiveFilterSelect
          label="Vehicle Type"
          value={selectedVehicleType}
          onChange={(val) => {
            setSelectedVehicleType(val)
            setCurrentPage(1)
          }}
          options={[
            { value: 'all', label: 'All Vehicle Types' },
            { value: 'bike', label: 'Bike' },
            { value: 'auto', label: 'Auto Rickshaw' },
            { value: 'cab_economy', label: 'Cab Economy' },
            { value: 'cab_premium', label: 'Cab Premium' },
          ]}
          className="lg:col-span-2"
        />
        <ExecutiveFilterSelect
          label="Location"
          value={selectedCity}
          onChange={(val) => {
            setSelectedCity(val)
            setCurrentPage(1)
          }}
          options={locationOptions}
          className="lg:col-span-2"
        />
        <ExecutiveDateInput
          label="Expiry From"
          placeholder="From date"
          value={dateFrom}
          onChange={(val) => {
            setDateFrom(val)
            setCurrentPage(1)
          }}
          className="lg:col-span-3"
        />
        <ExecutiveDateInput
          label="Expiry To"
          placeholder="To date"
          value={dateTo}
          onChange={(val) => {
            setDateTo(val)
            setCurrentPage(1)
          }}
          className="lg:col-span-3"
        />
      </ExecutiveFilterBar>

      {/* ═════════════════════════════════════════════════════════════════════════
          4. MAIN TABLE CARD
      ═════════════════════════════════════════════════════════════════════════ */}
      <SectionCard
        title={`Document Compliance (${sortedRecords.length})`}
        subtitle="Inspect document validity windows, send renewal reminders, or request re-uploads"
        icon={<FileText className="w-4 h-4" />}
        headerRight={
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleOpenBulkReminderModal}
              disabled={selectedIds.size === 0}
              icon={<Bell className="w-3.5 h-3.5" />}
            >
              Send Reminder{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
            </Button>

            {/* Status Filter Dropdown Button */}
            <div className="relative">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowStatusMenu(!showStatusMenu)}
                icon={<Filter className="w-3.5 h-3.5" />}
              >
                Status
              </Button>
              {showStatusMenu && (
                <div className="absolute right-0 mt-1 w-44 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xl z-30 py-1 text-xs">
                  {[
                    { key: 'all', label: 'All Statuses' },
                    { key: 'valid', label: 'Valid Documents' },
                    { key: 'expired', label: 'Expired' },
                    { key: 'expiring_7d', label: 'Expiring in 7 Days' },
                    { key: 'expiring_30d', label: 'Expiring in 30 Days' },
                  ].map((item) => (
                    <button
                      key={item.key}
                      onClick={() => {
                        setSelectedExpiryStatus(item.key)
                        setShowStatusMenu(false)
                        setCurrentPage(1)
                      }}
                      className="w-full px-3 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                    >
                      <span>{item.label}</span>
                      {selectedExpiryStatus === item.key && <Check className="w-3.5 h-3.5 text-[#1F2B6D]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Columns Toggle Button */}
            <div className="relative">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowColumnMenu(!showColumnMenu)}
                icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
              >
                Columns
              </Button>
              {showColumnMenu && (
                <div className="absolute right-0 mt-1 w-48 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xl z-30 py-1.5 text-xs">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800">
                    Visible Columns
                  </div>
                  {Object.entries({
                    driver: 'Driver',
                    docType: 'Document Type',
                    vehicle: 'Vehicle Details',
                    expiryDate: 'Expiry Date',
                    status: 'Status',
                    daysLeft: 'Days Left',
                    actions: 'Actions',
                  }).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between px-3 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <span className="text-slate-700 dark:text-slate-300">{label}</span>
                      <input
                        type="checkbox"
                        checked={visibleColumns[key as keyof typeof visibleColumns] !== false}
                        onChange={() =>
                          setVisibleColumns((prev) => ({
                            ...prev,
                            [key]: !prev[key as keyof typeof visibleColumns],
                          }))
                        }
                        className="rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D]"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        }
      >

        {/* Bulk Selection Notification Bar */}
        {selectedIds.size > 0 && (
          <div className="bg-indigo-50/90 dark:bg-indigo-950/40 border-b border-indigo-100 dark:border-indigo-900/50 px-5 py-2.5 flex items-center justify-between text-xs animate-fadeIn">
            <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-200 font-semibold">
              <span className="w-2 h-2 rounded-full bg-indigo-600 animate-pulse" />
              <span>{selectedIds.size} documents selected</span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleOpenBulkReminderModal}
                icon={<Send className="w-3 h-3" />}
              >
                Send Reminder to Selected
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportCSV}
              >
                Export Selected
              </Button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="text-indigo-600 dark:text-indigo-400 hover:underline text-xs font-semibold px-2 cursor-pointer"
              >
                Clear Selection
              </button>
            </div>
          </div>
        )}

        {/* Table Section with Dark Navy Header & Crisp Vertical Dividers */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs align-middle border-collapse">
            <thead className="bg-[#1F2B6D] text-white">
              <tr>
                <th className="w-12 text-center py-3.5 px-3 border-r border-white/20">
                  <input
                    type="checkbox"
                    checked={
                      paginatedRecords.length > 0 &&
                      paginatedRecords.every((r) => selectedIds.has(r.id))
                    }
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="rounded border-white/40 accent-[#1F2B6D] cursor-pointer"
                  />
                </th>
                {visibleColumns.driver && (
                  <th className="py-3.5 px-4 font-bold text-xs uppercase tracking-wider text-left border-r border-white/20 whitespace-nowrap">
                    DRIVER
                  </th>
                )}
                {visibleColumns.docType && (
                  <th className="py-3.5 px-4 font-bold text-xs uppercase tracking-wider text-left border-r border-white/20 whitespace-nowrap">
                    DOCUMENT TYPE
                  </th>
                )}
                {visibleColumns.vehicle && (
                  <th className="py-3.5 px-4 font-bold text-xs uppercase tracking-wider text-left border-r border-white/20 whitespace-nowrap">
                    VEHICLE DETAILS
                  </th>
                )}
                {visibleColumns.expiryDate && (
                  <th className="py-3.5 px-4 font-bold text-xs uppercase tracking-wider text-left border-r border-white/20 whitespace-nowrap">
                    EXPIRY DATE
                  </th>
                )}
                {visibleColumns.status && (
                  <th className="py-3.5 px-4 font-bold text-xs uppercase tracking-wider text-center border-r border-white/20 whitespace-nowrap">
                    STATUS
                  </th>
                )}
                {visibleColumns.daysLeft && (
                  <th className="py-3.5 px-4 font-bold text-xs uppercase tracking-wider text-center border-r border-white/20 whitespace-nowrap">
                    DAYS LEFT
                  </th>
                )}
                {visibleColumns.actions && (
                  <th className="py-3.5 px-4 font-bold text-xs uppercase tracking-wider text-center whitespace-nowrap">
                    ACTIONS
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
              {paginatedRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <FileText className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                      <p className="font-semibold text-xs text-slate-600 dark:text-slate-300">
                        No matching documents found
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Try adjusting your search criteria or reset filters.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((item) => {
                  const isSelected = selectedIds.has(item.id)
                  const isExpired = item.status === 'expired'
                  const isExp7d = item.status === 'expiring_7d'
                  const isExp30d = item.status === 'expiring_30d'

                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors ${
                        isSelected ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="w-12 text-center py-3.5 px-3 border-r border-slate-200 dark:border-slate-800">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleToggleSelect(item.id)}
                          className="rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D] cursor-pointer"
                        />
                      </td>

                      {/* Driver */}
                      {visibleColumns.driver && (
                        <td className="py-3.5 px-4 border-r border-slate-200 dark:border-slate-800">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center font-bold text-xs shrink-0 text-[#1F2B6D] dark:text-blue-300 shadow-2xs">
                              {item.driverName.charAt(0).toUpperCase()}
                            </div>
                            <div className="flex flex-col text-left min-w-0 leading-tight">
                              <p
                                onClick={() => {
                                  setDrawerDoc(item)
                                  setDrawerTab('info')
                                }}
                                className="font-bold text-xs text-slate-900 dark:text-white hover:text-[#1F2B6D] transition-colors truncate cursor-pointer"
                              >
                                {item.driverName}
                              </p>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono tracking-tight uppercase truncate mt-0.5">
                                {item.driverCode}
                              </p>
                              <p className="text-[10.5px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                                {item.mobile}
                              </p>
                            </div>
                          </div>
                        </td>
                      )}

                      {/* Document Type */}
                      {visibleColumns.docType && (
                        <td className="py-3.5 px-4 border-r border-slate-200 dark:border-slate-800">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 flex items-center justify-center shrink-0">
                              {getDocIcon(item.documentCategory)}
                            </div>
                            <div className="flex flex-col text-left min-w-0 leading-tight">
                              <span className="font-bold text-xs text-slate-800 dark:text-slate-200 uppercase truncate">
                                {item.documentType}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono tracking-tight truncate mt-0.5">
                                {item.documentNumber}
                              </span>
                            </div>
                          </div>
                        </td>
                      )}

                      {/* Vehicle Details */}
                      {visibleColumns.vehicle && (
                        <td className="py-3.5 px-4 border-r border-slate-200 dark:border-slate-800">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-7 rounded bg-slate-50 dark:bg-slate-800 p-0.5 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-700">
                              {item.vehicleImg ? (
                                <img
                                  src={item.vehicleImg}
                                  alt=""
                                  className="max-w-full max-h-full object-contain"
                                />
                              ) : (
                                <Car className="w-4 h-4 text-slate-500" />
                              )}
                            </div>
                            <div className="flex flex-col text-left min-w-0 leading-tight">
                              <span className="font-bold text-xs text-slate-900 dark:text-white uppercase tracking-wide truncate">
                                {item.vehiclePlate}
                              </span>
                              <span className="text-[10.5px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                                {item.vehicleMakeModel}
                              </span>
                              <span className="text-[9.5px] text-slate-400 capitalize">
                                {item.vehicleCategoryLabel}
                              </span>
                            </div>
                          </div>
                        </td>
                      )}

                      {/* Expiry Date */}
                      {visibleColumns.expiryDate && (
                        <td className="py-3.5 px-4 border-r border-slate-200 dark:border-slate-800 font-mono font-semibold text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.expiryDate}
                        </td>
                      )}

                      {/* Status */}
                      {visibleColumns.status && (
                        <td className="py-3.5 px-4 border-r border-slate-200 dark:border-slate-800 text-center">
                          {isExpired ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse shrink-0" />
                              Expired
                            </span>
                          ) : isExp7d || isExp30d ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
                              Expiring Soon
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                              Valid
                            </span>
                          )}
                        </td>
                      )}

                      {/* Days Left */}
                      {visibleColumns.daysLeft && (
                        <td className="py-3.5 px-4 border-r border-slate-200 dark:border-slate-800 text-center">
                          {item.daysLeft === null ? (
                            <span className="inline-block px-2.5 py-1 rounded-full text-[11px] font-medium text-slate-500 bg-slate-100 dark:bg-slate-800 dark:text-slate-400">
                              No expiry
                            </span>
                          ) : isExpired ? (
                            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold font-mono bg-rose-50 text-rose-700 border border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
                              {item.daysLeft} days
                            </span>
                          ) : item.daysLeft <= 7 ? (
                            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold font-mono bg-amber-50 text-amber-700 border border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                              {item.daysLeft} days
                            </span>
                          ) : item.daysLeft <= 30 ? (
                            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold font-mono bg-yellow-50 text-yellow-800 border border-yellow-300 dark:bg-yellow-950/40 dark:text-yellow-300 dark:border-yellow-800">
                              {item.daysLeft} days
                            </span>
                          ) : (
                            <span className="inline-block px-3 py-1 rounded-full text-xs font-bold font-mono bg-emerald-50 text-emerald-700 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                              {item.daysLeft} days
                            </span>
                          )}
                        </td>
                      )}

                      {/* Actions */}
                      {visibleColumns.actions && (
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              icon={<Eye className="w-3.5 h-3.5" />}
                              onClick={() => {
                                setDrawerDoc(item)
                                setDrawerTab('info')
                              }}
                            >
                              View
                            </Button>
                            <ActionDropdown
                              actions={[
                                {
                                  label: 'View Document Info',
                                  icon: <Eye className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                                  onClick: () => {
                                    setDrawerDoc(item)
                                    setDrawerTab('info')
                                  },
                                },
                                ...(item.verificationStatus !== 'verified'
                                  ? [
                                      {
                                        label: 'Approve / Verify',
                                        icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                                        onClick: () => handleVerifyDirectly(item),
                                      },
                                    ]
                                  : []),
                                {
                                  label: 'Send Reminder',
                                  icon: <Bell className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                                  onClick: () => handleOpenReminderModal(item),
                                },
                                {
                                  label: 'Request Re-upload',
                                  icon: <RotateCcw className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                                  onClick: () => handleOpenReuploadModal(item),
                                },
                                {
                                  label: 'View Driver Profile',
                                  icon: <ExternalLink className="w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400" />,
                                  onClick: () => navigate(`/driver-management/drivers/${item.driverId}`),
                                },
                              ]}
                            />
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between text-xs text-slate-600 dark:text-slate-400 gap-3 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span>Rows per page</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value))
                  setCurrentPage(1)
                }}
                className="h-7 px-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
              >
                <option value="5">5</option>
                <option value="10">10</option>
                <option value="25">25</option>
                <option value="50">50</option>
              </select>
            </div>
            <span>
              Showing {sortedRecords.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} -{' '}
              {Math.min(currentPage * pageSize, sortedRecords.length)} of {sortedRecords.length} documents
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="h-7 w-7 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 2)
              .map((p, idx, arr) => {
                const prev = arr[idx - 1]
                const showEllipsis = prev && p - prev > 1
                return (
                  <React.Fragment key={p}>
                    {showEllipsis && <span className="px-1 text-slate-400">…</span>}
                    <button
                      onClick={() => setCurrentPage(p)}
                      className={`h-7 w-7 rounded-md text-xs font-bold transition cursor-pointer flex items-center justify-center ${
                        currentPage === p
                          ? 'bg-[#1F2B6D] text-white shadow-2xs'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {p}
                    </button>
                  </React.Fragment>
                )
              })}
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="h-7 w-7 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </SectionCard>

      {/* ═════════════════════════════════════════════════════════════════════════
          5. CUSTOM POPUP (CENTERED MODAL): DOCUMENT DETAILS
      ═════════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={!!drawerDoc}
        onClose={() => setDrawerDoc(null)}
        title="Document Details"
        size="xl"
        footer={
          drawerDoc ? (
            <div className="flex items-center justify-between w-full">
              <button
                type="button"
                onClick={() => handleOpenReuploadModal(drawerDoc)}
                className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                <span>Request Re-upload</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerDoc(null)}
                  className="h-9 px-4 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                >
                  Close
                </button>
                {drawerDoc.verificationStatus !== 'verified' && (
                  <button
                    type="button"
                    disabled={isReviewing}
                    onClick={() => handleVerifyDirectly(drawerDoc)}
                    className="h-9 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Verify Document</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenReminderModal(drawerDoc)}
                  className="h-9 px-4 rounded-lg bg-[#1F2B6D] hover:bg-[#18225e] text-white text-xs font-semibold flex items-center gap-1.5 transition shadow-sm cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Send Reminder to Driver</span>
                </button>
              </div>
            </div>
          ) : undefined
        }
      >
        {drawerDoc && (
          <div className="space-y-4 text-left text-xs py-1">
            {/* Driver Profile Header Card */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#1F2B6D] text-white flex items-center justify-center font-bold text-base shrink-0 shadow-xs">
                  {drawerDoc.driverName.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-slate-900 dark:text-slate-100 text-sm">
                      {drawerDoc.driverName}
                    </h4>
                    <span className="text-[10px] font-mono text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full font-bold">
                      {drawerDoc.driverCode}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-500 dark:text-slate-400 text-[11px] font-mono mt-0.5">
                    <a
                      href={`tel:${drawerDoc.mobile}`}
                      className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300 hover:text-[#1F2B6D]"
                    >
                      <Phone className="w-3 h-3 text-slate-400" /> {drawerDoc.mobile}
                    </a>
                    <span>·</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400" /> {drawerDoc.city}, J&K
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => navigate(`/driver-management/drivers/${drawerDoc.driverId}`)}
                  className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 transition cursor-pointer"
                  title="View full profile"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Profile</span>
                </button>
              </div>
            </div>

            {/* Sub-tabs: Document Info vs Driver & Vehicle */}
            <div className="flex border-b border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDrawerTab('info')}
                className={`pb-2 px-4 text-xs font-bold transition flex items-center gap-1.5 border-b-2 cursor-pointer ${
                  drawerTab === 'info'
                    ? 'border-[#1F2B6D] text-[#1F2B6D] dark:border-blue-400 dark:text-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Document Info</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab('vehicle')}
                className={`pb-2 px-4 text-xs font-bold transition flex items-center gap-1.5 border-b-2 cursor-pointer ${
                  drawerTab === 'vehicle'
                    ? 'border-[#1F2B6D] text-[#1F2B6D] dark:border-blue-400 dark:text-blue-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Car className="w-3.5 h-3.5" />
                <span>Driver &amp; Vehicle</span>
              </button>
            </div>

            {/* Sub-tab 1: Document Info */}
            {drawerTab === 'info' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left Column: Details Grid */}
                <div className="space-y-3">
                  {/* Summary Pill Banner */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#1F2B6D]/[0.07] dark:bg-slate-800 flex items-center justify-center">
                        {getDocIcon(drawerDoc.documentCategory)}
                      </div>
                      <div>
                        <h5 className="font-bold text-slate-900 dark:text-white text-xs">
                          {drawerDoc.documentType}
                        </h5>
                        <p className="text-[10px] text-slate-500 font-mono">
                          No: {drawerDoc.documentNumber}
                        </p>
                      </div>
                    </div>

                    <div>
                      {drawerDoc.status === 'expired' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                          Expired
                        </span>
                      ) : drawerDoc.daysLeft !== null && drawerDoc.daysLeft <= 30 ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                          Expiring Soon
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          Valid
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 2-Column Info Grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                        Expiry Date
                      </span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100 mt-0.5 block">
                        {drawerDoc.expiryDate}
                      </span>
                    </div>

                    <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                        Days Left
                      </span>
                      <span className={`font-mono font-bold mt-0.5 block ${
                        drawerDoc.daysLeft === null
                          ? 'text-slate-500'
                          : drawerDoc.daysLeft < 0
                          ? 'text-rose-600'
                          : drawerDoc.daysLeft <= 30
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                      }`}>
                        {drawerDoc.daysLeft === null
                          ? 'No expiry'
                          : drawerDoc.daysLeft < 0
                          ? `${drawerDoc.daysLeft} days (Overdue)`
                          : `${drawerDoc.daysLeft} days remaining`}
                      </span>
                    </div>

                    <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                        Verification Status
                      </span>
                      {drawerDoc.verificationStatus === 'verified' ? (
                        <span className="font-bold text-emerald-600 flex items-center gap-1 mt-0.5">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                        </span>
                      ) : drawerDoc.verificationStatus === 'rejected' ? (
                        <span className="font-bold text-rose-600 flex items-center gap-1 mt-0.5">
                          <AlertCircle className="w-3.5 h-3.5" /> Rejected
                        </span>
                      ) : (
                        <span className="font-bold text-amber-600 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3.5 h-3.5" /> Pending Review
                        </span>
                      )}
                    </div>

                    <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                        Issued By
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5 block truncate">
                        {drawerDoc.issuedBy}
                      </span>
                    </div>

                    <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                        Uploaded On
                      </span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 mt-0.5 block text-[11px]">
                        {drawerDoc.uploadedOn}
                      </span>
                    </div>

                    <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                      <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                        Verified On
                      </span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 mt-0.5 block text-[11px]">
                        {drawerDoc.verifiedOn}
                      </span>
                    </div>
                  </div>

                  {/* Review Notes */}
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-850 space-y-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                      Compliance Officer Notes
                    </span>
                    <p className="text-slate-700 dark:text-slate-300 text-xs">
                      {drawerDoc.notes}
                    </p>
                    <p className="text-[10px] text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800">
                      Verified By: {drawerDoc.verifiedBy}
                    </p>
                  </div>
                </div>

                {/* Right Column: Document Certificate Preview Card with Watermark */}
                <div className="space-y-2 flex flex-col">
                  <div className="flex items-center justify-between">
                    <h6 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider">
                      Certificate Preview
                    </h6>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewModalImg(drawerDoc.previewImg)
                        setPreviewModalTitle(`${drawerDoc.documentType} — ${drawerDoc.driverName}`)
                      }}
                      className="text-[#1F2B6D] dark:text-blue-400 hover:underline text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" /> Full Zoom Preview
                    </button>
                  </div>

                  <div
                    onClick={() => {
                      setPreviewModalImg(drawerDoc.previewImg)
                      setPreviewModalTitle(`${drawerDoc.documentType} — ${drawerDoc.driverName}`)
                    }}
                    className="relative flex-1 min-h-[220px] w-full rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer group shadow-2xs"
                  >
                    <img
                      src={drawerDoc.previewImg}
                      alt={drawerDoc.documentType}
                      className="w-full h-full object-contain p-2 group-hover:scale-102 transition-transform duration-300"
                    />

                    {/* Expired Watermark Stamp */}
                    {drawerDoc.status === 'expired' && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        <div className="transform -rotate-12 border-4 border-rose-600/80 bg-rose-600/10 px-8 py-2 rounded-xl text-rose-600 font-black text-2xl tracking-widest uppercase shadow-lg backdrop-blur-[1px]">
                          EXPIRED
                        </div>
                      </div>
                    )}

                    <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <span className="px-3 py-1.5 rounded-lg bg-white/95 text-slate-900 font-bold text-xs flex items-center gap-1.5 shadow-md">
                        <Eye className="w-3.5 h-3.5 text-[#1F2B6D]" /> Inspect Certificate
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Sub-tab 2: Driver & Vehicle Details */
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Vehicle Details Card */}
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
                  <div className="flex items-center gap-3">
                    {drawerDoc.vehicleImg ? (
                      <img
                        src={drawerDoc.vehicleImg}
                        alt={drawerDoc.vehicleMakeModel}
                        className="w-14 h-11 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <div className="w-14 h-11 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center border border-slate-200 dark:border-slate-700">
                        <Car className="w-6 h-6 text-slate-500" />
                      </div>
                    )}
                    <div>
                      <h5 className="font-bold text-slate-900 dark:text-white text-xs">
                        {drawerDoc.vehicleMakeModel}
                      </h5>
                      <span className="font-mono text-xs font-bold text-[#1F2B6D] dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded mt-0.5 inline-block">
                        {drawerDoc.vehiclePlate}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Vehicle Type</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{drawerDoc.vehicleCategoryLabel}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Fuel Type</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{drawerDoc.fuelType || '—'}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Seats Capacity</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {drawerDoc.seatsCapacity ? `${drawerDoc.seatsCapacity} Seats` : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Engine Number</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300">{drawerDoc.engineNumber || '—'}</span>
                    </div>
                  </div>
                </div>

                {/* Driver Partner Profile Card */}
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
                  <h6 className="font-bold text-slate-800 dark:text-slate-200 text-xs uppercase tracking-wider">
                    Partner Statistics
                  </h6>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Total Trips</span>
                      <span className="font-bold text-slate-900 dark:text-white">{drawerDoc.totalTrips ?? 0}</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Driver Rating</span>
                      <span className="font-bold text-amber-600">
                        ★ {drawerDoc.ratingAvg ? Number(drawerDoc.ratingAvg).toFixed(1) : '5.0'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Driving Experience</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {drawerDoc.drivingExpYears ? `${drawerDoc.drivingExpYears} Years` : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-bold block">Wallet Balance</span>
                      <span className="font-bold text-emerald-600">
                        ₹{(drawerDoc.walletBalance ?? 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ═════════════════════════════════════════════════════════════════════════
          6. SEND REMINDER MODAL
      ═════════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={!!reminderModalDoc || isBulkReminder}
        onClose={() => {
          setReminderModalDoc(null)
          setIsBulkReminder(false)
        }}
        title="Send Expiry Reminder"
        size="md"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setReminderModalDoc(null)
                setIsBulkReminder(false)
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={requestSendReminder}
              icon={<Send className="w-3.5 h-3.5" />}
            >
              Send Reminder
            </Button>
          </div>
        }
      >
        <div className="space-y-4 text-left text-xs py-1">
          {/* Target Summary */}
          {reminderModalDoc ? (
            <div className="p-3 rounded-lg bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50">
              <p className="font-bold text-[#1F2B6D] dark:text-blue-300 text-xs">
                Recipient: {reminderModalDoc.driverName} ({reminderModalDoc.driverCode})
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Target: {reminderModalDoc.documentType} · Vehicle: {reminderModalDoc.vehiclePlate} · Expiry: {reminderModalDoc.expiryDate}
              </p>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50">
              <p className="font-bold text-[#1F2B6D] dark:text-blue-300 text-xs">
                Bulk Dispatch to {selectedIds.size} Drivers
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Notifications will be sent simultaneously across all selected channels.
              </p>
            </div>
          )}

          {/* Channel Checkboxes */}
          <div className="space-y-2">
            <span className="font-bold uppercase tracking-wider text-slate-400 text-[10px] block">
              Notification Channels
            </span>
            <div className="grid grid-cols-1 gap-2">
              <label className="flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderChannels.whatsapp}
                  onChange={(e) => setReminderChannels((prev) => ({ ...prev, whatsapp: e.target.checked }))}
                  className="rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D]"
                />
                <MessageSquare className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />
                <span className="font-medium text-slate-800 dark:text-slate-200">WhatsApp Notification</span>
              </label>

              <label className="flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderChannels.sms}
                  onChange={(e) => setReminderChannels((prev) => ({ ...prev, sms: e.target.checked }))}
                  className="rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D]"
                />
                <Phone className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />
                <span className="font-medium text-slate-800 dark:text-slate-200">SMS Direct Message</span>
              </label>

              <label className="flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderChannels.push}
                  onChange={(e) => setReminderChannels((prev) => ({ ...prev, push: e.target.checked }))}
                  className="rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D]"
                />
                <Bell className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400" />
                <span className="font-medium text-slate-800 dark:text-slate-200">Driver App Push Banner</span>
              </label>
            </div>
          </div>

          {/* Urgency Selector */}
          <div className="space-y-1.5">
            <span className="font-bold uppercase tracking-wider text-slate-400 text-[10px] block">
              Urgency Level
            </span>
            <div className="flex items-center gap-2">
              {(['normal', 'high', 'urgent'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setReminderUrgency(level)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border transition cursor-pointer ${
                    reminderUrgency === level
                      ? level === 'urgent'
                        ? 'bg-rose-50 border-rose-300 text-rose-700'
                        : level === 'high'
                        ? 'bg-amber-50 border-amber-300 text-amber-700'
                        : 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          {/* Message Textarea */}
          <div className="space-y-1.5">
            <span className="font-bold uppercase tracking-wider text-slate-400 text-[10px] block">
              Custom Message Template
            </span>
            <textarea
              rows={4}
              value={customReminderMsg}
              onChange={(e) => setCustomReminderMsg(e.target.value)}
              className="w-full p-2.5 text-xs border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-[#1F2B6D]"
            />
          </div>
        </div>
      </Modal>

      {/* ═════════════════════════════════════════════════════════════════════════
          7. REQUEST RE-UPLOAD MODAL
      ═════════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={!!reuploadModalDoc}
        onClose={() => setReuploadModalDoc(null)}
        title="Request Document Re-upload"
        size="md"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReuploadModalDoc(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={isReviewing}
              loading={isReviewing}
              onClick={() => setConfirmAction('reupload')}
              icon={<RotateCcw className="w-3.5 h-3.5" />}
            >
              Send Re-upload Request
            </Button>
          </div>
        }
      >
        {reuploadModalDoc && (
          <div className="space-y-4 text-left text-xs py-1">
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50">
              <p className="font-bold text-rose-800 dark:text-rose-200 text-xs">
                {reuploadModalDoc.documentType}
              </p>
              <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
                Driver: {reuploadModalDoc.driverName} · Vehicle: {reuploadModalDoc.vehiclePlate}
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Select Rejection / Re-upload Reason
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Document expired',
                  'Blurry / unreadable photo',
                  'Wrong document type uploaded',
                  'Document corners cut off',
                  'Name does not match record',
                ].map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => {
                      setReuploadReason(reason)
                      setReuploadNotes(`Your document was rejected: ${reason}. Please upload a clear photo of the original document.`)
                    }}
                    className={`px-2.5 py-1 rounded-md text-[10.5px] border font-medium transition cursor-pointer ${
                      reuploadReason === reason
                        ? 'bg-rose-50 border-rose-300 text-rose-700 font-bold dark:bg-rose-950/60'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {reason}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Detailed Instructions for Driver
              </label>
              <textarea
                rows={3}
                value={reuploadNotes}
                onChange={(e) => setReuploadNotes(e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-rose-500"
              />
            </div>
          </div>
        )}
      </Modal>

      {/* ═════════════════════════════════════════════════════════════════════════
          8. EXPIRATION ALERT CONFIG MODAL
      ═════════════════════════════════════════════════════════════════════════ */}
      <Modal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        title="Expiry Alert Threshold Configuration"
        size="md"
        footer={
          <div className="flex justify-end gap-2 w-full">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsSettingsOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={isSavingSettings}
              disabled={isSavingSettings}
              onClick={() => setConfirmAction('settings')}
            >
              Save Configuration
            </Button>
          </div>
        }
      >
        <div className="space-y-4 text-left text-xs py-1">
          <p className="text-slate-600 dark:text-slate-400">
            Drivers with documents expiring within this threshold window will be flagged as &apos;Expiring Soon&apos; in all compliance lists and daily audit jobs.
          </p>

          <div className="space-y-1.5">
            <label className="font-bold uppercase tracking-wider text-slate-400 text-[10px] block">
              Warning Window (Days)
            </label>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={1}
                max={90}
                value={alertThreshold}
                onChange={(e) => setAlertThreshold(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-28 p-2 text-sm font-bold border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-1 focus:ring-[#1F2B6D]"
              />
              <span className="text-slate-500 font-medium">days before expiration date</span>
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
            <span className="font-bold uppercase tracking-wider text-slate-400 text-[10px] block">
              Automatic Notification Channels
            </span>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyByEmail}
                onChange={(e) => setNotifyByEmail(e.target.checked)}
                className="rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D]"
              />
              <span className="text-slate-700 dark:text-slate-300 font-medium">
                Email notification to compliance team upon warning trigger
              </span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyByPush}
                onChange={(e) => setNotifyByPush(e.target.checked)}
                className="rounded border-slate-300 text-[#1F2B6D] focus:ring-[#1F2B6D]"
              />
              <span className="text-slate-700 dark:text-slate-300 font-medium">
                Automated in-app reminder push to driver partner
              </span>
            </label>
          </div>
        </div>
      </Modal>

      {/* ═════════════════════════════════════════════════════════════════════════
          9. FULL DOCUMENT ZOOM & INSPECTION MODAL
      ═════════════════════════════════════════════════════════════════════════ */}
      <ImagePreviewModal
        isOpen={!!previewModalImg}
        onClose={() => {
          setPreviewModalImg(null)
          setPreviewModalTitle('')
        }}
        imageUrl={previewModalImg || ''}
        title={previewModalTitle || 'Document Inspection Preview'}
      />

      <ConfirmationModal
        isOpen={confirmAction !== null}
        title={
          confirmAction === 'settings'
            ? 'Save Expiry Alert Configuration?'
            : confirmAction === 'reupload'
              ? 'Request Document Re-upload?'
              : 'Send Expiry Reminder?'
        }
        description={
          confirmAction === 'settings'
            ? `Documents expiring within ${alertThreshold} days will be flagged across compliance alerts and daily jobs.`
            : confirmAction === 'reupload'
              ? 'Marking this document for re-upload sets its verification status to Rejected and notifies the driver to submit a renewed file.'
              : isBulkReminder
                ? `This will dispatch expiry renewal notifications to ${selectedIds.size} selected driver partner(s).`
                : `This will send an expiry renewal notification to ${reminderModalDoc?.driverName ?? 'the driver'}.`
        }
        itemName={
          confirmAction === 'reupload'
            ? reuploadModalDoc?.documentType
            : confirmAction === 'reminder'
              ? isBulkReminder
                ? `${selectedIds.size} drivers`
                : reminderModalDoc?.driverName
              : `${alertThreshold} days threshold`
        }
        confirmText={
          confirmAction === 'settings'
            ? 'Save Configuration'
            : confirmAction === 'reupload'
              ? 'Send Re-upload Request'
              : 'Send Reminder'
        }
        cancelText="Go Back"
        variant={confirmAction === 'reupload' ? 'warning' : 'info'}
        loading={confirmAction === 'reupload' ? isReviewing : confirmAction === 'settings' ? isSavingSettings : false}
        onConfirm={() => {
          if (confirmAction === 'settings') handleSaveSettings()
          else if (confirmAction === 'reupload') handleConfirmReupload()
          else if (confirmAction === 'reminder') handleSendReminder()
        }}
        onCancel={() => setConfirmAction(null)}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
      />
    </PageWrapper>
  )
}

export default DocumentControllerPage
