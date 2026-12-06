import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { DisputesListPage, CreateDisputePage, DisputeDetailsPage } from '../disputes'
import { RefundsRoutes } from '../refunds'
import { SettlementsRoutes } from '../settlements'
import { FinancialDashboardPage } from '../dashboard'
import { TransactionsRoutes } from '../transactions'
import { FailedTransactionsPage } from '../transactions/pages/FailedTransactionsPage'
import { TransactionReconciliationPage } from '../transactions/pages/TransactionReconciliationPage'
import { FinanceAuditLogsPage } from '../audit-logs'
import { PayoutsListPage } from '../payouts'
import { DriverMonetizationPage } from '../monetization'
import { DriverWalletBalancesPage } from '../monetization/pages/DriverWalletBalancesPage'
import { DriverLedgerPage } from '../settlements/pages/DriverLedgerPage'
import { CommissionLedgerPage } from '../commissions/pages/CommissionLedgerPage'
import { GstLedgerPage } from '../gst/pages/GstLedgerPage'

export const FinancialOperationsRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Land on dashboard by default */}
      <Route index element={<Navigate to="dashboard" replace />} />
      
      {/* Financial Operations Dashboard */}
      <Route path="dashboard" element={<FinancialDashboardPage />} />

      {/* Transactions Ledger */}
      <Route path="transactions/*" element={<TransactionsRoutes />} />

      {/* Failed Transactions Analyzer */}
      <Route path="failed-transactions" element={<FailedTransactionsPage />} />

      {/* Reconciliation, Review Cases & Health Analyzer */}
      <Route path="reconciliation" element={<TransactionReconciliationPage />} />
      <Route
        path="review-cases"
        element={<Navigate to="/financial-operations/reconciliation?tab=review-cases" replace />}
      />

      {/* Driver Payouts */}
      <Route path="payouts" element={<PayoutsListPage />} />

      {/* Driver Commission Wallets, Recovery, Subscriptions & Statements */}
      <Route path="monetization" element={<DriverMonetizationPage />} />
      <Route path="driver-statement" element={<DriverLedgerPage />} />
      <Route path="driver-statement/:driverId" element={<DriverLedgerPage />} />
      <Route path="driver-wallets" element={<DriverWalletBalancesPage />} />

      {/* Ledger Breakdown Views */}
      <Route path="commissions" element={<CommissionLedgerPage />} />
      <Route path="gst" element={<GstLedgerPage />} />

      {/* Disputes sub-module */}
      <Route path="disputes" element={<DisputesListPage />} />
      <Route path="disputes/new" element={<CreateDisputePage />} />
      <Route path="disputes/:id" element={<DisputeDetailsPage />} />
      
      {/* Refunds sub-module */}
      <Route path="refunds/*" element={<RefundsRoutes />} />
      
      {/* Settlements sub-module */}
      <Route path="settlements/*" element={<SettlementsRoutes />} />

      {/* Finance Audit Logs & Outbox Retries */}
      <Route path="audit-logs" element={<FinanceAuditLogsPage />} />
    </Routes>
  )
}

export default FinancialOperationsRoutes

