import React, { useMemo, useState } from 'react'
import { ROLE_CATALOG, permissionCategory, roleDisplayName } from '@/infrastructure/permissions'
import type { RbacRole } from '../api'

export interface RoleAccessSummaryProps {
  role: RbacRole | null | undefined
}

const COMPACT_MODULE_LIMIT = 4

export function resolveRoleDescription(role: Pick<RbacRole, 'slug' | 'description'>): string {
  const catalog = ROLE_CATALOG.find((item) => item.slug === role.slug)
  return catalog?.description || role.description || 'Custom staff role configured in Roles & Permissions.'
}

export const RoleAccessSummary: React.FC<RoleAccessSummaryProps> = ({ role }) => {
  const [expanded, setExpanded] = useState(false)

  const modules = useMemo(() => {
    if (!role) return []
    const seen = new Set<string>()
    for (const code of role.permissionCodes) {
      if (code === 'school:read') continue
      seen.add(permissionCategory(code))
    }
    return Array.from(seen)
  }, [role])

  if (!role) return null

  const label = roleDisplayName(role.slug, role.name)
  const description = resolveRoleDescription(role)
  const visibleModules = expanded ? modules : modules.slice(0, COMPACT_MODULE_LIMIT)
  const hiddenCount = Math.max(0, modules.length - COMPACT_MODULE_LIMIT)

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3.5 py-2.5 space-y-2">
      <div className="text-xs text-slate-600 dark:text-slate-300">
        <span className="font-semibold text-[#1F2B6D] dark:text-blue-300">{label}:</span>{' '}
        {description}
      </div>

      {modules.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-0.5">
            Access:
          </span>
          {visibleModules.map((category) => (
            <span
              key={category}
              className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              {category}
            </span>
          ))}
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="text-[11px] font-semibold text-[#1F2B6D] dark:text-blue-400 hover:underline px-1 cursor-pointer"
            >
              {expanded ? 'Show less' : `+${hiddenCount} more`}
            </button>
          )}
        </div>
      ) : (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          No module permissions assigned to this role yet.
        </p>
      )}
    </div>
  )
}

export default RoleAccessSummary
