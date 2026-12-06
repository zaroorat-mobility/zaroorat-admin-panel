import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { RiderDetails } from '../types'

export interface CustomerProfilePdfModel {
  fileName: string
  customerCode: string
  fullName: string
  generatedAt: string
  identityRows: Array<[string, string]>
  financialRows: Array<[string, string]>
  rideStatsRows: Array<[string, string]>
  savedPlaceRows: Array<[string, string, string]>
  emergencyRows: Array<[string, string]>
}

function safeText(value: unknown, fallback = '—'): string {
  if (value === null || value === undefined) return fallback
  const trimmed = String(value).trim()
  return trimmed.length > 0 ? trimmed : fallback
}

function formatDateValue(raw?: string): string {
  if (!raw) return '—'
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return safeText(raw)
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatInr(amount?: number | null): string {
  if (amount === undefined || amount === null || Number.isNaN(Number(amount))) return 'INR 0.00'
  return `INR ${Number(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function buildCustomerProfilePdfModel(rider: RiderDetails): CustomerProfilePdfModel {
  const customerCode = safeText(rider.riderId, 'CUSTOMER')
  const fullName = safeText(rider.fullName, 'Customer')
  const fileSlug = customerCode.replace(/[^A-Za-z0-9_-]+/g, '_')

  const addressParts = [
    rider.addressLine1,
    rider.addressLine2,
    rider.city,
    rider.state,
    rider.postcode,
    rider.country,
  ]
    .map((p) => (typeof p === 'string' ? p.trim() : ''))
    .filter(Boolean)

  const identityRows: Array<[string, string]> = [
    ['Customer ID', customerCode],
    ['Full Name', fullName],
    ['Mobile Number', safeText(rider.mobileNumber)],
    ['Email', safeText(rider.email)],
    ['Gender', safeText(rider.gender)],
    ['Date of Birth', formatDateValue(rider.dateOfBirth)],
    ['Language', safeText(rider.languageCode)],
    ['Address', addressParts.length > 0 ? addressParts.join(', ') : '—'],
    ['Account Status', safeText(rider.riderStatus).toUpperCase()],
    ['Phone Verified', rider.isPhoneVerified ? 'Yes' : 'No'],
    ['Joined On', formatDateValue(rider.joinedAt)],
  ]

  const financialRows: Array<[string, string]> = [
    ['Wallet Balance', formatInr(rider.walletBalance)],
    ['Preferred Payment Method', safeText(rider.preferredPaymentMethod).toUpperCase()],
    ['Customer Lifetime GMV', formatInr(rider.ltv?.totalGmv)],
    ['Platform Ride Commission', formatInr(rider.ltv?.commission)],
    ['Passenger GST Tracked', formatInr(rider.ltv?.gst)],
    ['Completed Paid Rides (LTV)', String(rider.ltv?.completedRides ?? rider.totalRides ?? 0)],
  ]

  const rideStatsRows: Array<[string, string]> = [
    ['Total Rides', String(rider.stats?.totalRides ?? rider.totalRides ?? 0)],
    ['Completed Rides', String(rider.stats?.completedRides ?? 0)],
    ['Cancelled by Customer', String(rider.stats?.cancelledByCustomer ?? 0)],
    ['Cancelled by Driver', String(rider.stats?.cancelledByDriver ?? 0)],
    ['Average Rating', `${Number(rider.ratingAvg ?? 0).toFixed(2)} / 5.0`],
    ['No-Show Count', String(rider.noShowCount ?? 0)],
  ]

  const savedPlaceRows: Array<[string, string, string]> = (rider.savedPlaces ?? []).map((place) => [
    safeText(place.label),
    safeText(place.address),
    formatDateValue(place.createdAt),
  ])

  const contacts = rider.emergencyContactsList ?? rider.emergencyContacts ?? []
  const emergencyRows: Array<[string, string]> =
    contacts.length > 0
      ? contacts.map((c, idx) => [
          `Contact ${idx + 1}${c.relationship ? ` (${c.relationship})` : ''}`,
          `${safeText(c.name)} — ${safeText(c.phone)}`,
        ])
      : [['Emergency Contacts', 'None recorded']]

  return {
    fileName: `Zaroorat_Customer_Profile_${fileSlug}.pdf`,
    customerCode,
    fullName,
    generatedAt: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
    identityRows,
    financialRows,
    rideStatsRows,
    savedPlaceRows,
    emergencyRows,
  }
}

export function exportCustomerProfilePdf(
  rider: RiderDetails,
  options: { download?: boolean } = {},
): { fileName: string; model: CustomerProfilePdfModel } {
  const model = buildCustomerProfilePdfModel(rider)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()

  // Zaroorat Brand Navy Header (#1F2B6D)
  doc.setFillColor(31, 43, 109)
  doc.rect(0, 0, pageWidth, 72, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(16)
  doc.text('Zaroorat — Customer Profile Summary', 40, 32)
  doc.setFontSize(10)
  doc.text(
    `Customer: ${model.fullName}   |   ID: ${model.customerCode}   |   Generated: ${model.generatedAt}`,
    40,
    52,
  )

  let cursorY = 92

  const appendSection = (title: string, rows: Array<[string, string]>) => {
    if (cursorY > 700) {
      doc.addPage()
      cursorY = 48
    }
    doc.setTextColor(31, 43, 109)
    doc.setFontSize(11.5)
    doc.text(title, 40, cursorY)
    autoTable(doc, {
      startY: cursorY + 8,
      head: [['Field', 'Details']],
      body: rows,
      headStyles: { fillColor: [31, 43, 109], fontSize: 9.5 },
      columnStyles: {
        0: { cellWidth: 165, fontStyle: 'bold', textColor: [51, 65, 85] },
        1: { cellWidth: 'auto', textColor: [15, 23, 42] },
      },
      styles: { fontSize: 9, cellPadding: 5, overflow: 'linebreak' },
      margin: { left: 40, right: 40 },
    })
    cursorY =
      ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
        cursorY + 120) + 22
  }

  appendSection('1. Customer Identity & Account Status', model.identityRows)
  appendSection('2. Financial & Lifetime Value Summary', model.financialRows)
  appendSection('3. Ride Activity Summary', model.rideStatsRows)

  if (model.savedPlaceRows.length > 0) {
    if (cursorY > 680) {
      doc.addPage()
      cursorY = 48
    }
    doc.setTextColor(31, 43, 109)
    doc.setFontSize(11.5)
    doc.text('4. Saved Places', 40, cursorY)
    autoTable(doc, {
      startY: cursorY + 8,
      head: [['Label', 'Address', 'Added On']],
      body: model.savedPlaceRows,
      headStyles: { fillColor: [31, 43, 109], fontSize: 9.5 },
      styles: { fontSize: 9, cellPadding: 5, overflow: 'linebreak' },
      margin: { left: 40, right: 40 },
    })
    cursorY =
      ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
        cursorY + 100) + 22
  }

  appendSection('5. Emergency Contacts', model.emergencyRows)

  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i)
    const pageHeight = doc.internal.pageSize.getHeight()
    doc.setFontSize(8.5)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `Confidential — Zaroorat Customer Record (${model.customerCode})`,
      40,
      pageHeight - 24,
    )
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - 90, pageHeight - 24)
  }

  if (options.download !== false) {
    doc.save(model.fileName)
  }

  return { fileName: model.fileName, model }
}
