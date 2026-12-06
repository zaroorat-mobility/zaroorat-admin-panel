import React, { useEffect, useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Lock, RotateCcw, Save, Layers } from 'lucide-react'
import { Modal } from '@/shared/components/ui/Modal'
import { ConfirmationModal } from '@/shared/components/ConfirmationModal'
import { Button } from '@/shared/components/ui/Button'
import {
  ExecutiveFilterBar,
  ExecutiveFilterSelect,
  ExecutiveSearchInput,
} from '@/shared/components/executive'
import {
  PERMISSION_ACTION_LABELS,
  PERMISSION_CATEGORIES,
  ROLE_CATALOG,
  permissionActionLabel,
  permissionCategory,
  roleDisplayName,
} from '@/infrastructure/permissions'
import { useToast } from '@/shared/context/toast'
import { cn } from '@/shared/utils'
import {
  putRbacRolePermissions,
  type RbacPermission,
  type RbacRole,
} from '../api'

const CATEGORY_ORDER = [...PERMISSION_CATEGORIES.map((item) => item.label), 'Other']

export interface RolePermissionsModalProps {
  isOpen: boolean
  onClose: () => void
  role: RbacRole | null
  assignablePermissions: RbacPermission[]
  onSaved?: (info?: { roleLabel: string; count: number }) => void
}

