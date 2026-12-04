import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type { DriverDetails } from '../types'

export interface DriverProfilePdfModel {
  fileName: string
  driverCode: string
  driverName: string
  generatedAt: string
  personalRows: Array<[string, string]>
  operationalRows: Array<[string, string]>
  vehicleRows: Array<[string, string]>
  documentRows: Array<[string, string, string, string]>
  bankRows: Array<[string, string]>
  emergencyRows: Array<[string, string]>
}

function safeText(value: unknown, fallback = '—'): string {
  if (value === null || value === undefined) return fallback
  const str = String(value).trim()
  return str.length > 0 ? str : fallback
}

function formatDateValue(raw?: string): string {
  if (!raw) return '—'
  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) return safeText(raw)
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatInrAmount(val?: number): string {
  if (val === undefined || val === null || Number.isNaN(Number(val))) return 'INR 0.00'
  return `INR ${Number(val).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function maskAccount(raw?: string): string {
  const s = safeText(raw, '')
  if (!s) return '—'
  if (s.includes('*') || s.includes('•')) return s
  if (s.length <= 4) return s
  return `${'*'.repeat(s.length - 4)}${s.slice(-4)}`
}

export function buildDriverProfilePdfModel(driver: DriverDetails): DriverProfilePdfModel {
  const driverCode = safeText(driver.driverCode || driver.applicationId, 'DRIVER')
  const driverName = safeText(driver.driverName, 'Driver Partner')
  const cleanFileSlug = driverCode.replace(/[^A-Za-z0-9_-]+/g, '_')

  const addressParts = [
    driver.addressLine1,
    driver.addressLine2,
    driver.city,
    driver.state,
    driver.postcode,
    driver.country,
  ]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean)

  const personalRows: Array<[string, string]> = [
    ['Driver ID', driverCode],
    ['Full Name', driverName],
    ['Mobile Number', safeText(driver.mobileNumber)],
    ['Email', safeText(driver.email)],
    ['Date of Birth', formatDateValue(driver.dateOfBirth)],
    ['Gender', safeText(driver.gender)],
    ['Preferred Language', safeText(driver.preferredLanguage)],
    ['Address', addressParts.length > 0 ? addressParts.join(', ') : '—'],
    ['Operational Status', safeText(driver.driverStatus).toUpperCase()],
    ['Verification Status', safeText(driver.verificationStatus).toUpperCase()],
    ['Joined On', formatDateValue(driver.joinedAt)],
  ]

  const operationalRows: Array<[string, string]> = [
    ['Total Completed Trips', String(driver.totalTrips ?? 0)],
    ['Average Rating', `${Number(driver.ratingAvg ?? 0).toFixed(2)} / 5.0`],
    [
      'Commission Wallet Balance',
      formatInrAmount(driver.commissionWallet?.balance ?? driver.commissionWalletBalance ?? driver.walletBalance),
    ],
    ['Earnings Balance', formatInrAmount(driver.earningsBalance)],
    ['Online State', driver.isOnline ? 'Online' : 'Offline'],
  ]

  const v = driver.vehicle
  const vehicleRows: Array<[string, string]> = v
    ? [
        ['Vehicle Category', safeText(v.vehicleCategory || v.vehicleType || driver.vehicleType)],
        ['Make & Model', safeText(v.makeModel, `${safeText(v.brand, '')} ${safeText(v.model, '')}`.trim() || '—')],
        ['Registration Plate', safeText(v.registrationPlate || v.registrationNumber || driver.registrationPlate)],
        ['Color', safeText(v.color)],
        ['Manufacturing Year', v.manufacturingYear ? String(v.manufacturingYear) : '—'],
        ['Fuel Type', safeText(v.fuelType)],
        ['Permit / Seats', (v.seatCapacity ?? v.seatsCapacity) ? `${v.seatCapacity ?? v.seatsCapacity} seats` : '—'],
      ]
    : [
        ['Vehicle Type', safeText(driver.vehicleType)],
        ['Make & Model', `${safeText(driver.vehicleMake, '')} ${safeText(driver.vehicleModel, '')}`.trim() || '—'],
        ['Registration Plate', safeText(driver.registrationPlate)],
      ]

  const documentRows: Array<[string, string, string, string]> = (driver.documents ?? []).map((doc) => [
    safeText(doc.docType).replace(/_/g, ' '),
    safeText(doc.docNumber),
    safeText(doc.verifyStatus).toUpperCase(),
    formatDateValue(doc.expiryDate),
  ])

  const defaultBank = driver.bankAccounts?.find((b) => b.isDefault) ?? driver.bankAccounts?.[0]
  const bankRows: Array<[string, string]> = [
    ['Bank Name', safeText(defaultBank?.bankName || driver.bankName)],
    ['Account Holder', safeText(defaultBank?.bankAccountName || driver.bankAccountName)],
    ['Account Number', maskAccount(defaultBank?.accountNumberMasked || driver.bankAccountNumber)],
    ['IFSC Code', safeText(defaultBank?.bankIfsc || driver.bankIfsc)],
    ['UPI ID', safeText(defaultBank?.upiId || driver.upiId)],
  ]

  const primaryEmergency = driver.emergencyContacts?.[0]
  const emergencyRows: Array<[string, string]> = [
    ['Contact Name', safeText(primaryEmergency?.contactName || driver.emergencyContactName)],
    ['Contact Number', safeText(primaryEmergency?.phoneNumber || driver.emergencyContactNumber)],
    ['Relationship', safeText(primaryEmergency?.relationship || driver.emergencyContactRelationship)],
  ]

  return {
    fileName: `Zaroorat_Driver_Profile_${cleanFileSlug}.pdf`,
    driverCode,
    driverName,
    generatedAt: new Date().toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
    personalRows,
    operationalRows,
    vehicleRows,
    documentRows,
    bankRows,
    emergencyRows,
  }
}

export function exportDriverProfilePdf(
  driver: DriverDetails,
  options: { download?: boolean } = {},
): { fileName: string; model: DriverProfilePdfModel } {
  const model = buildDriverProfilePdfModel(driver)
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()

  // Zaroorat Brand Navy Header (#1F2B6D) — excludes admin sidebar, nav, and UI chrome
  doc.setFillColor(31, 43, 109)
  doc.rect(0, 0, pageWidth, 72, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(16)
  doc.text('Zaroorat — Driver Partner Profile', 40, 32)
  doc.setFontSize(10)
  doc.text(
    `Driver: ${model.driverName}   |   ID: ${model.driverCode}   |   Generated: ${model.generatedAt}`,
    40,
    52,
  )

  let cursorY = 92

  const appendKeyValueSection = (title: string, rows: Array<[string, string]>) => {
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

  appendKeyValueSection('1. Personal & Registration Details', model.personalRows)
  appendKeyValueSection('2. Operational & Wallet Summary', model.operationalRows)
  appendKeyValueSection('3. Vehicle Details', model.vehicleRows)

  if (cursorY > 680) {
    doc.addPage()
    cursorY = 48
  }
  doc.setTextColor(31, 43, 109)
  doc.setFontSize(11.5)
  doc.text('4. KYC & Compliance Documents', 40, cursorY)
  autoTable(doc, {
    startY: cursorY + 8,
    head: [['Document', 'Number', 'Status', 'Expiry Date']],
    body:
      model.documentRows.length > 0
        ? model.documentRows
        : [['No documents uploaded', '—', '—', '—']],
    headStyles: { fillColor: [31, 43, 109], fontSize: 9.5 },
    styles: { fontSize: 9, cellPadding: 5, overflow: 'linebreak' },
    margin: { left: 40, right: 40 },
  })
  cursorY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ??
      cursorY + 100) + 22

  appendKeyValueSection('5. Bank & Payout Details', model.bankRows)
  appendKeyValueSection('6. Emergency Contact', model.emergencyRows)

  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i)
    const pageHeight = doc.internal.pageSize.getHeight()
    doc.setFontSize(8.5)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `Confidential — Zaroorat Mobility Partner Record (${model.driverCode})`,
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
