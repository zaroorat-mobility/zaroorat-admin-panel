import React from 'react'
import { CheckCircle, Clock, XCircle, PlayCircle, FileText } from 'lucide-react'
import type { SettlementTimelineEvent } from '../types'
import {
  FinanceTimeline,
  type FinanceTimelineItem,
} from '@/modules/financial-operations/components'

interface Props {
  events: SettlementTimelineEvent[]
}

const getSettlementNodeStyle = (action: string) => {
  if (action.includes('Generated') || action.includes('Created')) {
    return {
      icon: <FileText className="w-4 h-4" />,
      nodeBgClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
    }
  }
  if (action.includes('Approved')) {
    return {
      icon: <CheckCircle className="w-4 h-4" />,
      nodeBgClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    }
  }
  if (action.includes('Processing')) {
    return {
      icon: <PlayCircle className="w-4 h-4" />,
      nodeBgClass: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    }
  }
  if (action.includes('Completed')) {
    return {
      icon: <CheckCircle className="w-4 h-4" />,
      nodeBgClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    }
  }
  if (action.includes('Failed')) {
    return {
      icon: <XCircle className="w-4 h-4" />,
      nodeBgClass: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    }
  }
  return {
    icon: <Clock className="w-4 h-4" />,
    nodeBgClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  }
}

export const SettlementTimeline: React.FC<Props> = ({ events }) => {
  const items: FinanceTimelineItem[] = (events ?? []).map((ev) => {
    const { icon, nodeBgClass } = getSettlementNodeStyle(ev.action)
    return {
      title: ev.action,
      timestamp: new Date(ev.timestamp).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
      actor: ev.actor,
      description: ev.notes,
      icon,
      nodeBgClass,
    }
  })

  return <FinanceTimeline items={items} emptyText="No timeline events yet." />
}

export default SettlementTimeline
