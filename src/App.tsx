import { ErrorBoundary } from '@/components/common/ErrorBoundary'
import { BrandLogo } from '@/components/common/BrandLogo'
import { AppLayout } from '@/components/layout/AppLayout'
import {
  DashboardGate,
  LegacyCompanyDashboardRedirect,
  LegacyUserDashboardRedirect,
} from '@/components/routing/DashboardGate'
import { AppProvider } from '@/context/AppProvider'
import { AuthProvider } from '@/context/AuthProvider'
import { CompanyPortalProvider } from '@/context/CompanyPortalProvider'
import { PlatformSettingsProvider } from '@/context/PlatformSettingsProvider'
import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

const LandingPage = lazy(() =>
  import('@/pages/LandingPage').then((module) => ({
    default: module.LandingPage,
  })),
)
const LoginPage = lazy(() =>
  import('@/pages/LoginPage').then((module) => ({ default: module.LoginPage })),
)
const RegisterPage = lazy(() =>
  import('@/pages/RegisterPage').then((module) => ({
    default: module.RegisterPage,
  })),
)
const UserPortalPage = lazy(() =>
  import('@/pages/UserPortalPage').then((module) => ({
    default: module.UserPortalPage,
  })),
)
const CompanyPortalPage = lazy(() =>
  import('@/pages/CompanyPortalPage').then((module) => ({
    default: module.CompanyPortalPage,
  })),
)
const CompanyLoginPage = lazy(() =>
  import('@/pages/CompanyLoginPage').then((module) => ({
    default: module.CompanyLoginPage,
  })),
)
const PublicUserProfilePage = lazy(() =>
  import('@/pages/PublicUserProfilePage').then((module) => ({
    default: module.PublicUserProfilePage,
  })),
)
const SupporterPortalPage = lazy(() =>
  import('@/pages/SupporterPortalPage').then((module) => ({
    default: module.SupporterPortalPage,
  })),
)
const SupporterDashboardPage = lazy(() =>
  import('@/pages/SupporterDashboardPage').then((module) => ({
    default: module.SupporterDashboardPage,
  })),
)
const SuperAdminPage = lazy(() =>
  import('@/pages/SuperAdminPage').then((module) => ({
    default: module.SuperAdminPage,
  })),
)
const PaymentResultPage = lazy(() =>
  import('@/pages/PaymentResultPage').then((module) => ({
    default: module.PaymentResultPage,
  })),
)
function RouteFallback() {
  return (
    <main
      className="bg-canvas grid min-h-[100dvh] place-items-center"
      aria-busy="true"
    >
      <div className="text-deep flex flex-col items-center gap-3 font-semibold">
        <BrandLogo className="w-[150px] animate-pulse motion-reduce:animate-none" />
        Səhifə hazırlanır
      </div>
    </main>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AuthProvider>
          <PlatformSettingsProvider>
            <CompanyPortalProvider>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route
                    path="/"
                    element={
                      <AppLayout>
                        <LandingPage />
                      </AppLayout>
                    }
                  />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/company/login" element={<CompanyLoginPage />} />
                  {/* Epoint payment result. The order_id from the URL only
                      locates the registration; the payment state is polled
                      from the backend. `/dashboard/payment/result` stays
                      compatible with legacy FastAPI redirect URLs. */}
                  <Route
                    path="/payment-result"
                    element={<PaymentResultPage />}
                  />
                  <Route
                    path="/dashboard/payment/result"
                    element={<PaymentResultPage />}
                  />
                  <Route
                    path="/:slug/dashboard/*"
                    element={
                      <DashboardGate
                        userElement={<UserPortalPage />}
                        companyElement={<CompanyPortalPage />}
                        supporterElement={<SupporterDashboardPage />}
                      />
                    }
                  />
                  <Route
                    path="/dashboard/*"
                    element={<LegacyUserDashboardRedirect />}
                  />
                  <Route
                    path="/company/*"
                    element={<LegacyCompanyDashboardRedirect />}
                  />
                  <Route
                    path="/dashboard/users/:id"
                    element={<PublicUserProfilePage />}
                  />
                  <Route
                    path="/users/:id"
                    element={<PublicUserProfilePage />}
                  />
                  <Route
                    path="/supporter/*"
                    element={<SupporterPortalPage />}
                  />
                  <Route path="/super-admin/*" element={<SuperAdminPage />} />
                  <Route
                    path="/events"
                    element={<Navigate to="/dashboard/events" replace />}
                  />
                  <Route
                    path="/portal"
                    element={<Navigate to="/dashboard" replace />}
                  />
                  <Route
                    path="/portal/my-events"
                    element={<Navigate to="/dashboard/my-events" replace />}
                  />
                  <Route
                    path="/user-dashboard"
                    element={<Navigate to="/dashboard" replace />}
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </CompanyPortalProvider>
          </PlatformSettingsProvider>
        </AuthProvider>
      </AppProvider>
    </ErrorBoundary>
  )
}
