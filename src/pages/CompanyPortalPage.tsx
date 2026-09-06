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
import { useBasePath } from '@/hooks/useBasePath'
import { useCompanyPortal } from '@/hooks/useCompanyPortal'

function ProtectedCompanyRoute() {
  const { session } = useCompanyPortal()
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

  return session ? <Outlet /> : <Navigate to="/company/login" replace />
}

export function CompanyPortalPage() {
  const base = useBasePath()

  return (
    <Routes>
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
            element={<Navigate to={`${base}/profile`} replace />}
          />
          <Route path="*" element={<Navigate to={base} replace />} />
        </Route>
      </Route>
    </Routes>
  )
}
