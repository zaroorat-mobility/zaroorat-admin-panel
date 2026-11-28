import React, { useEffect, useState } from 'react'
import { CheckCircle } from 'lucide-react'
import { FormModal, EXECUTIVE_TEXTAREA_CLASS } from '@/shared/components/executive'

interface ResolutionModalProps {
  isOpen: boolean
  onCancel: () => void
  onConfirm: (notes: string) => void
  title: string
  description: string
  confirmText?: string
  loading?: boolean
}

export const ResolutionModal: React.FC<ResolutionModalProps> = ({
  isOpen,
  onCancel,
  onConfirm,
  title,
  description,
  confirmText = 'Confirm Resolution',
  loading = false,
}) => {
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (!isOpen) return
    setNotes('')
  }, [isOpen])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!notes.trim()) return
    onConfirm(notes.trim())
  }

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onCancel}
      icon={<CheckCircle className="w-5 h-5" />}
      title={title}
      subtitle={description}
      maxWidthClass="max-w-lg"
      onSubmit={handleSubmit}
      submitLabel={loading ? 'Processing…' : confirmText}
      submitTone="emerald"
      isSubmitting={loading}
      submitDisabled={!notes.trim()}
    >
      <div className="space-y-1.5">
        <label className="block text-[11px] font-bold text-[#1F2B6D] dark:text-slate-300">
          Resolution / Closure Summary <span className="text-rose-500">*</span>
        </label>
        <textarea
          required
          rows={3}
          placeholder="Explain the final action taken to resolve this ticket..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={EXECUTIVE_TEXTAREA_CLASS}
        />
      </div>
    </FormModal>
  )
}

export default ResolutionModal
