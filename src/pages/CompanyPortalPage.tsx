import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { CompanyShell } from '@/components/company/CompanyShell'
import { CompanyAnalytics } from '@/components/company/CompanyAnalytics'
import { CompanyAttendees } from '@/components/company/CompanyAttendees'
import { CompanyEvents } from '@/components/company/CompanyEvents'
import { CompanyEventCreate } from '@/components/company/CompanyEventCreate'
import { CompanyOverview } from '@/components/company/CompanyOverview'
import { CompanySettings } from '@/components/company/CompanySettings'
import { CompanyStands } from '@/components/company/CompanyStands'
import { CompanySupporters } from '@/components/company/CompanySupporters'
import { CompanyTickets } from '@/components/company/CompanyTickets'
import { useAuth } from '@/hooks/useAuth'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'
import { CompanyLoginPage } from '@/pages/CompanyLoginPage'

function ProtectedCompanyRoute() {
  const { session } = useCompanyPortal()
  const { loading } = useAuth()

  if (loading) {
    return (
      <div className="bg-canvas grid min-h-[100dvh] place-items-center">
        <p className="text-muted animate-pulse text-sm">
          Sessiya yoxlanılır...
        </p>
      </div>
    )
  }

  return session ? <Outlet /> : <Navigate to="/company/login" replace />
}

export function CompanyPortalPage() {
  return (
    <Routes>
      <Route path="login" element={<CompanyLoginPage />} />
      <Route element={<ProtectedCompanyRoute />}>
        <Route element={<CompanyShell />}>
          <Route index element={<CompanyOverview />} />
          <Route path="events" element={<CompanyEvents />} />
          <Route path="events/create" element={<CompanyEventCreate />} />
          <Route path="tickets" element={<CompanyTickets />} />
          <Route path="stands" element={<CompanyStands />} />
          <Route path="attendees" element={<CompanyAttendees />} />
          <Route path="supporters" element={<CompanySupporters />} />
          <Route path="analytics" element={<CompanyAnalytics />} />
          <Route path="profile" element={<CompanySettings />} />
          <Route
            path="settings"
            element={<Navigate to="/company/profile" replace />}
          />
          <Route path="*" element={<Navigate to="/company" replace />} />
        </Route>
      </Route>
    </Routes>
  )
}
