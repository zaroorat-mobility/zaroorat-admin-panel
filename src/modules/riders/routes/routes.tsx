import React from 'react'
import { Routes, Route } from 'react-router-dom'
import { CustomersOverviewPage } from '../pages/CustomersOverviewPage'
import { RidersListPage } from '../pages/RidersListPage'
import { RiderDetailsPage } from '../pages/RiderDetailsPage'
import { DeletionRequestsPage } from '../pages/DeletionRequestsPage'

export const RiderRoutes: React.FC = () => {
  return (
    <Routes>
      <Route index element={<RidersListPage />} />
      <Route path="overview" element={<CustomersOverviewPage />} />
      <Route path="deletion-requests" element={<DeletionRequestsPage />} />
      <Route path=":id" element={<RiderDetailsPage />} />
    </Routes>
  )
}

export default RiderRoutes
