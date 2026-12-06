import React from 'react'
import { AlertCircle, CheckCircle2, Clock, User } from 'lucide-react'
import { ExecutiveTimeline, type ExecutiveTimelineItem } from '@/shared/components/executive'
import type { ComplaintTimelineEvent } from '../types'

interface ComplaintTimelineProps {
  timeline: ComplaintTimelineEvent[]
}

const getTimelineNodeStyle = (action: string) => {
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
    icon: <Clock className="w-4 h-4" />,
    nodeBgClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  }
}

export const ComplaintTimeline: React.FC<ComplaintTimelineProps> = ({ timeline }) => {
  const sorted = [...timeline].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  )

  const items: ExecutiveTimelineItem[] = sorted.map((event) => {
    const { icon, nodeBgClass } = getTimelineNodeStyle(event.action)
    return {
      title: event.action,
      timestamp: new Date(event.timestamp).toLocaleString('en-IN'),
      actor: event.actor,
      description: event.notes,
      icon,
      nodeBgClass,
    }
  })

  return <ExecutiveTimeline items={items} emptyText="No ticket lifecycle events recorded yet." />
}

export default ComplaintTimeline
