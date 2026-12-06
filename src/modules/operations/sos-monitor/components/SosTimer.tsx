import React, { useEffect, useState } from 'react'

interface SosTimerProps {
  timeRaised: string
  status: 'open' | 'acknowledged' | 'escalated' | 'resolved'
}

export const SosTimer: React.FC<SosTimerProps> = ({ timeRaised, status }) => {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    // If resolved or acknowledged, display fixed elapsed time
    if (status === 'resolved' || status === 'acknowledged') {
      return
    }

    const calculateElapsed = () => {
      const diff = Date.now() - new Date(timeRaised).getTime()
      setElapsed(Math.max(0, Math.floor(diff / 1000)))
    }

    calculateElapsed()
    const timer = setInterval(calculateElapsed, 1000)

    return () => clearInterval(timer)
  }, [timeRaised, status])

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60)
    const remain = secs % 60
    return `${mins.toString().padStart(2, '0')}:${remain.toString().padStart(2, '0')}`
  }

  // Determine warning styles
  const isOverTime = elapsed > 60 && (status === 'open' || status === 'escalated')

  return (
    <span className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full ${
      status === 'resolved'
        ? 'text-slate-500 bg-slate-100 border border-slate-200 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
        : isOverTime
        ? 'text-rose-700 bg-rose-50 border border-rose-200 animate-pulse dark:bg-rose-950/30 dark:border-rose-900 dark:text-rose-400'
        : 'text-amber-700 bg-amber-50 border border-amber-200 dark:bg-amber-950/30 dark:border-amber-900 dark:text-amber-400'
    }`}>
      {formatTime(elapsed)}
    </span>
  )
}

export default SosTimer
