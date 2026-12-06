import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import writeXlsxFile, { type Row, type Sheet } from 'write-excel-file/browser'
import type {
  AnalyticsRange,
  DashboardActivity,
  DashboardAnalytics,
  DashboardFinancialAnalytics,
  DashboardFinancials,
  DashboardHealth,
  DashboardLiveDriversResponse,
  DashboardOverview,
} from '../types'

type ExcelFileContent = File | Blob | ArrayBuffer

export interface DashboardExportPayload {
  startDate: string
  endDate: string
  analyticsRange: AnalyticsRange
  overview?: DashboardOverview
  financials?: DashboardFinancials
  financialAnalytics?: DashboardFinancialAnalytics
  analytics?: DashboardAnalytics
  liveDrivers?: DashboardLiveDriversResponse
  activities?: DashboardActivity[]
  health?: DashboardHealth
}

export interface DashboardExportRow {
  label: string
  value: string
  subvalue?: string
}

export interface DashboardExportModel {
  generatedAtIso: string
  periodLabel: string
  fileBaseName: string
  currency: string
  overviewRows: DashboardExportRow[]
  financialRows: DashboardExportRow[]
  revenueTrendRows: Array<{
    date: string
    dateKey: string
    rideCommission: number
    gstAmount: number | undefined
    totalPlatformRevenue: number
    grossRideValue: number | undefined
    ridesCount: number | undefined
  }>
  hourlyRows: Array<{
    hour: string
    rides: number
    peak: string
  }>
  activityRows: Array<{
    time: string
    type: string
    title: string
    description: string
    actor: string
  }>
}

function fmtNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A'
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value)
}

function fmtCurrency(value: number | null | undefined, currency = 'INR'): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A'
  return `${currency} ${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}`
}

