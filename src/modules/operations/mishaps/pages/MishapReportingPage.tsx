import React from 'react'
import { Navigate } from 'react-router-dom'

/**
 * Legacy route redirect wrapper — all road mishap and emergency reporting flows
 * are served by the live backend-backed Safety Center.
 */
export const MishapReportingPage: React.FC = () => {
  return <Navigate to="/operations/safety-center" replace />
}

export default MishapReportingPage
