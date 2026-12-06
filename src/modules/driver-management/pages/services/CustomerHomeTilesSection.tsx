import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Bike,
  Calendar,
  Car,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutGrid,
  MapPin,
  Pencil,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import { Alert } from '@/shared/components/ui/Alert'
import { Button, IconButton } from '@/shared/components/ui/Button'
import { SectionCard, StatusPill } from '@/shared/components/executive'
import { useToast } from '@/shared/context/toast'
import {
  HomeRideTilesModal,
  SettingsError,
  SettingsLoading,
  type LinkedFleetTileInfo,
} from '@/modules/platform/system-settings/components'
import {
  useGeneralSettings,
  useUpdateGeneralSettings,
} from '@/modules/platform/system-settings/hooks'
import {
  buildHomeRideTilesUpdatePayload,
  normalizeAdminHomeRideTiles,
} from '@/modules/platform/system-settings/services/general-branding.service'
import type {
  HomeRideTileKey,
  HomeRideTileSetting,
} from '@/modules/platform/system-settings/types'
import {
  resolveUnifiedHomeTiles,
  type ResolvedAdminHomeTile,
} from './homeTileResolver'
import type { VehicleTypeItem } from './vehicleTypeHelpers'

const TileVectorFallback: React.FC<{ tileKey: HomeRideTileKey; className?: string }> = ({
  tileKey,
  className = 'w-4 h-4 text-[#1F2B6D] dark:text-blue-300',
}) => {
  switch (tileKey) {
    case 'bike':
      return <Bike className={className} />
    case 'outstation':
      return <MapPin className={className} />
    case 'rentals':
      return <Clock className={className} />
    case 'scheduled':
      return <Calendar className={className} />
    case 'auto':
    case 'car':
      return <Car className={className} />
    default:
      return <LayoutGrid className={className} />
  }
}

const HomeTileThumbnail: React.FC<{
  tileKey: HomeRideTileKey
  iconUrl: string
  label: string
  className?: string
}> = ({ tileKey, iconUrl, label, className = 'w-full h-full object-contain p-0.5' }) => {
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    setBroken(false)
  }, [iconUrl])

  if (!iconUrl || broken) {
    return broken ? (
      <AlertCircle
        className="w-4 h-4 text-amber-600 dark:text-amber-400"
        aria-label="Stored icon unavailable"
      />
    ) : (
      <TileVectorFallback tileKey={tileKey} />
    )
  }

  return (
    <img
      src={iconUrl}
      alt={label}
      onError={() => setBroken(true)}
      className={className}
    />
  )
}

export interface CustomerHomeTilesSectionProps {
  fleetServices: readonly VehicleTypeItem[]
  canWriteSettings: boolean
  canEditFleet?: boolean
  onEditFleetService?: (service: VehicleTypeItem) => void
}

