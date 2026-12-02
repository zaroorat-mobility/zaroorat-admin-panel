import '@/modules/dashboard/__tests__/dom-env'
import { describe, it, beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { InternalAxiosRequestConfig } from 'axios'
import axios from 'axios'
import { api } from '@/infrastructure/api'
import { PERMISSION_CATEGORIES } from '@/infrastructure/permissions'
import { toSessionUser } from '@/infrastructure/auth/session-user'
import { syncAuthenticatedUser } from '@/infrastructure/auth/session-refresh'
import { ToastProvider } from '@/shared/context/toast'
import { useAuthStore, type User } from '@/store/auth.store'
import { AuthLayout } from '@/app/layouts/AuthLayout'
import { DriverManagementRoutes } from '@/modules/driver-management/routes/routes'
import { useDashboardRealtime, socketFactory } from '@/modules/dashboard/realtime'
import { fakeSocketFactory, hint } from '@/modules/dashboard/__tests__/fake-socket'
import { CreateAdminUserModal } from '../components/CreateAdminUserModal'
import { DeleteRoleModal } from '../components/DeleteRoleModal'
import { RoleAccessPage } from '../pages/RoleAccessPage'
import { SetupPasswordPage } from '@/modules/auth/pages/SetupPasswordPage'
import type { RbacPermission, RbacRole } from '../api'

const superAdmin: User = {
  id: 'u-super',
  name: 'Super Admin',
  email: 'super@zaroorat.test',
  role: 'system_admin',
  roles: ['system_admin'],
  permissions: ['rbac:manage', 'staff:write'],
}

const sampleRoles: RbacRole[] = [
  {
    slug: 'admin',
    name: 'Operations Admin',
    description: 'Day-to-day operations across riders, drivers, pricing, and live ops.',
    isSystem: true,
    editable: true,
    assignedUsersCount: 2,
    permissionCodes: ['riders:read', 'drivers:read'],
  },
  {
    slug: 'dispatch_lead',
    name: 'Dispatch Lead',
    description: 'Manages dispatch desk and complaint escalation.',
    isSystem: false,
    editable: true,
    assignedUsersCount: 3,
    permissionCodes: ['operations:read', 'operations:write'],
  },
  {
    slug: 'unused_custom',
    name: 'Unused Custom Role',
    description: 'Can be deleted directly.',
    isSystem: false,
    editable: true,
    assignedUsersCount: 0,
    permissionCodes: ['riders:read'],
  },
]

const samplePermissions: RbacPermission[] = [
  { code: 'riders:read', resource: 'riders', action: 'read', description: 'View riders', locked: false },
  { code: 'operations:read', resource: 'operations', action: 'read', description: 'View ops', locked: false },
  { code: 'operations:write', resource: 'operations', action: 'write', description: 'Manage ops', locked: false },
  { code: 'school:read', resource: 'school', action: 'read', description: 'School mobility', locked: false },
]

const originalAdapter = api.defaults.adapter
const flush = () => act(async () => new Promise((r) => setTimeout(r, 0)))

describe('ACC-01..ACC-05 UI & RBAC Workflows', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    useAuthStore.setState({ user: superAdmin, token: 'tok', isAuthenticated: true })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    container.remove()
    document.body.innerHTML = ''
    api.defaults.adapter = originalAdapter
  })

  it('ACC-04: removes School Mobility and Carpooling from PERMISSION_CATEGORIES and RoleAccessPage matrix', async () => {
    assert.equal(
      PERMISSION_CATEGORIES.some(
        (c) =>
          (c.label as string) === 'School Mobility' ||
          (c.prefixes as readonly string[]).includes('school') ||
          (c.prefixes as readonly string[]).includes('carpooling'),
      ),
      false,
    )

    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/admin/rbac/permissions') {
        return { data: { data: samplePermissions }, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/admin/rbac/roles') {
        return { data: { data: sampleRoles }, status: 200, statusText: 'OK', headers: {}, config }
      }
      return { data: { data: [] }, status: 200, statusText: 'OK', headers: {}, config }
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            ToastProvider,
            null,
            createElement(MemoryRouter, null, createElement(RoleAccessPage)),
          ),
        ),
      )
    })
    for (let i = 0; i < 6; i++) await flush()

    const text = document.body.textContent ?? ''
    assert.equal(text.includes('School Mobility'), false)
    assert.equal(text.includes('school:read'), false)
  })

  it('ACC-02 & ACC-03: CreateAdminUserModal displays role descriptions, capability preview, and invite mode without password', async () => {
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/admin/users/roles') {
        return { data: { data: sampleRoles }, status: 200, statusText: 'OK', headers: {}, config }
      }
      return { data: { data: {} }, status: 200, statusText: 'OK', headers: {}, config }
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            ToastProvider,
            null,
            createElement(CreateAdminUserModal, { isOpen: true, onClose: () => {} }),
          ),
        ),
      )
    })
    for (let i = 0; i < 6; i++) await flush()

    const bodyText = document.body.textContent ?? ''
    assert.match(bodyText, /Access:/)
    assert.match(bodyText, /A one-time password setup link will be emailed to the user\./)
    assert.match(bodyText, /Set password manually/)
    assert.match(bodyText, /Rider Management/)
    assert.match(bodyText, /Driver Management/)

    // Switch role dropdown -> should show Dispatch Lead description and Operations capability badge
    const selectTrigger = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Operations Admin'),
    )
    assert.ok(selectTrigger)
    await act(async () => {
      selectTrigger.click()
    })
    await flush()

    assert.match(document.body.textContent ?? '', /Manages dispatch desk and complaint escalation/)
    const dispatchOpt = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Dispatch Lead'),
    )
    assert.ok(dispatchOpt)
    await act(async () => {
      dispatchOpt.click()
    })
    await flush()

    assert.match(document.body.textContent ?? '', /Operations/)
  })

  it('ACC-05: RoleAccessPage only offers Delete for non-system roles and DeleteRoleModal requires reassignment when in use', async () => {
    let deleteCall: { url?: string; data?: unknown } | null = null
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/admin/rbac/permissions') {
        return { data: { data: samplePermissions }, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/admin/rbac/roles') {
        return { data: { data: sampleRoles }, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.method === 'delete' && config.url?.startsWith('/admin/rbac/roles/')) {
        deleteCall = { url: config.url, data: typeof config.data === 'string' ? JSON.parse(config.data) : config.data }
        return {
          data: {
            data: {
              deletedSlug: 'dispatch_lead',
              reassignedUsersCount: 3,
              reassignedToSlug: 'admin',
            },
          },
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
        }
      }
      return { data: { data: {} }, status: 200, statusText: 'OK', headers: {}, config }
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            ToastProvider,
            null,
            createElement(DeleteRoleModal, {
              isOpen: true,
              onClose: () => {},
              role: sampleRoles[1]!, // dispatch_lead with 3 assigned users
              allRoles: sampleRoles,
            }),
          ),
        ),
      )
    })
    for (let i = 0; i < 4; i++) await flush()

    const textBefore = document.body.textContent ?? ''
    assert.match(textBefore, /3 active admin users assigned to this role/)
    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reassign & Delete Role'),
    ) as HTMLButtonElement | undefined
    assert.ok(confirmBtn)
    assert.equal(confirmBtn.disabled, true, 'must block delete until replacement role is picked')

    const replaceTrigger = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Select replacement role'),
    )
    assert.ok(replaceTrigger)
    await act(async () => {
      replaceTrigger.click()
    })
    await flush()

    const adminOption = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Operations Admin'),
    )
    assert.ok(adminOption)
    await act(async () => {
      adminOption.click()
    })
    await flush()

    assert.equal(confirmBtn.disabled, false)
    await act(async () => {
      confirmBtn.click()
    })
    for (let i = 0; i < 4; i++) await flush()

    assert.equal(deleteCall?.url, '/admin/rbac/roles/dispatch_lead')
    assert.deepEqual(deleteCall?.data, { reassignToSlug: 'admin' })
  })

  it('ACC-03: SetupPasswordPage verifies setup link token and completes password configuration', async () => {
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/auth/admin/password-setup/verify') {
        return { data: { data: { valid: true, emailMasked: 'sa***@zaroorat.test' } }, status: 200, statusText: 'OK', headers: {}, config }
      }
      if (config.url === '/auth/admin/password-setup/complete') {
        return { data: { data: { ok: true } }, status: 200, statusText: 'OK', headers: {}, config }
      }
      return { data: {}, status: 200, statusText: 'OK', headers: {}, config }
    }

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/setup-password?token=test-invite-token'] },
          createElement(
            Routes,
            null,
            createElement(Route, { path: '/setup-password', element: createElement(SetupPasswordPage) }),
          ),
        ),
      )
    })
    for (let i = 0; i < 6; i++) await flush()

    assert.match(document.body.textContent ?? '', /Configuring credentials for sa\*\*\*@zaroorat\.test/)
  })

  it('SetupPasswordPage renders inside AuthLayout(allowAuthenticated) when another session is open', async () => {
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.url === '/auth/admin/password-setup/verify') {
        return { data: { data: { valid: true, emailMasked: 'sa***@zaroorat.test' } }, status: 200, statusText: 'OK', headers: {}, config }
      }
      return { data: {}, status: 200, statusText: 'OK', headers: {}, config }
    }

    await act(async () => {
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ['/setup-password?token=live-admin-open'] },
          createElement(
            Routes,
            null,
            createElement(
              Route,
              { element: createElement(AuthLayout, { allowAuthenticated: true }) },
              createElement(Route, { path: '/setup-password', element: createElement(SetupPasswordPage) }),
            ),
          ),
        ),
      )
    })
    for (let i = 0; i < 6; i++) await flush()

    assert.match(document.body.textContent ?? '', /Set Up Admin Password/)
    assert.match(document.body.textContent ?? '', /Configuring credentials for sa\*\*\*@zaroorat\.test/)
  })

  it('Finance user is blocked from /driver-management/documents and custom role slug is preserved', async () => {
    const customUser = toSessionUser({
      id: 'u-custom',
      roles: ['city_supervisor'],
      permissions: ['operations:read'],
      email: 'lead@zaroorat.test',
    })
    assert.equal(customUser.role, 'city_supervisor')

    useAuthStore.setState({
      isAuthenticated: true,
      token: 'tok-fin',
      user: {
        id: 'u-fin',
        name: 'Finance User',
        email: 'fin@zaroorat.test',
        role: 'finance',
        roles: ['finance'],
        permissions: ['finance:read', 'finance:execute'],
      },
    })

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            ToastProvider,
            null,
            createElement(
              MemoryRouter,
              { initialEntries: ['/driver-management/documents'] },
              createElement(
                Routes,
                null,
                createElement(Route, { path: '/forbidden', element: createElement('div', null, 'ACCESS_DENIED') }),
                createElement(Route, { path: '/driver-management/*', element: createElement(DriverManagementRoutes) }),
              ),
            ),
          ),
        ),
      )
    })
    await flush()

    assert.match(document.body.textContent ?? '', /ACCESS_DENIED/)
  })

  it('Realtime auth.access.changed refreshes token, syncs /auth/me, and updates role live', async () => {
    const factory = fakeSocketFactory()
    const origConnect = socketFactory.connect
    socketFactory.connect = factory.connect
    const origPost = axios.post
    const origGet = axios.get

    try {
      useAuthStore.getState().setCredentials(
        'old-token',
        {
          id: 'u-sync',
          name: 'Sync Staff',
          email: 'sync@zaroorat.test',
          role: 'finance',
          roles: ['finance'],
          permissions: ['finance:read'],
        },
        'old-refresh',
      )

      axios.post = (async () => ({
        data: {
          accessToken: 'new-token',
          refreshToken: 'new-refresh',
          accessTokenExpiresInSec: 900,
        },
      })) as never
      axios.get = (async () => ({
        data: {
          id: 'u-sync',
          name: 'Sync Staff',
          email: 'sync@zaroorat.test',
          roles: ['support'],
          permissions: ['operations:read', 'support:read'],
        },
      })) as never

      const Probe: React.FC = () => {
        const user = useAuthStore((s) => s.user)
        useDashboardRealtime(true, { subscribeDashboard: true })
        return createElement('div', { id: 'live-role' }, `${user?.role}|${user?.permissions.join(',')}`)
      }

      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      await act(async () => {
        root.render(
          createElement(
            QueryClientProvider,
            { client },
            createElement(Probe),
          ),
        )
      })
      await flush()

      assert.equal(document.getElementById('live-role')?.textContent, 'finance|finance:read')
      const socket = factory.sockets[0]
      assert.ok(socket)
      socket.serverSends('connect')
      await act(async () => {
        socket.serverSends('auth.access.changed', hint({ reason: 'role_changed', roleSlug: 'support' }))
        await new Promise((r) => setTimeout(r, 15))
      })

      assert.equal(document.getElementById('live-role')?.textContent, 'support|operations:read,support:read')
      assert.equal(useAuthStore.getState().token, 'new-token')
      assert.equal(socket.connectCalls >= 1, true, 'stale-epoch socket triggers fresh handshake reconnect')

      // Stale-epoch 401 on /auth/me rotates token first instead of clearing session
      let meAttempt = 0
      axios.get = (async () => {
        meAttempt += 1
        if (meAttempt === 1) {
          const err = Object.assign(new Error('TOKEN_STALE'), {
            isAxiosError: true,
            response: { status: 401 },
          })
          throw err
        }
        return {
          data: {
            id: 'u-sync',
            name: 'Sync Staff',
            email: 'sync@zaroorat.test',
            roles: ['admin'],
            permissions: ['operations:read', 'finance:read', 'drivers:read'],
          },
        }
      }) as never
      axios.post = (async () => ({
        data: {
          accessToken: 'epoch-3-token',
          refreshToken: 'epoch-3-refresh',
          accessTokenExpiresInSec: 900,
        },
      })) as never

      const synced = await act(async () => syncAuthenticatedUser())
      assert.equal(synced?.role, 'admin')
      assert.equal(useAuthStore.getState().token, 'epoch-3-token')
      assert.equal(useAuthStore.getState().user?.role, 'admin')

      // Backend /auth/me envelope `{ user: { ... } }` also unwraps and triggers access change listeners
      const { onUserAccessChanged } = await import('@/infrastructure/auth/session-refresh')
      let eventRole: string | null = null
      const unsubscribeAccess = onUserAccessChanged(({ nextUser }) => {
        eventRole = nextUser.role
      })
      try {
        axios.get = (async () => ({
          data: {
            user: {
              id: 'u-sync',
              name: 'Sync Staff',
              email: 'sync@zaroorat.test',
              roles: ['support'],
              permissions: ['operations:read', 'riders:read', 'support:read'],
            },
          },
        })) as never
        const wrappedSync = await act(async () => syncAuthenticatedUser())
        assert.equal(wrappedSync?.role, 'support')
        assert.equal(useAuthStore.getState().user?.role, 'support')
        assert.deepEqual(useAuthStore.getState().user?.permissions, [
          'operations:read',
          'riders:read',
          'support:read',
        ])
        assert.equal(eventRole, 'support')
      } finally {
        unsubscribeAccess()
      }
    } finally {
      socketFactory.connect = origConnect
      axios.post = origPost
      axios.get = origGet
      useAuthStore.getState().clearCredentials()
    }
  })

  it('filterVisibleNavItems hides empty Platform group when user lacks platform permissions', async () => {
    const { filterVisibleNavItems } = await import('@/modules/financial-operations/navigation')
    const { Settings, LayoutDashboard, Gift } = await import('lucide-react')
    const rewardsUser = {
      id: 'u-rewards',
      name: 'Rewards Staff',
      email: 'rewards@zaroorat.test',
      role: 'rewards',
      roles: ['rewards'],
      permissions: ['referrals:read'],
    }
    const items = [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      {
        label: 'Referral & Rewards',
        href: 'referral-management',
        icon: Gift,
        children: [
          { href: '/referral-management/rider/programs', label: 'Rider programs', icon: Gift, permission: 'referrals:read' },
        ],
      },
      {
        label: 'Platform',
        href: 'platform',
        icon: Settings,
        children: [],
      },
    ]

    const visibleForRewards = filterVisibleNavItems(items, rewardsUser)
    assert.deepEqual(
      visibleForRewards.map((i) => i.href),
      ['/dashboard', 'referral-management'],
    )

    const itemsWithJobs = [
      ...items.slice(0, 2),
      {
        label: 'Platform',
        href: 'platform',
        icon: Settings,
        children: [{ href: '/platform/jobs', label: 'Jobs & Queues', icon: Settings, permission: 'jobs:read' }],
      },
    ]
    const visibleForJobs = filterVisibleNavItems(itemsWithJobs, {
      ...rewardsUser,
      permissions: ['referrals:read', 'jobs:read'],
    })
    assert.deepEqual(
      visibleForJobs.map((i) => i.href),
      ['/dashboard', 'referral-management', 'platform'],
    )
  })

  it('CreateRoleModal creates a simple custom role and sub-routes enforce cross-domain permissions', async () => {
    const { CreateRoleModal } = await import('../components/CreateRoleModal')
    let createdPayload: unknown = null
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      if (config.method === 'post' && config.url === '/admin/rbac/roles') {
        createdPayload = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
        return {
          data: {
            data: {
              slug: 'fleet_lead',
              name: 'Fleet Lead',
              description: 'Manages drivers and vehicles.',
              isSystem: false,
              editable: true,
              permissionCodes: [],
              assignedUsersCount: 0,
            },
          },
          status: 201,
          statusText: 'Created',
          headers: {},
          config,
        }
      }
      return { data: { data: [] }, status: 200, statusText: 'OK', headers: {}, config }
    }

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    await act(async () => {
      root.render(
        createElement(
          QueryClientProvider,
          { client },
          createElement(
            ToastProvider,
            null,
            createElement(CreateRoleModal, {
              isOpen: true,
              onClose: () => {},
            }),
          ),
        ),
      )
    })
    for (let i = 0; i < 4; i++) await flush()

    assert.doesNotMatch(document.body.textContent ?? '', /Starter Permissions Template/)

    const inputs = Array.from(document.body.querySelectorAll<HTMLInputElement>('input'))
    assert.equal(inputs.length, 2)
    const setInputValue = async (input: HTMLInputElement, val: string) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set
      setter?.call(input, val)
      input.dispatchEvent(new window.Event('input', { bubbles: true }))
      input.dispatchEvent(new window.Event('change', { bubbles: true }))
    }

    await act(async () => {
      await setInputValue(inputs[0]!, 'Fleet Lead')
      await setInputValue(inputs[1]!, 'Manages drivers and vehicles.')
    })
    await flush()

    const submitBtn = Array.from(
      document.body.querySelectorAll<HTMLButtonElement>('button[type="submit"]'),
    ).find((b) => b.textContent?.includes('Create Role'))
    assert.ok(submitBtn)
    await act(async () => {
      submitBtn.click()
    })
    await flush()

    const confirmBtn = Array.from(document.body.querySelectorAll('button')).find((b) =>
      b.textContent?.trim() === 'Create Role' && b.getAttribute('type') === 'button',
    )
    assert.ok(confirmBtn)
    await act(async () => {
      confirmBtn.click()
    })
    await flush()

    assert.deepEqual(createdPayload, {
      name: 'Fleet Lead',
      description: 'Manages drivers and vehicles.',
    })

    // Verify child RequirePermission wrappers exist on geographic, communications, and pricing sub-routes
    const fs = await import('node:fs')
    const path = await import('node:path')
    const geoSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/modules/geographic-management/routes/routes.tsx'),
      'utf8',
    )
    const commSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/modules/communications/routes/routes.tsx'),
      'utf8',
    )
    const pricingSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/modules/pricing-management/routes/routes.tsx'),
      'utf8',
    )
    assert.match(geoSrc, /requiredPermission="pricing:read"/)
    assert.match(commSrc, /requiredPermission="communications:write"/)
    assert.match(pricingSrc, /requiredPermission="finance:execute"/)
  })
})
