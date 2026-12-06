import React, { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Bell, ChevronDown, Globe, LogOut, Sun, Moon, Menu, Calendar } from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { useThemeStore } from '@/store/theme.store'
import { useAppStore } from '@/store/app.store'
import {
  formatDateRangeDisplay,
  getIstTodayKey,
  useDashboardFilterStore,
} from '@/store/dashboardFilter.store'
import {
  SUPPORTED_LOCALES,
  useTranslation,
  type SupportedLocale,
} from '@/store/i18n.store'
import { AuthService } from '@/modules/auth/services'
import { Breadcrumbs } from './Breadcrumbs'
import { NotificationDrawer, useNotificationSummary } from './NotificationDrawer'
import { roleDisplayName } from '@/infrastructure/permissions'
import { cn } from '@/shared/utils'

export const Header: React.FC = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, clearCredentials } = useAuthStore()
  const { theme, toggleTheme } = useThemeStore()
  const { toggleSidebar } = useAppStore()
  const { t, language, setLanguage } = useTranslation()
  const { preset, startDate, endDate, setPreset, setCustomRange, reset } =
    useDashboardFilterStore()
  const { totalBadgeCount, opsAlerts, refetchAll } = useNotificationSummary()

  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)
  const [draftStart, setDraftStart] = useState(startDate)
  const [draftEnd, setDraftEnd] = useState(endDate)

  const menuRef = useRef<HTMLDivElement>(null)
  const datePickerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setDraftStart(startDate)
    setDraftEnd(endDate)
  }, [startDate, endDate])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node
      if (menuRef.current && !menuRef.current.contains(target)) {
        setShowProfileMenu(false)
      }
      if (datePickerRef.current && !datePickerRef.current.contains(target)) {
        setShowDatePicker(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleLogout = async () => {
    try {
      await AuthService.logout()
    } catch {
      // Session may already be gone; still clear local credentials.
    }
    queryClient.clear()
    clearCredentials()
    navigate('/login')
  }

  const applyCustomDate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draftStart || !draftEnd) return
    setCustomRange(draftStart, draftEnd)
    setShowDatePicker(false)
  }

  const todayKey = getIstTodayKey()
  const dateLabel = formatDateRangeDisplay(startDate, endDate, language)

  return (
    <>
      <header className="h-16 w-full flex items-center justify-between px-4 sm:px-6 bg-surface border-b border-border sticky top-0 z-20 backdrop-blur-sm bg-surface/95">
        {/* Left side info */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={toggleSidebar}
            className="p-1.5 rounded-lg hover:bg-surface-muted text-muted-foreground mr-1 cursor-pointer"
            aria-label="Toggle Sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Breadcrumbs minimal={true} />
        </div>

        {/* Right Side Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Date Range Selector */}
          <div className="relative" ref={datePickerRef}>
            <button
              type="button"
              onClick={() => setShowDatePicker((v) => !v)}
              className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-semibold text-foreground hover:bg-surface-muted transition-colors shadow-2xs cursor-pointer"
              title={t('header.dateRange')}
              aria-expanded={showDatePicker}
              aria-haspopup="dialog"
            >
              <Calendar className="w-4 h-4 text-[#1F2B6D] dark:text-indigo-300 flex-shrink-0" />
              <span className="hidden sm:inline">{dateLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </button>

            {showDatePicker && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white dark:bg-slate-900 rounded-xl shadow-xl border border-slate-200 dark:border-slate-800 p-3.5 z-40">
                <div className="grid grid-cols-3 gap-1.5 mb-3">
                  {(
                    [
                      { id: 'today', label: t('header.today') },
                      { id: '7d', label: t('header.last7Days') },
                      { id: '30d', label: t('header.last30Days') },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setPreset(opt.id)
                        setShowDatePicker(false)
                      }}
                      className={cn(
                        'px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border',
                        preset === opt.id
                          ? 'bg-[#1F2B6D] text-white border-[#1F2B6D]'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700',
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <form onSubmit={applyCustomDate} className="space-y-2.5 border-t border-slate-100 dark:border-slate-800 pt-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t('header.customRange')}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {t('header.from')}
                      <input
                        type="date"
                        value={draftStart}
                        max={todayKey}
                        onChange={(e) => setDraftStart(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                    </label>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {t('header.to')}
                      <input
                        type="date"
                        value={draftEnd}
                        max={todayKey}
                        onChange={(e) => setDraftEnd(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs text-slate-900 dark:text-white"
                      />
                    </label>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        reset()
                        setShowDatePicker(false)
                      }}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {t('header.reset')}
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-[#1F2B6D] text-white text-xs font-semibold hover:bg-[#192359] cursor-pointer"
                    >
                      {t('header.apply')}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>

          {/* Live Status Pill */}
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold shadow-2xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span>{t('header.live')}</span>
          </div>

          {/* Notification Bell */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowNotifications(true)}
              className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-surface-muted text-muted-foreground border border-border transition-colors cursor-pointer relative"
              aria-label={t('header.notifications')}
            >
              <Bell className="w-4 h-4" />
              {totalBadgeCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-rose-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold shadow-xs">
                  {totalBadgeCount > 99 ? '99+' : totalBadgeCount}
                </span>
              )}
            </button>
          </div>

          {/* Theme mode toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className="w-9 h-9 flex items-center justify-center rounded-lg text-muted-foreground border border-border hover:bg-surface-muted transition-colors cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-500" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          {/* Language dropdown (single custom indicator, appearance-none removes native double arrow) */}
          <div className="relative flex items-center border border-border rounded-lg hover:bg-surface-muted transition-colors bg-surface">
            <Globe className="w-4 h-4 text-muted-foreground pointer-events-none ml-2.5 flex-shrink-0" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as SupportedLocale)}
              className="appearance-none bg-transparent text-xs font-semibold outline-none cursor-pointer border-none pl-1.5 pr-6 py-1.5 focus:ring-0 text-foreground"
              aria-label={t('header.language')}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code} className="bg-white dark:bg-slate-900">
                  {loc.label} · {loc.nativeLabel}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground pointer-events-none absolute right-2" />
          </div>

          {/* User Account Dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setShowProfileMenu(!showProfileMenu)}
              className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-lg hover:bg-surface-muted border border-border text-left cursor-pointer"
            >
              <div className="w-7 h-7 rounded-lg bg-[#1F2B6D]/10 dark:bg-indigo-500/20 text-[#1F2B6D] dark:text-indigo-200 font-bold text-xs flex items-center justify-center border border-[#1F2B6D]/20 dark:border-indigo-400/30">
                {user?.name ? user.name.substring(0, 2).toUpperCase() : 'AD'}
              </div>
              <div className="hidden md:flex flex-col justify-center">
                <div className="text-xs font-bold text-foreground leading-tight">
                  {user?.name || t('header.admin')}
                </div>
                <div className="text-[10px] text-muted-foreground font-medium">
                  {user?.role ? roleDisplayName(user.role) : t('header.admin')}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </button>

            {showProfileMenu && (
              <div className="absolute right-0 mt-2 w-48 bg-surface rounded-xl shadow-lg border border-border py-1 z-30 animate-fadeIn">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full px-4 py-2.5 text-left text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 flex items-center gap-2 transition-colors border-none bg-transparent cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  {t('header.signOut')}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <NotificationDrawer
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
        opsAlerts={opsAlerts}
        onRefreshSummary={() => {
          void refetchAll()
        }}
      />
    </>
  )
}
export default Header
