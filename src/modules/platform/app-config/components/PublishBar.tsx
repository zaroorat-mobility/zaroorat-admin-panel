import React, { useState } from 'react'
import { RefreshCw, Rocket } from 'lucide-react'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  StatusPill,
  EXECUTIVE_OUTLINE_BTN_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
} from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { useAuthStore } from '@/store/auth.store'
import {
  usePublicAppConfig,
  usePublishAppConfig,
  useResetAppConfig,
} from '../hooks'
import { buildResetThemeBody } from '../services'
import type { AppClient, AppColorScheme } from '../types'

interface PublishBarProps {
  app?: AppClient
  colorScheme?: AppColorScheme
  className?: string
  compact?: boolean
  showReset?: boolean
}

export const PublishBar: React.FC<PublishBarProps> = ({
  app = 'admin',
  colorScheme = 'light',
  className = '',
  compact = false,
  showReset = true,
}) => {
  const { user } = useAuthStore()
  const canWrite = hasPermission(user, 'settings:write')
  const { data } = usePublicAppConfig(app, 'en')
  const publish = usePublishAppConfig()
  const reset = useResetAppConfig()
  const { error } = useToast()
  const [confirmResetOpen, setConfirmResetOpen] = useState(false)
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(null)

  const handleConfirmPublish = () => {
    publish.mutate(undefined, {
      onSuccess: (result) => {
        setConfirmPublishOpen(false)
        setSuccessNotice({
          title: 'Bundle Published',
          message: `App config is now live across connected apps at version ${result.version}.`,
        })
      },
      onError: (err) => {
        setConfirmPublishOpen(false)
        error('Publish failed', err instanceof Error ? err.message : 'Could not publish')
      },
    })
  }

  const handleConfirmReset = () => {
    reset.mutate(buildResetThemeBody(app, colorScheme), {
      onSuccess: () => {
        setConfirmResetOpen(false)
        setSuccessNotice({
          title: 'Theme Reset Complete',
          message: `${app} ${colorScheme} theme has been restored to bundled defaults.`,
        })
      },
      onError: (err) => {
        setConfirmResetOpen(false)
        error('Reset failed', err instanceof Error ? err.message : 'Could not reset theme')
      },
    })
  }

  const actionButtons = (
    <div className="flex flex-wrap items-center gap-2">
      {compact && (
        <StatusPill label={`Bundle v${data?.version ?? '—'}`} tone="indigo" showDot={false} />
      )}
      {showReset && (
        <button
          type="button"
          className={EXECUTIVE_OUTLINE_BTN_CLASS}
          disabled={!canWrite || reset.isPending}
          onClick={() => setConfirmResetOpen(true)}
        >
          <RefreshCw
            className={`w-3.5 h-3.5 text-[#1F2B6D] dark:text-blue-400 ${
              reset.isPending ? 'animate-spin' : ''
            }`}
          />
          <span>{reset.isPending ? 'Resetting...' : 'Reset Theme'}</span>
        </button>
      )}

      <button
        type="button"
        className={EXECUTIVE_PRIMARY_BTN_CLASS}
        disabled={!canWrite || publish.isPending}
        onClick={() => setConfirmPublishOpen(true)}
      >
        <Rocket className="w-3.5 h-3.5" />
        <span>{publish.isPending ? 'Publishing...' : 'Publish Bundle'}</span>
      </button>
    </div>
  )

  return (
    <>
      {compact ? (
        <div className={className}>{actionButtons}</div>
      ) : (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3.5 shadow-sm ${className}`}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#1F2B6D] text-white flex items-center justify-center shrink-0">
              <Rocket className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-xs sm:text-sm font-bold text-[#1F2B6D] dark:text-white">
                  App Config Bundle
                </p>
                <StatusPill label={`v${data?.version ?? '—'}`} tone="indigo" showDot={false} />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Publish bumps the public ETag. Reset restores the selected app/scheme to bundled
                tokens.
              </p>
            </div>
          </div>

          {actionButtons}
        </div>
      )}

      <ConfirmationModal
        isOpen={confirmPublishOpen}
        title="Publish App Config Bundle?"
        description="Publishing updates the live public ETag bundle across Admin, Driver, and Rider apps immediately."
        confirmText="Publish Bundle"
        cancelText="Cancel"
        variant="info"
        loading={publish.isPending}
        onConfirm={handleConfirmPublish}
        onCancel={() => setConfirmPublishOpen(false)}
      />

      <ConfirmationModal
        isOpen={confirmResetOpen}
        title="Reset Theme to Bundled Defaults?"
        description={`This restores custom colors, typography scales, and button tokens for "${app} (${colorScheme})" back to the application's bundled defaults.`}
        confirmText="Reset Theme"
        variant="warning"
        loading={reset.isPending}
        onConfirm={handleConfirmReset}
        onCancel={() => setConfirmResetOpen(false)}
      />

      <SuccessModal
        isOpen={Boolean(successNotice)}
        onClose={() => setSuccessNotice(null)}
        title={successNotice?.title}
        message={successNotice?.message}
        primaryButtonText="Done"
      />
    </>
  )
}
