import React from 'react'
import { Check, ShieldCheck } from 'lucide-react'
import { SectionCard } from '@/shared/components/executive'
import { Button } from '@/shared/components/ui/Button'

interface ProgressSection {
  label: string
  progress: number
  complete: boolean
  description: string
}

interface CompletenessCardProps {
  percentage: number
  sections: ProgressSection[]
  onSubmit: () => void
  onSaveDraft: () => void
  isPending?: boolean
  submitLabel?: string
  isValid?: boolean
}

export const CompletenessCard: React.FC<CompletenessCardProps> = ({
  percentage,
  sections,
  onSubmit,
  onSaveDraft,
  isPending = false,
  submitLabel = 'Submit For Review',
  isValid = false,
}) => {
  return (
    <SectionCard
      title="KYC Profile Progress"
      subtitle="Completeness checks per section"
      icon={<ShieldCheck className="w-4 h-4" />}
      bodyClassName="p-5 space-y-5 text-center"
    >
      {/* Circular completeness progress chart */}
      <div className="relative h-24 w-24 mx-auto flex items-center justify-center">
        <svg className="absolute top-0 left-0 h-full w-full -rotate-90" viewBox="0 0 96 96">
          <circle
            cx="48"
            cy="48"
            r="40"
            className="stroke-slate-100 dark:stroke-slate-800 fill-none"
            strokeWidth="6"
          />
          <circle
            cx="48"
            cy="48"
            r="40"
            className="stroke-[#1F2B6D] dark:stroke-blue-400 fill-none transition-all duration-500 ease-out"
            strokeWidth="6"
            strokeDasharray="251"
            strokeDashoffset={251 - (251 * percentage) / 100}
            strokeLinecap="round"
          />
        </svg>
        <div className="text-center space-y-0.5">
          <span className="text-xl font-black text-[#1F2B6D] dark:text-white">{percentage}%</span>
          <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
            Overall
          </p>
        </div>
      </div>

      {/* Progress breakdown checklist grouped by tabs */}
      <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-left">
        <span className="block text-[10px] font-bold text-[#1F2B6D] dark:text-blue-400 uppercase tracking-wider">
          Required Tab Sections
        </span>
        <div className="space-y-3">
          {sections.map((section, idx) => (
            <div key={idx} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-700 dark:text-slate-200">{section.label}</span>
                {section.complete ? (
                  <Check className="h-4 w-4 text-[#1F2B6D] dark:text-blue-400 bg-[#1F2B6D]/[0.08] dark:bg-slate-800 rounded-full p-0.5" />
                ) : (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    {section.progress}%
                  </span>
                )}
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#1F2B6D] dark:bg-blue-400 h-full transition-all duration-300"
                  style={{ width: `${section.progress}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                {section.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Action Buttons */}
      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onSaveDraft}
          disabled={isPending}
          className="w-full"
        >
          Save Draft
        </Button>
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={onSubmit}
          loading={isPending}
          disabled={isPending || !isValid}
          className="w-full"
        >
          {submitLabel}
        </Button>
      </div>
    </SectionCard>
  )
}
