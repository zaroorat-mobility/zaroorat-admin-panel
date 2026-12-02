import React, { useState } from 'react'
import { usePaymentLookup } from '../hooks'
import { FinanceDetailsModal, FinanceStatusPill } from '../../components'
import { Search, CheckCircle2, Clock, AlertTriangle, Loader2 } from 'lucide-react'
import type { PaymentLookupIntent } from '../types'

interface Props {
  isOpen: boolean
  onClose: () => void
  onOpenReviewCase?: (caseId: string) => void
}

export const PaymentLookupModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onOpenReviewCase,
}) => {
  const [draft, setDraft] = useState('')
  const [submitted, setSubmitted] = useState('')
  const { data: results = [], isFetching, isError } = usePaymentLookup(submitted)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (draft.trim().length >= 3) {
      setSubmitted(draft.trim())
    }
  }

  return (
    <FinanceDetailsModal
      isOpen={isOpen}
      onClose={onClose}
      badge={<Search className="w-5 h-5" />}
      title="Find Any Payment"
      subtitle="Search by Ride ID, Razorpay Order ID (order_...), Payment ID (pay_...), Driver ID, or Customer ID."
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-4">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Paste Ride UUID, order_..., pay_..., Driver ID, or Customer ID"
            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#1F2B6D]/20"
          />
          <button
            type="submit"
            disabled={draft.trim().length < 3 || isFetching}
            className="px-4 py-2 rounded-xl bg-[#1F2B6D] hover:bg-[#19235A] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            {isFetching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>Search</span>
          </button>
        </form>

        {!submitted && (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
            Enter at least 3 characters and click <strong>Search</strong> to trace a payment from checkout start to bank settlement.
          </div>
        )}

        {isError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-700 dark:text-rose-300">
            Could not look up payments right now. Please try again.
          </div>
        )}

        {submitted && !isFetching && !isError && results.length === 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
            No payment attempts matched <span className="font-mono font-semibold">{submitted}</span>.
          </div>
        )}

        {results.map((intent: PaymentLookupIntent) => (
          <div
            key={intent.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2.5">
              <div>
                <p className="text-xs font-bold text-[#1F2B6D] dark:text-white">
                  ₹{Number(intent.amount).toLocaleString('en-IN')} · {intent.purpose.replace(/_/g, ' ')}
                </p>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                  Intent: {intent.id}
                  {intent.gatewayIntentId ? ` · Order: ${intent.gatewayIntentId}` : ''}
                </p>
              </div>
              <FinanceStatusPill
                label={intent.status}
                tone={
                  intent.status === 'SUCCEEDED'
                    ? 'emerald'
                    : intent.status === 'FAILED'
                      ? 'rose'
                      : 'amber'
                }
              />
            </div>

            {intent.transactions.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Gateway Transactions ({intent.transactions.length})
                </p>
                {intent.transactions.map((txn) => (
                  <div
                    key={txn.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900 px-3 py-2 border border-slate-200/70 dark:border-slate-800 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                        {txn.gatewayTxnId || txn.id}
                      </span>
                      <span className="text-slate-400 ml-2">
                        ({txn.gateway || 'gateway'} · {txn.txnType})
                      </span>
                      {txn.errorMessage && (
                        <p className="text-[11px] text-rose-600 mt-0.5">{txn.errorMessage}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold">₹{Number(txn.amount).toFixed(2)}</span>
                      <FinanceStatusPill
                        label={txn.status}
                        tone={txn.status === 'SUCCEEDED' ? 'emerald' : txn.status === 'FAILED' ? 'rose' : 'amber'}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {intent.events.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Step-by-Step History
                </p>
                <div className="space-y-1 pl-2 border-l-2 border-slate-200 dark:border-slate-700">
                  {intent.events.map((ev) => (
                    <div key={ev.id} className="text-[11px] flex items-center justify-between gap-2">
                      <span className="text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        {ev.toStatus === 'SUCCEEDED' ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                        ) : (
                          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                        )}
                        <strong>{ev.eventType}</strong> ({ev.fromStatus ?? 'START'} → {ev.toStatus})
                        {ev.path ? ` via ${ev.path}` : ''}
                      </span>
                      <span className="text-slate-400 font-mono shrink-0">
                        {new Date(ev.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {intent.reviewCases.length > 0 && (
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    Exception flag: <strong>{intent.reviewCases[0]?.kind}</strong> ({intent.reviewCases[0]?.status})
                  </span>
                </div>
                {onOpenReviewCase && intent.reviewCases[0] && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      onOpenReviewCase(intent.reviewCases[0]!.id)
                    }}
                    className="text-xs font-bold text-[#1F2B6D] dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Open Review Case →
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </FinanceDetailsModal>
  )
}

export default PaymentLookupModal
