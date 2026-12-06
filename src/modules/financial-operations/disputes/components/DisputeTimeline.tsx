import React from 'react'
import { User, CheckCircle2, AlertCircle, FileText } from 'lucide-react'
import type { DisputeTimelineEvent } from '../types'
import {
  FinanceTimeline,
  type FinanceTimelineItem,
} from '@/modules/financial-operations/components'

interface DisputeTimelineProps {
  timeline: DisputeTimelineEvent[]
}

const getDisputeNodeStyle = (action: string) => {
  if (action.includes('Created')) {
    return {
      icon: <AlertCircle className="w-4 h-4" />,
      nodeBgClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
    }
  }
  if (action.includes('Assigned')) {
    return {
      icon: <User className="w-4 h-4" />,
      nodeBgClass: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    }
  }
  if (action.includes('Resolved')) {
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

export const DisputeTimeline: React.FC<DisputeTimelineProps> = ({ timeline }) => {
  const sorted = [...timeline].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  )

  const items: FinanceTimelineItem[] = sorted.map((event) => {
    const { icon, nodeBgClass } = getDisputeNodeStyle(event.action)
    return {
      title: event.action,
      timestamp: new Date(event.timestamp).toLocaleString('en-IN'),
      actor: event.actor,
      description: event.notes,
      icon,
      nodeBgClass,
    }
  })

  return <FinanceTimeline items={items} emptyText="No dispute lifecycle events recorded yet." />
}

export default DisputeTimeline
