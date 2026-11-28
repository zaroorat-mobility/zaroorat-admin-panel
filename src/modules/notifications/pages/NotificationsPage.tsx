import React, { useState } from 'react'
import { Bell, Calendar, Plus, Tag, Users } from 'lucide-react'
import { PageWrapper } from '@/app/layouts/PageWrapper'
import { DataTable, type DataTableColumn } from '@/shared/components/DataTable'
import { SuccessModal } from '@/shared/components/SuccessModal'
import {
  ExecutivePageHeader,
  FormModal,
  SectionCard,
  StatusPill,
  EXECUTIVE_INPUT_CLASS,
  EXECUTIVE_PAGE_WRAPPER_CLASS,
  EXECUTIVE_PRIMARY_BTN_CLASS,
  EXECUTIVE_TEXTAREA_CLASS,
  formatStatusLabel,
  type StatusPillTone,
} from '@/shared/components/executive'

interface NotificationItem {
  id: string
  type: 'coupon' | 'reward' | 'promotion' | 'referral' | 'in_app'
  title: string
  body: string
  audience: string
  startDate: string
  endDate: string
  couponCode?: string
  discount?: string
  usageLimit?: number
  status: 'draft' | 'scheduled' | 'active' | 'expired'
}

const getStatusTone = (status: NotificationItem['status']): StatusPillTone => {
  if (status === 'active') return 'emerald'
  if (status === 'scheduled') return 'indigo'
  if (status === 'expired') return 'rose'
  return 'slate'
}

