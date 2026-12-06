import { FinanceAnalyticsService } from './financeAnalytics.service'
import { TransactionLedgerService } from './transactionLedger.service'

export interface FailureReasonCount {
  reason: string
  code: string
  count: number
  percent: number
}

export interface FailedTrend {
  label: string
  count: number
}

export interface FailedTransactionsMetrics {
  reasons: FailureReasonCount[]
  trends: FailedTrend[]
  totalFailedToday: number
  gatewayTimeouts: number
  otpFailures: number
  insufficientFunds: number
  bankDeclines: number
}

const REASON_LABELS: Record<string, string> = {
  GATEWAY_TIMEOUT: 'Gateway Timeout',
  OTP_EXPIRED: 'OTP Expired/Invalid',
  BANK_DECLINED: 'Bank Decline',
  INSUFFICIENT_FUNDS: 'Insufficient Funds',
  USER_CANCELLED: 'User Cancelled Tab',
  BAD_REQUEST_ERROR: 'Bad Request / Declined',
  SERVER_ERROR: 'Gateway Server Error',
}

const getFailedTransactionsMetrics = async (): Promise<FailedTransactionsMetrics> => {
  const [dashboard, failedRes] = await Promise.all([
    FinanceAnalyticsService.getDashboardStats(),
    TransactionLedgerService.getTransactions({ status: 'failed', limit: 100, page: 1 }),
  ])

  const failedTxns = failedRes.data
  const totalFailedToday = failedTxns.filter((t) => {
    const diff = Date.now() - new Date(t.createdAt).getTime()
    return diff <= 86400000
  }).length

  const countsByCode = new Map<string, number>()
  for (const txn of failedTxns) {
    const code = txn.gatewayErrorCode?.trim() || 'UNSPECIFIED'
    countsByCode.set(code, (countsByCode.get(code) ?? 0) + 1)
  }

  const countMatching = (patterns: RegExp[]) =>
    failedTxns.filter((t) => {
      const text = `${t.gatewayErrorCode ?? ''} ${t.gatewayErrorMessage ?? ''}`
      return patterns.some((rx) => rx.test(text))
    }).length

  const gatewayTimeouts = countMatching([/TIMEOUT/i, /TIMED_OUT/i])
  const otpFailures = countMatching([/OTP/i, /2FA/i])
  const insufficientFunds = countMatching([/INSUFFICIENT/i, /LOW_BALANCE/i])
  const bankDeclines = countMatching([/DECLINE/i, /BAD_REQUEST/i, /ISSUER/i, /FAIL/i])

  const totalFailed = failedTxns.length || 1
  const reasons: FailureReasonCount[] = Array.from(countsByCode.entries())
    .map(([code, count]) => ({
      reason: REASON_LABELS[code] ?? code.replace(/_/g, ' '),
      code,
      count,
      percent: Math.round((count / totalFailed) * 100),
    }))
    .sort((a, b) => b.count - a.count)

  const rechargeFailures = failedTxns.filter(
    (t) =>
      t.purpose === 'DRIVER_COMMISSION_RECHARGE' ||
      t.purpose === 'DRIVER_WALLET_RECHARGE' ||
      t.type === 'commission_recharge',
  ).length
  const subscriptionFailures = failedTxns.filter(
    (t) =>
      t.purpose === 'DRIVER_SUBSCRIPTION_PAYMENT' ||
      t.purpose === 'DRIVER_SUBSCRIPTION' ||
      t.type === 'subscription_payment',
  ).length

  const trends: FailedTrend[] = [
    { label: 'Today (last 24h in sample)', count: totalFailedToday },
    { label: 'Commission Recharge Failures (sample)', count: rechargeFailures },
    { label: 'Subscription Failures (sample)', count: subscriptionFailures },
    { label: 'Total Failed Transactions (all-time)', count: dashboard.actions.failedTransactions },
  ]

  return {
    reasons,
    trends,
    totalFailedToday,
    gatewayTimeouts,
    otpFailures,
    insufficientFunds,
    bankDeclines,
  }
}

export const GatewayMetricsService = {
  getFailedTransactionsMetrics,
}

export default GatewayMetricsService
