import React from 'react'
import { ShieldCheck, User, Calendar, CheckSquare } from 'lucide-react'
import type { RefundRequest } from '../types'
import {
  FinanceSectionCard,
  FinanceSpecList,
  FinanceSpecRow,
} from '@/modules/financial-operations/components'

interface RefundApprovalPanelProps {
  request: RefundRequest
}

export const RefundApprovalPanel: React.FC<RefundApprovalPanelProps> = ({ request }) => {
  return (
    <FinanceSectionCard
      title="Approval & Settlement Trail"
      subtitle="Tier criteria and verified operator review timestamps"
      icon={<ShieldCheck className="w-4 h-4" />}
      bodyClassName="p-4 sm:p-5 space-y-4"
    >
      {/* Tier criteria notice */}
      <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 rounded-xl leading-relaxed text-xs text-slate-600 dark:text-slate-300">
        <p className="font-bold text-[#1F2B6D] dark:text-white mb-1">Approval Tier Rules</p>
        <p>• Amounts ≤ ₹500.00 require basic Support Agent clearance.</p>
        <p>• Amounts &gt; ₹500.00 require Finance Manager escalation.</p>
      </div>

      {/* Review Stage */}
      <div className="space-y-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300 flex items-center gap-1.5 px-1">
          <CheckSquare className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>1. Review Stage</span>
        </p>
        {request.reviewedAt ? (
          <FinanceSpecList>
            <FinanceSpecRow
              icon={<User className="w-3.5 h-3.5" />}
              label="Reviewer"
              value={request.reviewedBy || 'N/A'}
            />
            <FinanceSpecRow
              icon={<Calendar className="w-3.5 h-3.5" />}
              label="Reviewed Date"
              value={new Date(request.reviewedAt).toLocaleDateString('en-IN')}
              valueClassName="font-mono"
            />
            {request.approvedAmount !== undefined && (
              <FinanceSpecRow
                highlight
                label="Approved Value"
                value={`₹${request.approvedAmount.toFixed(2)}`}
                valueClassName="font-mono text-[#1F2B6D] dark:text-blue-400"
              />
            )}
            {request.notes && (
              <FinanceSpecRow
                label="Reviewer Notes"
                value={<span className="italic font-medium text-slate-600 dark:text-slate-300">&ldquo;{request.notes}&rdquo;</span>}
              />
            )}
          </FinanceSpecList>
        ) : (
          <div className="px-4 py-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400 dark:text-slate-500">
            Pending operator review logs.
          </div>
        )}
      </div>

      {/* Payout Stage */}
      <div className="space-y-2.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#1F2B6D] dark:text-slate-300 flex items-center gap-1.5 px-1">
          <CheckSquare className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>2. Payout Stage</span>
        </p>
        {request.processedAt ? (
          <FinanceSpecList>
            <FinanceSpecRow
              icon={<User className="w-3.5 h-3.5" />}
              label="Processor"
              value={request.processedBy || 'N/A'}
            />
            <FinanceSpecRow
              icon={<Calendar className="w-3.5 h-3.5" />}
              label="Processing Date"
              value={new Date(request.processedAt).toLocaleDateString('en-IN')}
              valueClassName="font-mono"
            />
          </FinanceSpecList>
        ) : (
          <div className="px-4 py-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-400 dark:text-slate-500">
            Pending payout settlement logs.
          </div>
        )}
      </div>
    </FinanceSectionCard>
  )
}

export default RefundApprovalPanel