export const NotificationsPage: React.FC = () => {
  const [showAddModal, setShowAddModal] = useState(false)
  const [createdId, setCreatedId] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: 'NT-101',
      type: 'coupon',
      title: 'Monsoon Ride Discount',
      body: 'Get 20% off up to Rs.50 on your rides this rainy season!',
      audience: 'Riders · All regions',
      startDate: '2026-08-01 00:00',
      endDate: '2026-08-31 23:59',
      couponCode: 'RAIN20',
      discount: '20% off, max ₹50',
      usageLimit: 1000,
      status: 'active',
    },
    {
      id: 'NT-102',
      type: 'reward',
      title: 'Driver Weekly Milestone bonus',
      body: 'Complete 30 trips this week and earn an extra Rs.500 milestone bonus.',
      audience: 'Drivers · Bengaluru',
      startDate: '2026-08-10 00:00',
      endDate: '2026-08-17 00:00',
      status: 'scheduled',
    },
    {
      id: 'NT-103',
      type: 'promotion',
      title: 'School vertical Launch',
      body: 'Zaroorat School mobility is now live in your sector. Book a safe shuttle ride today.',
      audience: 'Riders · HSR Layout',
      startDate: '2026-07-15 09:00',
      endDate: '2026-07-31 18:00',
      status: 'expired',
    },
  ])

  const [formData, setFormData] = useState<Omit<NotificationItem, 'id'>>({
    type: 'coupon',
    title: '',
    body: '',
    audience: 'Riders',
    startDate: '',
    endDate: '',
    couponCode: '',
    discount: '',
    usageLimit: undefined,
    status: 'draft',
  })

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `NT-${Math.floor(100 + Math.random() * 900)}`
    setNotifications((prev) => [{ ...formData, id }, ...prev])
    setShowAddModal(false)
    setCreatedId(id)
    setFormData({
      type: 'coupon',
      title: '',
      body: '',
      audience: 'Riders',
      startDate: '',
      endDate: '',
      couponCode: '',
      discount: '',
      usageLimit: undefined,
      status: 'draft',
    })
  }

  const columns: DataTableColumn<NotificationItem>[] = [
    {
      key: 'id',
      label: 'Campaign ID',
      align: 'left',
      render: (val: string) => (
        <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400 text-xs">{val}</span>
      ),
    },
    {
      key: 'title',
      label: 'Notification Details',
      align: 'left',
      render: (val: string, row) => (
        <div className="max-w-xs space-y-0.5 text-left">
          <p className="text-xs font-semibold text-[#1F2B6D] dark:text-white truncate">{val}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{row.body}</p>
        </div>
      ),
    },
    {
      key: 'type',
      label: 'Type',
      align: 'center',
      render: (val: string) => (
        <StatusPill label={formatStatusLabel(val)} tone="blue" showDot={false} />
      ),
    },
    {
      key: 'audience',
      label: 'Target Audience',
      align: 'left',
      render: (val: string) => (
        <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
          <Users className="h-3.5 w-3.5 text-slate-400" />
          <span>{val}</span>
        </span>
      ),
    },
    {
      key: 'startDate',
      label: 'Schedule Window',
      align: 'left',
      render: (_, row) => (
        <div className="text-[11px] font-mono text-slate-500 space-y-0.5 text-left">
          <p className="flex items-center gap-1">
            <Calendar className="h-3 w-3 text-slate-400" />
            <span>{row.startDate}</span>
          </p>
          <p className="flex items-center gap-1">
            <Calendar className="h-3 w-3 text-slate-400" />
            <span>{row.endDate}</span>
          </p>
        </div>
      ),
    },
    {
      key: 'couponCode',
      label: 'Promo / Limit',
      align: 'left',
      render: (val: string | undefined, row) =>
        val ? (
          <div className="space-y-0.5 text-left text-xs">
            <div className="flex items-center gap-1">
              <Tag className="h-3 w-3 text-[#1F2B6D] dark:text-blue-400" />
              <span className="font-mono font-bold text-[#1F2B6D] dark:text-blue-400">{val}</span>
              <span className="text-[11px] text-slate-500">({row.discount})</span>
            </div>
            {row.usageLimit !== undefined && (
              <p className="text-[11px] text-slate-500">Limit: {row.usageLimit} uses</p>
            )}
          </div>
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (val: NotificationItem['status']) => (
        <StatusPill label={formatStatusLabel(val)} tone={getStatusTone(val)} />
      ),
    },
  ]

  return (
    <PageWrapper className={EXECUTIVE_PAGE_WRAPPER_CLASS}>
      <ExecutivePageHeader
        title="Campaigns & Notifications Manager"
        description="Configure dynamic client notifications, scheduling windows, rewards, and discount promotions."
        actions={
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className={EXECUTIVE_PRIMARY_BTN_CLASS}
          >
            <Plus className="h-4 w-4" />
            <span>Create Notification</span>
          </button>
        }
      />

      <SectionCard
        title={`ACTIVE NOTIFICATIONS LEDGER (${notifications.length})`}
        subtitle="Manage campaign messaging windows, promo codes, and target rider or driver cohorts."
        icon={<Bell className="w-[18px] h-[18px]" strokeWidth={2} />}
      >
        <DataTable
          columns={columns}
          data={notifications}
          compact={true}
          selectable={false}
          hideToolbar={true}
          className="border-0 shadow-none rounded-none bg-transparent"
          resultLabel="notifications"
        />
      </SectionCard>

      <FormModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        icon={<Bell className="w-5 h-5" />}
        title="Create New Notification"
        subtitle="Configure campaign schedules, content, and target audience cohorts."
        submitLabel="Save Notification"
        onSubmit={handleAdd}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Campaign Type
            </label>
            <select
              value={formData.type}
              onChange={(e) =>
                setFormData({ ...formData, type: e.target.value as NotificationItem['type'] })
              }
              className={EXECUTIVE_INPUT_CLASS}
            >
              <option value="coupon">Discount Coupon</option>
              <option value="reward">Loyalty Reward</option>
              <option value="promotion">General Promotion</option>
              <option value="referral">Referral Code</option>
              <option value="in_app">In-App Notification</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Target Audience Segment <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Riders · Bengaluru"
              value={formData.audience}
              onChange={(e) => setFormData({ ...formData, audience: e.target.value })}
              className={EXECUTIVE_INPUT_CLASS}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Campaign Title <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="e.g. Welcome Promo"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            className={EXECUTIVE_INPUT_CLASS}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Message Contents <span className="text-rose-500">*</span>
          </label>
          <textarea
            required
            rows={3}
            placeholder="Write campaign copy displayed on client devices..."
            value={formData.body}
            onChange={(e) => setFormData({ ...formData, body: e.target.value })}
            className={EXECUTIVE_TEXTAREA_CLASS}
          />
        </div>

        {formData.type === 'coupon' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
                Coupon Code <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="MONSOON20"
                value={formData.couponCode}
                onChange={(e) =>
                  setFormData({ ...formData, couponCode: e.target.value.toUpperCase() })
                }
                className={`${EXECUTIVE_INPUT_CLASS} font-mono`}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
                Discount Details <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="20% off, max ₹50"
                value={formData.discount}
                onChange={(e) => setFormData({ ...formData, discount: e.target.value })}
                className={EXECUTIVE_INPUT_CLASS}
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
                Usage Limit
              </label>
              <input
                type="number"
                placeholder="1000"
                value={formData.usageLimit ?? ''}
                onChange={(e) =>
                  setFormData({ ...formData, usageLimit: parseInt(e.target.value, 10) || undefined })
                }
                className={EXECUTIVE_INPUT_CLASS}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              Start Date &amp; Time <span className="text-rose-500">*</span>
            </label>
            <input
              type="datetime-local"
              required
              value={formData.startDate}
              onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
              className={`${EXECUTIVE_INPUT_CLASS} [color-scheme:light]`}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
              End Date &amp; Time <span className="text-rose-500">*</span>
            </label>
            <input
              type="datetime-local"
              required
              value={formData.endDate}
              onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
              className={`${EXECUTIVE_INPUT_CLASS} [color-scheme:light]`}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
            Status Mode
          </label>
          <select
            value={formData.status}
            onChange={(e) =>
              setFormData({ ...formData, status: e.target.value as NotificationItem['status'] })
            }
            className={EXECUTIVE_INPUT_CLASS}
          >
            <option value="draft">Draft (Inactive)</option>
            <option value="scheduled">Scheduled</option>
            <option value="active">Active (Publish immediately)</option>
          </select>
        </div>
      </FormModal>

      <SuccessModal
        isOpen={Boolean(createdId)}
        onClose={() => setCreatedId(null)}
        title="Notification Created"
        message={`Campaign ${createdId} has been added to the notifications ledger.`}
        primaryButtonText="Done"
        onPrimaryAction={() => setCreatedId(null)}
      />
    </PageWrapper>
  )
}

export default NotificationsPage
