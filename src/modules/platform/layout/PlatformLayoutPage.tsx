import React, { useMemo, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import {
  ExecutivePageHeader,
  PillTabs,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  type ExecutiveTabItem,
} from '@/shared/components/executive'
import { hasPermission } from '@/infrastructure/permissions'
import { useAuthStore } from '@/store/auth.store'
import {
  getActivePlatformNavItem,
  getActivePlatformSection,
  getPlatformPageMeta,
  shouldShowSectionNav,
} from '../platform-nav'
import { PlatformPageActionsProvider } from './platform-page-context'

export const PlatformLayoutPage: React.FC = () => {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const [pageActions, setPageActions] = useState<React.ReactNode>(null)

  const activeSection = useMemo(() => getActivePlatformSection(pathname), [pathname])

  const visibleItems = useMemo(() => {
    if (!activeSection) return []
    return activeSection.items.filter((item) => hasPermission(user, item.permission))
  }, [activeSection, user])

  const showNav = activeSection ? shouldShowSectionNav(activeSection, visibleItems.length) : false

  const activeItem = useMemo(
    () => getActivePlatformNavItem(pathname, activeSection),
    [pathname, activeSection],
  )

  const { title, description } = useMemo(
    () => getPlatformPageMeta(pathname, activeSection, showNav),
    [pathname, activeSection, showNav],
  )

  const navTabs: ExecutiveTabItem[] = useMemo(
    () =>
      visibleItems.map((item) => ({
        id: item.to,
        label: item.label,
        icon: item.icon,
      })),
    [visibleItems],
  )

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title={title}
        description={description}
        actions={pageActions}
      />

      {showNav && navTabs.length > 0 && (
        <PillTabs
          tabs={navTabs}
          activeTab={activeItem?.to ?? pathname}
          onChange={(to) => navigate(to)}
        />
      )}

      <div className="w-full min-w-0">
        <PlatformPageActionsProvider setActions={setPageActions}>
          <Outlet />
        </PlatformPageActionsProvider>
      </div>
    </PageWrapper>
  )
}

export default PlatformLayoutPage
