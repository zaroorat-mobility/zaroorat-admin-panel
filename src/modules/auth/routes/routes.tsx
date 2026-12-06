import React from 'react'
import { Routes, Route } from 'react-router-dom'
import LoginPage from '../pages/LoginPage'
import SetupPasswordPage from '../pages/SetupPasswordPage'

export const AuthRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="setup-password" element={<SetupPasswordPage />} />
    </Routes>
  )
}

export default AuthRoutes
