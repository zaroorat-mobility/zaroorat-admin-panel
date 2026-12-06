import React, { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Car,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Link2,
  Loader2,
  RotateCcw,
  Upload,
} from 'lucide-react'
import { APP_CONFIG } from '@/app/config'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { Alert } from '@/shared/components/ui/Alert'
import { Button } from '@/shared/components/ui/Button'
import { Input } from '@/shared/components/ui/Input'
import { Modal } from '@/shared/components/ui/Modal'
import { useToast } from '@/shared/context/toast'
import { cn } from '@/shared/utils'
import {
  uploadBrandingAssetFile,
  validateBrandingImageFile,
} from '../services/branding-image-upload'
import {
  extractSettingsErrorMessage,
  getHomeRideTileMeta,
  normalizeAdminHomeRideTiles,
} from '../services/general-branding.service'
import type { HomeRideTileKey, HomeRideTileSetting } from '../types'

export interface LinkedFleetTileInfo {
  serviceId: string
  serviceName: string
  imageUrl: string | null
  tierCount: number
  isSingleFleetService: boolean
  summary: string
  onEditInFleet?: () => void
}

export interface HomeRideTilesModalProps {
  isOpen: boolean
  initialTiles: readonly HomeRideTileSetting[]
  focusKey?: HomeRideTileKey | null
  linkedInfoByKey?: Partial<Record<HomeRideTileKey, LinkedFleetTileInfo>>
  isPending?: boolean
  onClose: () => void
  onSubmit: (tiles: HomeRideTileSetting[]) => Promise<void>
}

function resolveModalAssetUrl(rawUrl?: string | null): string {
  const clean = (rawUrl || '').trim()
  if (!clean) return ''
  if (clean.startsWith('http') || clean.startsWith('data:')) return clean
  const apiHost = APP_CONFIG.api.baseUrl.replace(/\/api\/v1\/?$/, '')
  return `${apiHost}${clean.startsWith('/') ? '' : '/'}${clean}`
}