export const RolePermissionsModal: React.FC<RolePermissionsModalProps> = ({
  isOpen,
  onClose,
  role,
  assignablePermissions,
  onSaved,
}) => {
  const queryClient = useQueryClient()
  const { error: showError } = useToast()

  const [draft, setDraft] = useState<string[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [actionFilter, setActionFilter] = useState('all')
  const [confirmOpen, setConfirmOpen] = useState(false)

  const assignableSet = useMemo(
    () => new Set(assignablePermissions.map((p) => p.code)),
    [assignablePermissions],
  )

  const baselineCodes = useMemo(() => {
    if (!role) return []
    return role.permissionCodes.filter((code) => assignableSet.has(code))
  }, [role, assignableSet])

  const baselineSignature = baselineCodes.join('|')

  useEffect(() => {
    if (isOpen && role) {
      setDraft(baselineCodes)
      setSelectedCategory('all')
      setSearch('')
      setActionFilter('all')
      setConfirmOpen(false)
    }
  }, [isOpen, role?.slug, baselineSignature])

  const deltaStats = useMemo(() => {
    const baseSet = new Set(baselineCodes)
    const draftSet = new Set(draft)
    let added = 0
    let removed = 0
    for (const c of draftSet) {
      if (!baseSet.has(c)) added += 1
    }
    for (const c of baseSet) {
      if (!draftSet.has(c)) removed += 1
    }
    return { added, removed, isDirty: added > 0 || removed > 0 }
  }, [baselineCodes, draft])

  const groupedAll = useMemo(() => {
    const buckets = new Map<string, RbacPermission[]>()
    for (const permission of assignablePermissions) {
      const cat = permissionCategory(permission.code, permission.resource)
      const list = buckets.get(cat) ?? []
      list.push(permission)
      buckets.set(cat, list)
    }
    return CATEGORY_ORDER.filter((label) => buckets.has(label)).map((label) => ({
      label,
      permissions: buckets.get(label) ?? [],
    }))
  }, [assignablePermissions])

  const actionOptions = useMemo(() => {
    const present = Array.from(new Set(assignablePermissions.map((p) => p.action))).filter(Boolean)
    return [
      { value: 'all', label: 'All actions' },
      ...present.map((action) => ({
        value: action,
        label: `${PERMISSION_ACTION_LABELS[action] || permissionActionLabel(action)} (${action})`,
      })),
    ]
  }, [assignablePermissions])

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase()
    return groupedAll
      .filter((group) => selectedCategory === 'all' || group.label === selectedCategory)
      .map((group) => ({
        label: group.label,
        permissions: group.permissions.filter((p) => {
          if (actionFilter !== 'all' && p.action !== actionFilter) return false
          if (!q) return true
          const hay = [
            p.code,
            p.resource,
            p.action,
            permissionActionLabel(p.action),
            p.description,
            group.label,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          return hay.includes(q)
        }),
      }))
      .filter((group) => group.permissions.length > 0)
  }, [groupedAll, selectedCategory, search, actionFilter])

  const saveMutation = useMutation({
    mutationFn: () => putRbacRolePermissions(role!.slug, draft),
    onSuccess: () => {
      setConfirmOpen(false)
      const label = role ? roleDisplayName(role.slug, role.name) : 'Role'
      void queryClient.invalidateQueries({ queryKey: ['rbac', 'roles'] })
      onSaved?.({ roleLabel: label, count: draft.length })
      onClose()
    },
    onError: (err) => {
      setConfirmOpen(false)
      showError(
        'Could not save permissions',
        err instanceof Error ? err.message : 'Request failed',
      )
    },
  })

  if (!role) return null

  const catalogEntry = ROLE_CATALOG.find((item) => item.slug === role.slug)
  const roleLabel = roleDisplayName(role.slug, role.name)
  const roleDesc = catalogEntry?.description || role.description || `Slug: ${role.slug}`
  const isReadOnly = !role.editable

  const toggle = (code: string) => {
    if (isReadOnly) return
    const [resource, action] = code.split(':')
    const readSibling = resource ? `${resource}:read` : ''

    setDraft((current) => {
      if (current.includes(code)) {
        // Removing <resource>:read clears write/verify/execute actions on that resource so
        // the role never gets stuck in an unreachable write-only state.
        if (action === 'read' && resource) {
          return current.filter((item) => item !== code && !item.startsWith(`${resource}:`))
        }
        return current.filter((item) => item !== code)
      }

      const next = [...current, code]
      if (action && action !== 'read' && readSibling && assignableSet.has(readSibling) && !next.includes(readSibling)) {
        next.push(readSibling)
      }
      return next
    })
  }

  const toggleGroup = (permissions: RbacPermission[]) => {
    if (isReadOnly) return
    const codes = permissions.map((permission) => permission.code)
    const allOn = codes.every((code) => draft.includes(code))
    setDraft((current) =>
      allOn ? current.filter((code) => !codes.includes(code)) : [...new Set([...current, ...codes])],
    )
  }

  const handleClose = () => {
    if (!saveMutation.isPending && !confirmOpen) {
      onClose()
    }
  }

  const hasFilters = Boolean(search.trim() || actionFilter !== 'all')

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        size="2xl"
        className="max-w-5xl"
        icon={isReadOnly ? <Lock className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
        title={
          isReadOnly ? `${roleLabel} — View Permissions` : `${roleLabel} — Module Permissions`
        }
        subtitle={`${role.slug} · ${roleDesc}`}
        footer={
          <div className="w-full flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-[#1F2B6D] dark:text-blue-400">
                {draft.length} / {assignablePermissions.length} scopes active
              </span>
              {deltaStats.isDirty && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#1F2B6D]/[0.08] text-[#1F2B6D] dark:bg-blue-500/15 dark:text-blue-400">
                  {deltaStats.added > 0 ? `+${deltaStats.added}` : ''}
                  {deltaStats.added > 0 && deltaStats.removed > 0 ? ' / ' : ''}
                  {deltaStats.removed > 0 ? `-${deltaStats.removed}` : ''} pending
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {!isReadOnly && deltaStats.isDirty && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => setDraft(baselineCodes)}
                  disabled={saveMutation.isPending}
                >
                  Reset
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={saveMutation.isPending}
              >
                {isReadOnly ? 'Close' : 'Cancel'}
              </Button>
              {!isReadOnly && (
                <Button
                  type="button"
                  variant="primary"
                  icon={<Save className="w-4 h-4" />}
                  loading={saveMutation.isPending}
                  disabled={!deltaStats.isDirty || saveMutation.isPending}
                  onClick={() => setConfirmOpen(true)}
                >
                  Save Grants
                </Button>
              )}
            </div>
          </div>
        }
      >
        <div className="space-y-4 text-left">
          {isReadOnly && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
              <Lock className="w-4 h-4 text-[#1F2B6D] dark:text-blue-400 shrink-0" />
              <span>
                This system role is locked by policy. Create a custom role to delegate a custom
                subset of module access.
              </span>
            </div>
          )}

          <ExecutiveFilterBar
            hasActiveFilters={hasFilters}
            onReset={() => {
              setSearch('')
              setActionFilter('all')
            }}
            className="p-3 sm:px-4"
          >
            <ExecutiveSearchInput
              label="Search Permissions"
              value={search}
              onChange={setSearch}
              placeholder="Filter by code, resource, module, or description..."
              className="lg:col-span-7"
            />
            <ExecutiveFilterSelect
              label="Action Scope"
              value={actionFilter}
              onChange={setActionFilter}
              options={actionOptions}
              className="lg:col-span-5"
            />
          </ExecutiveFilterBar>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Module Navigation */}
            <div className="lg:col-span-4 space-y-1.5 bg-slate-50/70 dark:bg-slate-900/40 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 max-h-[420px] overflow-y-auto">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={cn(
                  'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer',
                  selectedCategory === 'all'
                    ? 'bg-[#1F2B6D] text-white shadow-2xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800',
                )}
              >
                <span className="flex items-center gap-2 truncate">
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>All Modules</span>
                </span>
                <span
                  className={cn(
                    'text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0',
                    selectedCategory === 'all'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#1F2B6D]/[0.08] text-[#1F2B6D] dark:bg-slate-800 dark:text-blue-400',
                  )}
                >
                  {draft.length}/{assignablePermissions.length}
                </span>
              </button>

              {groupedAll.map((group) => {
                const grantedCount = group.permissions.filter((p) =>
                  draft.includes(p.code),
                ).length
                const active = selectedCategory === group.label
                return (
                  <button
                    key={group.label}
                    type="button"
                    onClick={() => setSelectedCategory(group.label)}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer text-left',
                      active
                        ? 'bg-[#1F2B6D] text-white shadow-2xs'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800',
                    )}
                  >
                    <span className="truncate">{group.label}</span>
                    <span
                      className={cn(
                        'text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0',
                        active
                          ? 'bg-white/20 text-white'
                          : grantedCount > 0
                            ? 'bg-[#1F2B6D]/[0.08] text-[#1F2B6D] dark:bg-slate-800 dark:text-blue-400'
                            : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500',
                      )}
                    >
                      {grantedCount}/{group.permissions.length}
                    </span>
                  </button>
                )
              })}
            </div>

            {/* Right Module Permission Matrix */}
            <div className="lg:col-span-8 space-y-5 max-h-[420px] overflow-y-auto pr-1">
              {filteredGroups.length === 0 ? (
                <div className="py-12 px-4 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/30">
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    No permissions match your filters
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Try clearing the search query or action filter.
                  </p>
                </div>
              ) : (
                filteredGroups.map((group) => {
                  const allOn = group.permissions.every((p) => draft.includes(p.code))
                  const grantedInGroup = group.permissions.filter((p) =>
                    draft.includes(p.code),
                  ).length
                  return (
                    <section
                      key={group.label}
                      className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/50 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-blue-400 truncate">
                            {group.label}
                          </h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#1F2B6D]/[0.07] text-[#1F2B6D] dark:bg-slate-800 dark:text-blue-400 shrink-0">
                            {grantedInGroup}/{group.permissions.length}
                          </span>
                        </div>
                        {!isReadOnly && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleGroup(group.permissions)}
                            className="h-7 px-2 text-xs text-[#1F2B6D] dark:text-blue-400"
                          >
                            {allOn ? 'Clear all' : 'Grant all'}
                          </Button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {group.permissions.map((permission) => {
                          const checked = draft.includes(permission.code)
                          return (
                            <label
                              key={permission.code}
                              className={cn(
                                'flex items-start gap-2.5 rounded-xl border p-3 text-xs transition-colors',
                                isReadOnly
                                  ? 'opacity-80 cursor-default'
                                  : 'cursor-pointer hover:border-[#1F2B6D]/40',
                                checked
                                  ? 'bg-[#1F2B6D]/[0.05] dark:bg-blue-500/10 border-[#1F2B6D]/30 dark:border-blue-500/30'
                                  : 'bg-slate-50/60 dark:bg-slate-900/40 border-slate-200/80 dark:border-slate-800',
                              )}
                            >
                              <input
                                type="checkbox"
                                className="mt-0.5 accent-[#1F2B6D]"
                                checked={checked}
                                onChange={() => toggle(permission.code)}
                                disabled={isReadOnly}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-2">
                                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {permission.code}
                                  </span>
                                  <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#1F2B6D]/[0.07] text-[#1F2B6D] dark:bg-slate-800 dark:text-blue-400 shrink-0">
                                    {permissionActionLabel(permission.action)}
                                  </span>
                                </span>
                                {permission.description && (
                                  <span className="text-slate-500 dark:text-slate-400 block mt-1 leading-snug">
                                    {permission.description}
                                  </span>
                                )}
                              </span>
                            </label>
                          )
                        })}
                      </div>
                    </section>
                  )
                })
              )}
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmationModal
        isOpen={confirmOpen}
        title="Save Role Permission Grants"
        description="Updated module capabilities apply on the next API request for all staff assigned to this role."
        itemName={`${roleLabel} (${draft.length} grants)`}
        confirmText="Save Grants"
        variant="warning"
        loading={saveMutation.isPending}
        onConfirm={() => saveMutation.mutate()}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}

export default RolePermissionsModal
