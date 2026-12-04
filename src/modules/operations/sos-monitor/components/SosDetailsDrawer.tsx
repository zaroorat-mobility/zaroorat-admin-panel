import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertOctagon, Car, CheckCircle, MapPin, Shield, User } from 'lucide-react'
import {
  DetailsModal,
  SpecList,
  SpecRow,
  EXECUTIVE_INPUT_CLASS,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  formatStatusLabel,
  type DetailsBadge,
} from '@/shared/components/executive'
import { useAcknowledgeSOS, useResolveSOS } from '../../hooks'
import type { SOSAlert, SosResolutionType } from '../types'
import { SosTimer } from './SosTimer'

interface SosDetailsDrawerProps {
  alert: SOSAlert
  onClose: () => void
}

export const SosDetailsDrawer: React.FC<SosDetailsDrawerProps> = ({ alert, onClose }) => {
  const navigate = useNavigate()

  const [ackNotes, setAckNotes] = useState('')
  const [resolveType, setResolveType] = useState<SosResolutionType>('False Alarm')
  const [resolveNotes, setResolveNotes] = useState('')

  const { mutate: acknowledge, isPending: isAcking } = useAcknowledgeSOS()
  const { mutate: resolve, isPending: isResolving } = useResolveSOS()

  const handleAcknowledge = (e: React.FormEvent) => {
    e.preventDefault()
    if (!ackNotes.trim()) return
    acknowledge(
      { id: alert.id, notes: ackNotes.trim() },
      {
        onSuccess: () => {
          setAckNotes('')
          onClose()
        },
      },
    )
  }

  const handleResolve = (e: React.FormEvent) => {
    e.preventDefault()
    if (!resolveNotes.trim()) return
    resolve(
      { id: alert.id, resolutionType: resolveType, notes: resolveNotes.trim() },
      {
        onSuccess: () => {
          setResolveNotes('')
          onClose()
        },
      },
    )
  }

  const statusTone: DetailsBadge['tone'] =
    alert.status === 'resolved'
      ? 'emerald'
      : alert.status === 'acknowledged'
        ? 'amber'
        : 'rose'

  return (
    <DetailsModal
      isOpen={Boolean(alert)}
      onClose={onClose}
      badge={<AlertOctagon className="w-4 h-4" />}
      title={`SOS Incident · #${alert.id}`}
      subtitle="Incident telemetry, participant details, escalation, and resolution workflow."
      statusBadges={[
        { label: formatStatusLabel(alert.status), tone: statusTone },
        {
          label: formatStatusLabel(alert.priority),
          tone: alert.priority === 'critical' ? 'rose' : 'amber',
        },
      ]}
      footerActions={
        <button
          type="button"
          onClick={() => {
            onClose()
            navigate(`/operations/ride-monitor/${alert.rideId}`)
          }}
          className={EXECUTIVE_OUTLINE_BTN_CLASS}
        >
          Open Ride #{alert.rideId}
        </button>
      }
    >
      <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl text-xs">
        <span className="font-bold uppercase tracking-wider text-slate-500">Elapsed Duration</span>
        <SosTimer timeRaised={alert.timeRaised} status={alert.status} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <SpecList>
          <SpecRow
            icon={<MapPin className="w-4 h-4 text-rose-500" />}
            label="Location"
            value={alert.location}
          />
          <SpecRow
            label="Raised At"
            value={new Date(alert.timeRaised).toLocaleTimeString('en-IN')}
            valueClassName="font-mono"
          />
          <SpecRow
            label="Ride Reference"
            value={`#${alert.rideId}`}
            valueClassName="font-mono"
          />
        </SpecList>

        <SpecList>
          <SpecRow
            icon={<User className="w-4 h-4" />}
            label="Rider"
            value={
              <button
                type="button"
                onClick={() => {
                  onClose()
                  navigate(`/riders/${alert.riderId}`)
                }}
                className="text-[#1F2B6D] dark:text-blue-400 hover:underline font-semibold cursor-pointer"
              >
                {alert.riderName}
              </button>
            }
          />
          <SpecRow
            icon={<Car className="w-4 h-4" />}
            label="Driver Partner"
            value={
              alert.driverId ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    navigate(`/driver-management/drivers/${alert.driverId}`)
                  }}
                  className="text-[#1F2B6D] dark:text-blue-400 hover:underline font-semibold cursor-pointer"
                >
                  {alert.driverName}
                </button>
              ) : (
                <span>{alert.driverName}</span>
              )
            }
          />
          {alert.vehiclePlate && (
            <SpecRow
              label="Vehicle Plate"
              value={alert.vehiclePlate}
              valueClassName="font-mono uppercase"
            />
          )}
        </SpecList>
      </div>

      {alert.acknowledgedBy && (
        <div className="p-3.5 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-xl space-y-1 text-xs">
          <p className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
            <Shield className="h-3.5 w-3.5" />
            <span>Operator Acknowledgement Log</span>
          </p>
          <p className="text-[11px] text-slate-500 font-mono">
            {alert.acknowledgedBy} ·{' '}
            {alert.acknowledgedAt ? new Date(alert.acknowledgedAt).toLocaleTimeString('en-IN') : ''}
          </p>
          {alert.acknowledgementNotes && (
            <p className="text-xs text-slate-700 dark:text-slate-300">
              {alert.acknowledgementNotes}
            </p>
          )}
        </div>
      )}

      {alert.resolvedBy && (
        <div className="p-3.5 bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 rounded-xl space-y-1 text-xs">
          <p className="font-bold flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
            <CheckCircle className="h-3.5 w-3.5" />
            <span>Resolution ({alert.resolutionType})</span>
          </p>
          <p className="text-[11px] text-slate-500 font-mono">
            {alert.resolvedBy} ·{' '}
            {alert.resolvedAt ? new Date(alert.resolvedAt).toLocaleTimeString('en-IN') : ''}
          </p>
          {alert.resolutionNotes && (
            <p className="text-xs text-slate-700 dark:text-slate-300">{alert.resolutionNotes}</p>
          )}
        </div>
      )}

      {alert.status === 'open' || alert.status === 'escalated' ? (
        <form onSubmit={handleAcknowledge} className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
          <div>
            <h4 className="font-bold text-[#1F2B6D] dark:text-white">Acknowledge Alert Event</h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Document your initial response notes before claiming the alert.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              required
              placeholder="Initiating passenger call sequence..."
              value={ackNotes}
              onChange={(e) => setAckNotes(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} flex-1`}
            />
            <button type="submit" disabled={isAcking} className={EXECUTIVE_PRIMARY_BTN_CLASS}>
              {isAcking ? 'Saving…' : 'Acknowledge'}
            </button>
          </div>
        </form>
      ) : alert.status === 'acknowledged' ? (
        <form onSubmit={handleResolve} className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
          <div>
            <h4 className="font-bold text-[#1F2B6D] dark:text-white">Resolve Incident Ticket</h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Record resolution category and final verification summary.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={resolveType}
              onChange={(e) => setResolveType(e.target.value as SosResolutionType)}
              className={EXECUTIVE_INPUT_CLASS}
            >
              <option value="False Alarm">False Alarm</option>
              <option value="Customer Safe">Customer Safe</option>
              <option value="Driver Safe">Driver Safe</option>
              <option value="Emergency Services Contacted">Emergency Services Contacted</option>
              <option value="Unable To Reach Customer">Unable To Reach Customer</option>
              <option value="Other">Other</option>
            </select>
            <input
              type="text"
              required
              placeholder="Summary notes..."
              value={resolveNotes}
              onChange={(e) => setResolveNotes(e.target.value)}
              className={`${EXECUTIVE_INPUT_CLASS} sm:col-span-2`}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isResolving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-50"
            >
              {isResolving ? 'Saving…' : 'Resolve Alert'}
            </button>
          </div>
        </form>
      ) : null}
    </DetailsModal>
  )
}

export default SosDetailsDrawer