export const HomeRideTilesModal: React.FC<HomeRideTilesModalProps> = ({
  isOpen,
  initialTiles,
  focusKey = null,
  linkedInfoByKey,
  isPending = false,
  onClose,
  onSubmit,
}) => {
  const { success, error } = useToast()
  const [tiles, setTiles] = useState<HomeRideTileSetting[]>(() =>
    normalizeAdminHomeRideTiles(initialTiles),
  )
  const [uploadingKey, setUploadingKey] = useState<HomeRideTileKey | null>(null)
  const [brokenIcons, setBrokenIcons] = useState<Partial<Record<HomeRideTileKey, boolean>>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const wasOpenRef = useRef(false)
  const fileInputsRef = useRef<Partial<Record<HomeRideTileKey, HTMLInputElement | null>>>({})

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current
    wasOpenRef.current = isOpen
    if (!justOpened) return
    setSubmitError(null)
    setBrokenIcons({})
    setTiles(normalizeAdminHomeRideTiles(initialTiles))
  }, [isOpen, initialTiles])

  const updateTile = (key: HomeRideTileKey, patch: Partial<HomeRideTileSetting>) => {
    if (patch.iconUrl !== undefined) {
      setBrokenIcons((prev) => ({ ...prev, [key]: false }))
    }
    setTiles((prev) => prev.map((t) => (t.key === key ? { ...t, ...patch } : t)))
  }

  const handleMove = (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta
    if (nextIndex < 0 || nextIndex >= tiles.length) return
    setTiles((prev) => {
      const next = [...prev]
      const temp = next[index]
      next[index] = next[nextIndex]
      next[nextIndex] = temp
      return next.map((item, i) => ({ ...item, displayOrder: i + 1 }))
    })
  }

  const handleUploadIcon = async (key: HomeRideTileKey, file: File) => {
    const validationErr = validateBrandingImageFile(file)
    if (validationErr) {
      error('Invalid file', validationErr)
      return
    }
    try {
      setUploadingKey(key)
      const readUrl = await uploadBrandingAssetFile(file)
      const meta = getHomeRideTileMeta(key)
      updateTile(key, { iconUrl: readUrl })
      success(
        'Tile Icon Uploaded',
        `${meta.defaultLabel} icon uploaded. Click "Save Changes" to publish.`,
      )
    } catch (err: unknown) {
      error('Upload failed', extractSettingsErrorMessage(err, 'Could not upload tile icon.'))
    } finally {
      setUploadingKey(null)
      const inputEl = fileInputsRef.current[key]
      if (inputEl) inputEl.value = ''
    }
  }

  const handleConfirmSave = async () => {
    setConfirmOpen(false)
    setSubmitError(null)
    try {
      await onSubmit(
        tiles.map((t, idx) => ({
          ...t,
          label: t.label.trim(),
          iconUrl: t.iconUrl.trim(),
          displayOrder: idx + 1,
        })),
      )
    } catch (err: unknown) {
      setSubmitError(extractSettingsErrorMessage(err, 'Could not save Home ride tiles'))
    }
  }

  const handleClose = () => {
    if (!isPending && !uploadingKey) onClose()
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="xl"
        icon={<Car className="w-5 h-5" />}
        title="Edit Home Ride Tiles"
        subtitle="Set custom labels, upload icons, toggle visibility, and reorder the Book a ride grid in the Customer App."
        footer={
          <div className="flex items-center justify-end w-full gap-2.5">
            <Button
              variant="outline"
              size="md"
              onClick={handleClose}
              disabled={isPending || Boolean(uploadingKey)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              loading={isPending}
              disabled={isPending || Boolean(uploadingKey)}
              onClick={() => setConfirmOpen(true)}
              icon={<Check className="w-4 h-4" />}
            >
              Save Changes
            </Button>
          </div>
        }
      >
        <div className="space-y-3 max-h-[64vh] overflow-y-auto pr-1">
          <Alert variant="info" title="Single Source of Truth">
            {linkedInfoByKey
              ? 'Auto & Bike stay synced with Fleet Services automatically. Configure Category Group (Car), Trip Modes (Outstation, Rentals, Scheduled), visibility, and grid order here.'
              : 'Saving here broadcasts updated tile names, icons, visibility, and order immediately to Customer Apps. Leave Auto or Bike blank to inherit from Fleet Management.'}
          </Alert>

          {submitError && (
            <Alert variant="error" title="Save Failed">
              {submitError}
            </Alert>
          )}

          {tiles.map((tile, index) => {
            const meta = getHomeRideTileMeta(tile.key)
            const isUploadingThis = uploadingKey === tile.key
            const isFocused = focusKey === tile.key
            const linkedInfo = linkedInfoByKey?.[tile.key]
            const isFleetSyncedTile = Boolean(linkedInfo?.isSingleFleetService)
            const hasLegacyOverride =
              isFleetSyncedTile && (Boolean(tile.label.trim()) || Boolean(tile.iconUrl.trim()))
            const effectivePreviewUrl = resolveModalAssetUrl(
              tile.iconUrl.trim() || linkedInfo?.imageUrl || '',
            )
            const roleBadgeText = isFleetSyncedTile
              ? 'Synced from Fleet'
              : linkedInfo && linkedInfo.tierCount > 0
                ? `Category Group · ${linkedInfo.tierCount} Tier${linkedInfo.tierCount === 1 ? '' : 's'}`
                : tile.key === 'car'
                  ? 'Category Group'
                  : 'Trip Mode'
            const displayHeading =
              (isFleetSyncedTile && !tile.label.trim() ? linkedInfo?.serviceName : tile.label.trim()) ||
              meta.defaultLabel

            return (
              <div
                key={tile.key}
                className={cn(
                  'rounded-xl border p-3.5 transition-colors space-y-3 bg-white dark:bg-slate-900',
                  isFocused
                    ? 'border-[#1F2B6D] ring-2 ring-[#1F2B6D]/15 dark:border-blue-400'
                    : 'border-slate-200 dark:border-slate-800',
                )}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0 flex-wrap">
                    <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md bg-[#1F2B6D]/10 text-[#1F2B6D] dark:bg-blue-950/60 dark:text-blue-300 text-[11px] font-bold font-mono">
                      #{index + 1}
                    </span>
                    <span className="text-sm font-bold text-[#1F2B6D] dark:text-white">
                      {displayHeading}
                    </span>
                    {linkedInfoByKey && (
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold',
                          isFleetSyncedTile
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : tile.key === 'car'
                              ? 'bg-blue-50 text-[#1F2B6D] dark:bg-blue-950/40 dark:text-blue-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                        )}
                      >
                        {isFleetSyncedTile && <Link2 className="w-2.5 h-2.5" />}
                        {roleBadgeText}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {linkedInfo?.summary || meta.hint}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={index === 0 || isPending}
                      onClick={() => handleMove(index, -1)}
                      aria-label={`Move ${meta.defaultLabel} up`}
                      icon={<ArrowUp className="w-3.5 h-3.5" />}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={index === tiles.length - 1 || isPending}
                      onClick={() => handleMove(index, 1)}
                      aria-label={`Move ${meta.defaultLabel} down`}
                      icon={<ArrowDown className="w-3.5 h-3.5" />}
                    />
                    <Button
                      type="button"
                      variant={tile.enabled ? 'outline' : 'ghost'}
                      size="sm"
                      disabled={isPending}
                      onClick={() => updateTile(tile.key, { enabled: !tile.enabled })}
                      icon={
                        tile.enabled ? (
                          <Eye className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                        )
                      }
                    >
                      {tile.enabled ? 'Visible' : 'Hidden'}
                    </Button>
                  </div>
                </div>

                {isFleetSyncedTile ? (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center overflow-hidden shrink-0">
                        {effectivePreviewUrl && !brokenIcons[tile.key] ? (
                          <img
                            src={effectivePreviewUrl}
                            alt={displayHeading}
                            onError={() => setBrokenIcons((prev) => ({ ...prev, [tile.key]: true }))}
                            className="w-full h-full object-contain p-1"
                          />
                        ) : brokenIcons[tile.key] ? (
                          <AlertCircle
                            className="w-4 h-4 text-amber-600 dark:text-amber-400"
                            aria-label="Stored tile icon unavailable — edit in Fleet Services"
                          />
                        ) : (
                          <ImageIcon className="w-4 h-4 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1F2B6D] dark:text-white truncate">
                          {hasLegacyOverride
                            ? `Using custom Home override (Fleet service: ${linkedInfo?.serviceName})`
                            : `Name & icon managed in Fleet service "${linkedInfo?.serviceName}"`}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {hasLegacyOverride
                            ? 'Reset override to use the Fleet Services name & image as a single source of truth.'
                            : 'Updates made in Fleet Services automatically appear on this Home tile.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {hasLegacyOverride && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => updateTile(tile.key, { label: '', iconUrl: '' })}
                          icon={<RotateCcw className="w-3.5 h-3.5" />}
                          className="text-amber-700 border-amber-300 hover:bg-amber-50 dark:text-amber-300"
                        >
                          Use Fleet Service
                        </Button>
                      )}
                      {linkedInfo?.onEditInFleet && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isPending}
                          onClick={() => {
                            onClose()
                            linkedInfo.onEditInFleet?.()
                          }}
                          icon={<ExternalLink className="w-3.5 h-3.5" />}
                        >
                          Edit in Fleet
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end">
                    <div>
                      <Input
                        name={`home-tile-label-${tile.key}`}
                        label={tile.key === 'car' ? 'Category Group Label' : 'Display Name'}
                        value={tile.label}
                        maxLength={40}
                        disabled={isPending}
                        placeholder={
                          tile.key === 'auto' || tile.key === 'bike'
                            ? `Blank = Fleet Services name (default: ${meta.defaultLabel})`
                            : `Blank = ${meta.defaultLabel}`
                        }
                        onChange={(e) => updateTile(tile.key, { label: e.target.value })}
                      />
                    </div>

                    <div className="flex items-center gap-2.5">
                      <input
                        ref={(el) => {
                          fileInputsRef.current[tile.key] = el
                        }}
                        type="file"
                        accept="image/png,image/jpeg,image/svg+xml,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0]
                          if (file) void handleUploadIcon(tile.key, file)
                        }}
                      />

                      <div className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-[#F9FAFE] dark:bg-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                        {isUploadingThis ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#1F2B6D]" />
                        ) : effectivePreviewUrl && !brokenIcons[tile.key] ? (
                          <img
                            src={effectivePreviewUrl}
                            alt={tile.label || meta.defaultLabel}
                            onError={() => setBrokenIcons((prev) => ({ ...prev, [tile.key]: true }))}
                            className="w-full h-full object-contain p-1"
                          />
                        ) : brokenIcons[tile.key] ? (
                          <AlertCircle
                            className="w-4 h-4 text-amber-600 dark:text-amber-400"
                            aria-label="Stored tile icon unavailable — click Replace Icon to re-upload"
                          />
                        ) : (
                          <ImageIcon className="w-4 h-4 text-slate-400" />
                        )}
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        loading={isUploadingThis}
                        disabled={isPending || Boolean(uploadingKey)}
                        onClick={() => fileInputsRef.current[tile.key]?.click()}
                        icon={<Upload className="w-3.5 h-3.5" />}
                      >
                        {tile.iconUrl ? 'Replace Icon' : 'Upload Icon'}
                      </Button>

                      {tile.iconUrl && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isPending || Boolean(uploadingKey)}
                          onClick={() => updateTile(tile.key, { iconUrl: '' })}
                          icon={<RotateCcw className="w-3.5 h-3.5" />}
                          aria-label={`Reset ${meta.defaultLabel} icon`}
                          className="text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                        >
                          Reset
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          void handleConfirmSave()
        }}
        title="Publish Home Ride Tiles?"
        description="Updating Home ride tiles immediately updates labels, custom icons, order, and visibility in the Customer App."
        confirmText="Save & Publish"
        cancelText="Go Back"
        variant="info"
        loading={isPending}
      />
    </>
  )
}

export default HomeRideTilesModal
