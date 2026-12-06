import React from 'react'
import { CheckCircle, Clock, AlertTriangle, ArrowRightLeft } from 'lucide-react'
import type { Transaction } from '../types'
import {
  FinanceTimeline,
  type FinanceTimelineItem,
  formatStatusLabel,
} from '@/modules/financial-operations/components'

interface Props {
  txn: Transaction
}

const formatTime = (timestamp?: string) =>
  timestamp
    ? new Date(timestamp).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : undefined

export const TransactionTimeline: React.FC<Props> = ({ txn }) => {
  const items: FinanceTimelineItem[] = [
    {
      title: 'Transaction Initiated',
      timestamp: formatTime(txn.createdAt),
      description: 'API ledger request registered.',
      icon: <Clock className="w-4 h-4" />,
      nodeBgClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
    },
    {
      title: 'Payment Processing',
      timestamp: formatTime(txn.createdAt),
      description:
        txn.status === 'initiated'
          ? 'Awaiting PG authorization.'
          : 'Submitted to payment gateway for authorization.',
      icon: <Clock className="w-4 h-4" />,
      nodeBgClass: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    },
  ]

  if (txn.status === 'captured') {
    items.push({
      title: 'Payment Captured Successfully',
      timestamp: formatTime(txn.completedAt || txn.createdAt),
      description: `Gateway captured amount of ₹${txn.amountCaptured.toFixed(2)}.`,
      icon: <CheckCircle className="w-4 h-4" />,
      nodeBgClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    })
  } else if (txn.status === 'failed') {
    items.push({
      title: 'Payment Failed',
      timestamp: formatTime(txn.completedAt || txn.createdAt),
      description: `Error ${txn.gatewayErrorCode || 'GATEWAY_ERROR'}: ${
        txn.gatewayErrorMessage || 'PG declined transaction.'
      }`,
      icon: <AlertTriangle className="w-4 h-4" />,
      nodeBgClass: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    })
  } else if (txn.status === 'fully_refunded' || txn.status === 'partially_refunded') {
    items.push({
      title: 'Payment Captured Successfully',
      timestamp: formatTime(txn.createdAt),
      description: `Gateway captured amount of ₹${txn.amountCaptured.toFixed(2)}.`,
      icon: <CheckCircle className="w-4 h-4" />,
      nodeBgClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    })
    items.push({
      title: 'Refund Resolved',
      timestamp: formatTime(txn.completedAt || txn.createdAt),
      description: `Refund of ₹${txn.refundAmount.toFixed(
        2,
      )} processed. Status changed to ${formatStatusLabel(txn.status)}.`,
      icon: <ArrowRightLeft className="w-4 h-4" />,
      nodeBgClass: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    })
  } else if (txn.status === 'reversed') {
    items.push({
      title: 'Payment Reversed',
      timestamp: formatTime(txn.completedAt || txn.createdAt),
      description: 'Transaction chargeback / reversal recorded on gateway account.',
      icon: <ArrowRightLeft className="w-4 h-4" />,
      nodeBgClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    })
  }

  return <FinanceTimeline items={items} emptyText="No gateway events logged for this transaction." />
}

export default TransactionTimeline
