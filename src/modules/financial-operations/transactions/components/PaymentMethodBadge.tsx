import React from 'react'
import type { PaymentMethod } from '../types'
import { Smartphone, CreditCard, Wallet, Banknote, Landmark, HelpCircle } from 'lucide-react'
import { FinanceStatusPill, type FinancePillTone } from '../../components/FinanceStatusPill'

interface Props {
  method: PaymentMethod
}

const METHOD_MAP: Record<PaymentMethod, { label: string; tone: FinancePillTone; icon: React.ReactNode }> = {
  upi: { label: 'UPI', tone: 'purple', icon: <Smartphone className="h-3 w-3" /> },
  card: { label: 'Card', tone: 'blue', icon: <CreditCard className="h-3 w-3" /> },
  wallet: { label: 'Wallet', tone: 'amber', icon: <Wallet className="h-3 w-3" /> },
  cash: { label: 'Cash', tone: 'emerald', icon: <Banknote className="h-3 w-3" /> },
  netbanking: { label: 'Net Banking', tone: 'indigo', icon: <Landmark className="h-3 w-3" /> },
  unknown: { label: 'Unknown', tone: 'slate', icon: <HelpCircle className="h-3 w-3" /> },
}

export const PaymentMethodBadge: React.FC<Props> = ({ method }) => {
  const match = METHOD_MAP[method] ?? { label: method, tone: 'slate' as FinancePillTone, icon: null }
  return <FinanceStatusPill label={match.label} tone={match.tone} icon={match.icon} showDot={false} />
}

export default PaymentMethodBadge