function fmtPct(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'N/A'
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(1)}%`
}

export function buildDashboardExportModel(payload: DashboardExportPayload): DashboardExportModel {
  const { startDate, endDate, overview, financials, financialAnalytics, analytics, liveDrivers, activities, health } =
    payload
  const currency = financials?.currency || 'INR'
  const periodLabel = startDate === endDate ? startDate : `${startDate} to ${endDate}`
  const safeRange = startDate === endDate ? startDate : `${startDate}_${endDate}`
  const fileBaseName = `zaroorat-dashboard-report-${safeRange}`

  const overviewRows: DashboardExportRow[] = [
    {
      label: 'Active Drivers',
      value: fmtNumber(overview?.activeDrivers),
      subvalue: `Online: ${fmtNumber(overview?.onlineDrivers)} (${fmtNumber(overview?.onlineDriversPctOfActive)}%)`,
    },
    {
      label: 'Ongoing Rides',
      value: fmtNumber(overview?.ongoingRides),
      subvalue: `In-Flight Riders: ${fmtNumber(overview?.inFlightRiders)}`,
    },
    {
      label: 'Completed Rides',
      value: fmtNumber(overview?.completedRidesToday),
      subvalue: `vs Previous: ${fmtNumber(overview?.completedRidesYesterday)} (${fmtPct(overview?.completedRidesChangePct)})`,
    },
    {
      label: 'Pending Verifications',
      value: fmtNumber(overview?.pendingVerifications),
    },
    {
      label: 'Registered Drivers',
      value: fmtNumber(overview?.registeredDrivers),
    },
    {
      label: 'Live Driver Fleet Summary',
      value: fmtNumber(liveDrivers?.totalDrivers),
      subvalue: liveDrivers
        ? `Online ${liveDrivers.onlineCount} · On Trip ${liveDrivers.onTripCount} · Busy/Break ${liveDrivers.busyCount + liveDrivers.breakCount} · Offline ${liveDrivers.offlineCount}`
        : 'N/A',
    },
    {
      label: 'System Health',
      value: health?.overallStatus ?? 'N/A',
      subvalue: health
        ? `DB ${health.databaseLatencyMs ?? 'N/A'}ms (${health.databaseStatus}) · Redis ${health.redisStatus}`
        : undefined,
    },
  ]

  const rideCommission = financials?.rideCommissionToday ?? financials?.platformRevenueToday
  const gstAmount = financials?.gstAmountToday
  const gstRateText =
    financials?.gstRatePct !== null && financials?.gstRatePct !== undefined
      ? `Active tax rate: ${financials.gstRatePct}%`
      : 'Tax configuration rate: dynamic per ledger/fare'

  const financialRows: DashboardExportRow[] = [
    {
      label: 'Ride Commission',
      value: fmtCurrency(rideCommission, currency),
      subvalue: `Change: ${fmtPct(financials?.rideCommissionChangePct ?? financials?.platformRevenueChangePct)}`,
    },
    {
      label: 'GST (Separate Tax Component)',
      value: fmtCurrency(gstAmount, currency),
      subvalue: gstRateText,
    },
    {
      label: 'Total Platform Revenue (Commission + GST)',
      value: fmtCurrency(financials?.platformRevenueToday, currency),
      subvalue: `Change: ${fmtPct(financials?.platformRevenueChangePct)}`,
    },
    {
      label: 'Gross Ride Value',
      value: fmtCurrency(financials?.grossRideValueToday, currency),
      subvalue: `Change: ${fmtPct(financials?.grossRideValueChangePct)}`,
    },
    {
      label: 'Driver Ride Collections (After Commission)',
      value: fmtCurrency(financials?.driverRideCollectionsToday, currency),
      subvalue: `Change: ${fmtPct(financials?.driverRideCollectionsChangePct)}`,
    },
  ]

  const grossByDate = new Map(
    (financialAnalytics?.grossRideValueTrend ?? []).map((g) => [g.dateKey, g]),
  )

  const revenueTrendRows = (financialAnalytics?.platformRevenueTrend ?? []).map((point) => {
    const gross = grossByDate.get(point.dateKey)
    return {
      date: point.date,
      dateKey: point.dateKey,
      rideCommission: point.rideCommission,
      gstAmount: point.gstAmount,
      totalPlatformRevenue: point.platformRevenue,
      grossRideValue: gross?.grossRideValue,
      ridesCount: gross?.ridesCount,
    }
  })

  const hourlyRows = (analytics?.ridesByHour ?? []).map((bucket) => ({
    hour: bucket.label,
    rides: bucket.count,
    peak: bucket.isPeak ? 'Peak' : '',
  }))

  const activityRows = (activities ?? []).map((item) => ({
    time: item.timestamp ? new Date(item.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : item.timeAgoText,
    type: item.type,
    title: item.title,
    description: item.description,
    actor: item.actorName || 'System',
  }))

  return {
    generatedAtIso: new Date().toISOString(),
    periodLabel,
    fileBaseName,
    currency,
    overviewRows,
    financialRows,
    revenueTrendRows,
    hourlyRows,
    activityRows,
  }
}

export interface ExportResult {
  fileName: string
  blob?: Blob
}

export async function exportDashboardPdf(
  payload: DashboardExportPayload,
  options: { download?: boolean } = {},
): Promise<ExportResult> {
  const model = buildDashboardExportModel(payload)
  const fileName = `${model.fileBaseName}.pdf`
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })

  // Header band matching Zaroorat #1F2B6D branding
  doc.setFillColor(31, 43, 109)
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 68, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(16)
  doc.text('Zaroorat Admin — Operations & Revenue Report', 40, 32)
  doc.setFontSize(10)
  doc.text(`Reporting Period (IST): ${model.periodLabel}   |   Generated: ${model.generatedAtIso}`, 40, 50)

  let cursorY = 90

  doc.setTextColor(31, 43, 109)
  doc.setFontSize(12)
  doc.text('1. Operational Overview', 40, cursorY)
  autoTable(doc, {
    startY: cursorY + 8,
    head: [['Metric', 'Value', 'Notes']],
    body: model.overviewRows.map((r) => [r.label, r.value, r.subvalue ?? '']),
    headStyles: { fillColor: [31, 43, 109] },
    styles: { fontSize: 9, cellPadding: 5 },
    margin: { left: 40, right: 40 },
  })
  cursorY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 120

  doc.setTextColor(31, 43, 109)
  doc.setFontSize(12)
  doc.text('2. Financial Breakdown (Commission & GST)', 40, cursorY + 22)
  autoTable(doc, {
    startY: cursorY + 30,
    head: [['Metric', `Amount (${model.currency})`, 'Context']],
    body: model.financialRows.map((r) => [r.label, r.value, r.subvalue ?? '']),
    headStyles: { fillColor: [31, 43, 109] },
    styles: { fontSize: 9, cellPadding: 5 },
    margin: { left: 40, right: 40 },
  })
  cursorY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 140

  if (model.revenueTrendRows.length > 0) {
    doc.setTextColor(31, 43, 109)
    doc.setFontSize(12)
    doc.text(`3. Daily Financial Trend (${payload.analyticsRange.toUpperCase()})`, 40, cursorY + 22)
    autoTable(doc, {
      startY: cursorY + 30,
      head: [['Date', 'Commission', 'GST', 'Total (Comm + GST)', 'Gross Ride Value', 'Rides']],
      body: model.revenueTrendRows.map((row) => [
        row.date,
        fmtCurrency(row.rideCommission, model.currency),
        fmtCurrency(row.gstAmount, model.currency),
        fmtCurrency(row.totalPlatformRevenue, model.currency),
        fmtCurrency(row.grossRideValue, model.currency),
        String(row.ridesCount),
      ]),
      headStyles: { fillColor: [31, 43, 109] },
      styles: { fontSize: 8, cellPadding: 4 },
      margin: { left: 40, right: 40 },
    })
    cursorY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 120
  }

  if (model.activityRows.length > 0) {
    doc.setTextColor(31, 43, 109)
    doc.setFontSize(12)
    doc.text('4. Recent Activity Log', 40, cursorY + 22)
    autoTable(doc, {
      startY: cursorY + 30,
      head: [['Time (IST)', 'Type', 'Title', 'Description', 'Actor']],
      body: model.activityRows.map((row) => [row.time, row.type, row.title, row.description, row.actor]),
      headStyles: { fillColor: [31, 43, 109] },
      styles: { fontSize: 8, cellPadding: 4 },
      margin: { left: 40, right: 40 },
    })
  }

  if (options.download !== false) {
    doc.save(fileName)
    return { fileName }
  }

  const buffer = doc.output('arraybuffer')
  return { fileName, blob: new Blob([buffer], { type: 'application/pdf' }) }
}

function headerRow(labels: string[]): Row {
  return labels.map((value) => ({
    value,
    type: String,
    fontWeight: 'bold',
    backgroundColor: '#1F2B6D',
    color: '#FFFFFF',
  }))
}

export async function exportDashboardExcel(
  payload: DashboardExportPayload,
  options: { download?: boolean } = {},
): Promise<ExportResult> {
  const model = buildDashboardExportModel(payload)
  const fileName = `${model.fileBaseName}.xlsx`

  const summarySheet: Row[] = [
    headerRow(['Zaroorat Dashboard Report', `Period: ${model.periodLabel}`, `Generated: ${model.generatedAtIso}`]),
    headerRow(['Section', 'Metric', 'Value', 'Details']),
    ...model.overviewRows.map((r): Row => [
      { value: 'Overview', type: String },
      { value: r.label, type: String },
      { value: r.value, type: String },
      { value: r.subvalue ?? '', type: String },
    ]),
    ...model.financialRows.map((r): Row => [
      { value: 'Financials', type: String },
      { value: r.label, type: String },
      { value: r.value, type: String },
      { value: r.subvalue ?? '', type: String },
    ]),
  ]

  const trendSheet: Row[] = [
    headerRow(['Date', 'Date Key', 'Ride Commission', 'GST', 'Total (Comm + GST)', 'Gross Ride Value', 'Rides Count']),
    ...model.revenueTrendRows.map((r): Row => [
      { value: r.date, type: String },
      { value: r.dateKey, type: String },
      { value: r.rideCommission, type: Number },
      { value: r.gstAmount, type: Number },
      { value: r.totalPlatformRevenue, type: Number },
      { value: r.grossRideValue, type: Number },
      { value: r.ridesCount, type: Number },
    ]),
  ]

  const hourlySheet: Row[] = [
    headerRow(['Hour (IST)', 'Rides', 'Peak']),
    ...model.hourlyRows.map((r): Row => [
      { value: r.hour, type: String },
      { value: r.rides, type: Number },
      { value: r.peak, type: String },
    ]),
  ]

  const activitySheet: Row[] = [
    headerRow(['Time (IST)', 'Type', 'Title', 'Description', 'Actor']),
    ...model.activityRows.map((r): Row => [
      { value: r.time, type: String },
      { value: r.type, type: String },
      { value: r.title, type: String },
      { value: r.description, type: String },
      { value: r.actor, type: String },
    ]),
  ]

  const sheets: Sheet<ExcelFileContent>[] = [
    {
      sheet: 'Overview & Financials',
      data: summarySheet,
      columns: [{ width: 18 }, { width: 34 }, { width: 22 }, { width: 42 }],
    },
    {
      sheet: 'Financial Trends',
      data: trendSheet,
      columns: [
        { width: 16 },
        { width: 14 },
        { width: 18 },
        { width: 14 },
        { width: 20 },
        { width: 18 },
        { width: 12 },
      ],
    },
    {
      sheet: 'Hourly Distribution',
      data: hourlySheet,
      columns: [{ width: 14 }, { width: 12 }, { width: 12 }],
    },
    {
      sheet: 'Recent Activity',
      data: activitySheet,
      columns: [{ width: 22 }, { width: 20 }, { width: 28 }, { width: 42 }, { width: 18 }],
    },
  ]

  const runner = writeXlsxFile(sheets)
  if (options.download !== false) {
    await runner.toFile(fileName)
    return { fileName }
  }

  const blob = await runner.toBlob()
  return { fileName, blob }
}
