import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { SupporterDashboardPage } from '@/pages/SupporterDashboardPage'
import { SupporterLoginPage } from '@/pages/SupporterLoginPage'

function ProtectedSupporterDashboard() {
  const { supporterSession } = useCompanyPortal()
  const { isInitializing } = useAuth()

  if (isInitializing) {
    return (
      <div className="bg-canvas grid min-h-[100dvh] place-items-center">
        <p className="text-muted animate-pulse text-sm">
          Sessiya yoxlanılır...
        </p>
      </div>
    )
  }

  return supporterSession ? (
    <SupporterDashboardPage />
  ) : (
    <Navigate to="/supporter/login" replace />
  )
}

export function SupporterPortalPage() {
  return (
    <Routes>
      <Route path="login" element={<SupporterLoginPage />} />
      <Route path="dashboard" element={<ProtectedSupporterDashboard />} />
      <Route path="*" element={<Navigate to="/supporter/login" replace />} />
    </Routes>
  )
}
