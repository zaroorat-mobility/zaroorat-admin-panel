import React from 'react'
import { User, CheckCircle2, AlertCircle, FileText } from 'lucide-react'
import type { RefundTimelineEvent } from '../types'
import {
  FinanceTimeline,
  type FinanceTimelineItem,
} from '@/modules/financial-operations/components'

interface RefundTimelineProps {
  timeline: RefundTimelineEvent[]
}

const getRefundNodeStyle = (action: string) => {
  if (action.includes('Requested')) {
    return {
      icon: <AlertCircle className="w-4 h-4" />,
      nodeBgClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
    }
  }
  if (action.includes('Review')) {
    return {
      icon: <User className="w-4 h-4" />,
      nodeBgClass: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    }
  }
  if (action.includes('Approved')) {
    return {
      icon: <CheckCircle2 className="w-4 h-4" />,
      nodeBgClass: 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400',
    }
  }
  if (action.includes('Completed')) {
    return {
      icon: <CheckCircle2 className="w-4 h-4" />,
      nodeBgClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    }
  }
  return {
    icon: <FileText className="w-4 h-4" />,
    nodeBgClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  }
}

export const RefundTimeline: React.FC<RefundTimelineProps> = ({ timeline }) => {
  const sorted = [...timeline].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  )

  const items: FinanceTimelineItem[] = sorted.map((event) => {
    const { icon, nodeBgClass } = getRefundNodeStyle(event.action)
    return {
      title: event.action,
      timestamp: new Date(event.timestamp).toLocaleString('en-IN'),
      actor: event.actor,
      description: event.notes,
      icon,
      nodeBgClass,
    }
  })

  return <FinanceTimeline items={items} emptyText="No refund lifecycle events recorded yet." />
}

export default RefundTimeline
