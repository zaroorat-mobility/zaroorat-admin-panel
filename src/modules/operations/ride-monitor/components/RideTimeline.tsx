import React from 'react'
import {
  CheckCircle2,
  Clock,
  DollarSign,
  HelpCircle,
  MapPin,
  User,
  XCircle,
} from 'lucide-react'
import { ExecutiveTimeline, formatStatusLabel, type ExecutiveTimelineItem } from '@/shared/components/executive'
import type { RideTimelineEvent } from '../types'

interface RideTimelineProps {
  timeline: RideTimelineEvent[]
}

const getStageNodeStyle = (stage: string) => {
  switch (stage) {
    case 'REQUESTED':
      return {
        icon: <HelpCircle className="w-4 h-4" />,
        nodeBgClass: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
      }
    case 'DRIVER_ASSIGNED':
      return {
        icon: <User className="w-4 h-4" />,
        nodeBgClass: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
      }
    case 'DRIVER_ARRIVED':
      return {
        icon: <MapPin className="w-4 h-4" />,
        nodeBgClass: 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400',
      }
    case 'OTP_VERIFIED':
    case 'COMPLETED':
      return {
        icon: <CheckCircle2 className="w-4 h-4" />,
        nodeBgClass: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
      }
    case 'PAYMENT_PENDING':
      return {
        icon: <DollarSign className="w-4 h-4" />,
        nodeBgClass: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
      }
    case 'CANCELLED_BY_RIDER':
    case 'CANCELLED_BY_DRIVER':
    case 'NO_DRIVER_FOUND':
      return {
        icon: <XCircle className="w-4 h-4" />,
        nodeBgClass: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
      }
    default:
      return {
        icon: <Clock className="w-4 h-4" />,
        nodeBgClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
      }
  }
}

export const RideTimeline: React.FC<RideTimelineProps> = ({ timeline }) => {
  const sorted = [...timeline].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  )

  const items: ExecutiveTimelineItem[] = sorted.map((event) => {
    const { icon, nodeBgClass } = getStageNodeStyle(event.stage)
    return {
      title: event.stage.replace(/_/g, ' '),
      timestamp: new Date(event.timestamp).toLocaleString('en-IN'),
      actor: event.actorType ? formatStatusLabel(event.actorType) : undefined,
      description: event.description,
      icon,
      nodeBgClass,
    }
  })

  return <ExecutiveTimeline items={items} emptyText="No ride lifecycle events recorded yet." />
}

export default RideTimeline