export const CustomerHomeTilesSection: React.FC<CustomerHomeTilesSectionProps> = ({
  fleetServices,
  canWriteSettings,
  canEditFleet = false,
  onEditFleetService,
}) => {
  const navigate = useNavigate()
  const toast = useToast()
  const { data, isLoading, isError } = useGeneralSettings()
  const { mutateAsync: saveAsync, isPending } = useUpdateGeneralSettings()

  const [modalOpen, setModalOpen] = useState(false)
  const [focusKey, setFocusKey] = useState<HomeRideTileKey | null>(null)
  const [successNotice, setSuccessNotice] = useState<{ title: string; message: string } | null>(
    null,
  )

  const savedHomeTiles = useMemo(
    () => normalizeAdminHomeRideTiles(data?.homeRideTiles?.value),
    [data?.homeRideTiles?.value],
  )

  const resolvedTiles = useMemo(
    () => resolveUnifiedHomeTiles(savedHomeTiles, fleetServices),
    [savedHomeTiles, fleetServices],
  )

  const linkedInfoByKey = useMemo(() => {
    const map: Partial<Record<HomeRideTileKey, LinkedFleetTileInfo>> = {}
    for (const tile of resolvedTiles) {
      if (tile.role === 'trip_mode') continue
      const primary = tile.primaryFleetService
      map[tile.key] = {
        serviceId: primary?.id ?? '',
        serviceName: primary?.name ?? tile.defaultLabel,
        imageUrl: primary?.imageUrl ?? null,
        tierCount: tile.linkedServices.length,
        isSingleFleetService: tile.isFleetBackedSingle && Boolean(primary),
        summary: tile.subtitle,
        onEditInFleet:
          primary && onEditFleetService ? () => onEditFleetService(primary) : undefined,
      }
    }
    return map
  }, [resolvedTiles, onEditFleetService])

  const editableTileInputs = useMemo<HomeRideTileSetting[]>(
    () =>
      resolvedTiles.map(({ key, label, iconUrl, enabled, displayOrder }) => ({
        key,
        label,
        iconUrl,
        enabled,
        displayOrder,
      })),
    [resolvedTiles],
  )

  const openModalForTile = useCallback((key: HomeRideTileKey | null = null) => {
    setFocusKey(key)
    setModalOpen(true)
  }, [])

  const persistTiles = useCallback(
    async (nextTiles: HomeRideTileSetting[], successTitle?: string, successMsg?: string) => {
      try {
        await saveAsync(buildHomeRideTilesUpdatePayload(nextTiles))
        if (successTitle && successMsg) {
          setSuccessNotice({ title: successTitle, message: successMsg })
        } else {
          toast.success('Home Grid Updated', 'Customer App Book a ride tiles updated.')
        }
      } catch (err: any) {
        toast.error(
          'Update Failed',
          err?.response?.data?.message || err?.message || 'Could not update Home tiles.',
        )
      }
    },
    [saveAsync, toast],
  )

  const handleMove = useCallback(
    (index: number, delta: -1 | 1) => {
      const targetIndex = index + delta
      if (targetIndex < 0 || targetIndex >= editableTileInputs.length) return
      const next = [...editableTileInputs]
      const temp = next[index]
      next[index] = next[targetIndex]
      next[targetIndex] = temp
      void persistTiles(
        next.map((t, idx) => ({ ...t, displayOrder: idx + 1 })),
      )
    },
    [editableTileInputs, persistTiles],
  )

  const handleToggleVisible = useCallback(
    (key: HomeRideTileKey) => {
      const next = editableTileInputs.map((t) =>
        t.key === key ? { ...t, enabled: !t.enabled } : t,
      )
      void persistTiles(next)
    },
    [editableTileInputs, persistTiles],
  )

  const handleResetFleetOverride = useCallback(
    (tile: ResolvedAdminHomeTile) => {
      const next = editableTileInputs.map((t) =>
        t.key === tile.key ? { ...t, label: '', iconUrl: '' } : t,
      )
      void persistTiles(
        next,
        'Synced with Fleet Service',
        `"${tile.primaryFleetService?.name || tile.defaultLabel}" now reads name and artwork directly from Fleet Services.`,
      )
    },
    [editableTileInputs, persistTiles],
  )

  const visiblePreviewTiles = useMemo(
    () => resolvedTiles.filter((t) => t.enabled),
    [resolvedTiles],
  )

  if (isLoading) return <SettingsLoading />
  if (isError || !data) return <SettingsError />

  const columns: DataTableColumn<ResolvedAdminHomeTile>[] = [
    {
      key: 'displayOrder',
      label: '#',
      align: 'left',
      render: (val: number, row) => {
        const idx = resolvedTiles.findIndex((t) => t.key === row.key)
        return (
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-mono font-bold text-[#1F2B6D] dark:text-blue-300">
              #{val}
            </span>
            {canWriteSettings && (
              <div className="flex flex-col" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  disabled={idx <= 0 || isPending}
                  onClick={() => handleMove(idx, -1)}
                  aria-label={`Move ${row.effectiveLabel} up`}
                  className="text-slate-400 hover:text-[#1F2B6D] dark:hover:text-white disabled:opacity-25 cursor-pointer"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={idx >= resolvedTiles.length - 1 || isPending}
                  onClick={() => handleMove(idx, 1)}
                  aria-label={`Move ${row.effectiveLabel} down`}
                  className="text-slate-400 hover:text-[#1F2B6D] dark:hover:text-white disabled:opacity-25 cursor-pointer"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        )
      },
    },
    {
      key: 'key',
      label: 'Home Tile',
      align: 'left',
      render: (_, row) => (
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center overflow-hidden shrink-0">
            <HomeTileThumbnail
              tileKey={row.key}
              iconUrl={row.effectiveIconUrl}
              label={row.effectiveLabel}
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1F2B6D] dark:text-white truncate">
              {row.effectiveLabel}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {row.subtitle}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      label: 'Source Type',
      align: 'center',
      render: (_, row) => (
        <StatusPill
          label={row.roleLabel}
          tone={
            row.hasLegacyFleetOverride
              ? 'amber'
              : row.role === 'fleet_service'
                ? 'emerald'
                : row.role === 'category_group'
                  ? 'blue'
                  : 'slate'
          }
          showDot={false}
        />
      ),
    },
    {
      key: 'enabled',
      label: 'Status',
      align: 'center',
      render: (val: boolean, row) => (
        <button
          type="button"
          disabled={!canWriteSettings || isPending}
          onClick={(e) => {
            e.stopPropagation()
            handleToggleVisible(row.key)
          }}
          title={canWriteSettings ? 'Toggle tile visibility in Customer App' : undefined}
          className="cursor-pointer disabled:cursor-default"
        >
          <StatusPill
            label={val ? 'Visible' : 'Hidden'}
            tone={val ? 'emerald' : 'slate'}
            showDot={false}
          />
        </button>
      ),
    },
    {
      key: 'effectiveLabel',
      label: 'Actions',
      align: 'right',
      render: (_, row) => {
        const linkedService = row.primaryFleetService
        return (
          <div
            className="inline-flex items-center justify-end gap-1.5"
            onClick={(e) => e.stopPropagation()}
          >
            {row.hasLegacyFleetOverride && canWriteSettings && (
              <IconButton
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => handleResetFleetOverride(row)}
                title="Reset custom Home override and sync with Fleet Service"
                aria-label={`Reset ${row.effectiveLabel} override`}
                icon={<RotateCcw className="w-3.5 h-3.5 text-amber-600" />}
              />
            )}

            {row.isFleetBackedSingle && linkedService && onEditFleetService ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canEditFleet}
                onClick={() => onEditFleetService(linkedService)}
                icon={<Pencil className="w-3.5 h-3.5" />}
              >
                Edit Service
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canWriteSettings}
                onClick={() => openModalForTile(row.key)}
                icon={<Pencil className="w-3.5 h-3.5" />}
              >
                Edit Tile
              </Button>
            )}

            {row.relatedRoute && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => navigate(row.relatedRoute!.path)}
                title={`Open ${row.relatedRoute.label}`}
                icon={<ExternalLink className="w-3.5 h-3.5 text-slate-500" />}
              >
                {row.relatedRoute.label}
              </Button>
            )}
          </div>
        )
      },
    },
  ]

  return (
    <>
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-4 items-start">
        <SectionCard
          title='Customer App "Book a ride" Tiles'
          subtitle="Single-source layout, category group icon, and trip modes for the Customer Home 3×2 grid."
          icon={<LayoutGrid className="w-4 h-4" />}
          hideDividers
          className="rounded-2xl"
          bodyClassName="p-0"
          headerRight={
            <div className="flex items-center gap-2">
              <StatusPill
                label={`${visiblePreviewTiles.length} of ${resolvedTiles.length} Visible`}
                tone="blue"
                showDot={false}
              />
              {canWriteSettings && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => openModalForTile(null)}
                  icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                >
                  Configure Grid
                </Button>
              )}
            </div>
          }
        >
          <div className="px-5 pt-3 pb-2">
            <Alert variant="info" title="Unified Fleet & Home Configuration">
              <strong>Auto</strong> &amp; <strong>Bike</strong> pull name and icon directly from Fleet
              Services. <strong>Car</strong> groups Cab tiers (Mini, Economy, Premium, XL), and{' '}
              <strong>Outstation / Rentals / Scheduled</strong> launch booking modes.
            </Alert>
          </div>

          <DataTable
            columns={columns}
            data={resolvedTiles}
            rowIdKey="key"
            hideToolbar
            hidePagination
            compact
            className="border-0 rounded-none shadow-none"
          />
        </SectionCard>

        {/* Sticky Live 3x2 Customer Grid Preview */}
        <div className="xl:sticky xl:top-4">
          <SectionCard
            title="Live Customer Preview"
            subtitle='Home screen "Book a ride" 3×2 grid'
            icon={<Eye className="w-4 h-4" />}
            hideDividers
            className="rounded-2xl"
          >
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#F4F7FC] dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  Book a ride
                </span>
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {visiblePreviewTiles.length} active
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                {visiblePreviewTiles.map((tile) => (
                  <div
                    key={tile.key}
                    className="rounded-xl bg-white dark:bg-slate-800 border border-[#EDF1FA] dark:border-slate-700 p-2 flex flex-col items-center justify-start shadow-xs min-h-[76px]"
                  >
                    <div className="w-full h-9 flex items-center justify-center mb-1">
                      <HomeTileThumbnail
                        tileKey={tile.key}
                        iconUrl={tile.effectiveIconUrl}
                        label={tile.effectiveLabel}
                        className="max-w-full max-h-full object-contain"
                      />
                    </div>
                    <span className="text-[11px] font-semibold text-[#1E2756] dark:text-slate-100 text-center leading-tight line-clamp-1">
                      {tile.effectiveLabel}
                    </span>
                  </div>
                ))}
              </div>

              {resolvedTiles.some((t) => !t.enabled) && (
                <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Hidden:{' '}
                    {resolvedTiles
                      .filter((t) => !t.enabled)
                      .map((t) => t.effectiveLabel)
                      .join(', ')}
                  </span>
                </div>
              )}
            </div>
          </SectionCard>
        </div>
      </div>

      <HomeRideTilesModal
        isOpen={modalOpen}
        initialTiles={editableTileInputs}
        focusKey={focusKey}
        linkedInfoByKey={linkedInfoByKey}
        isPending={isPending}
        onClose={() => {
          setModalOpen(false)
          setFocusKey(null)
        }}
        onSubmit={async (tiles) => {
          await saveAsync(buildHomeRideTilesUpdatePayload(tiles))
          setModalOpen(false)
          setFocusKey(null)
          setSuccessNotice({
            title: 'Home Ride Tiles Published',
            message: 'Customer App grid layout, icons, visibility, and order have been updated.',
          })
        }}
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

export default CustomerHomeTilesSection
