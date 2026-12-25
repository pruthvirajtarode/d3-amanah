import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AmanahProvider } from './context/AmanahContext';
import { RoleGuard } from './components/RouteGuards';
import { LoginPage } from './pages/LoginPage';
import { SuperAdminPage } from './pages/SuperAdminPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { QuotasPoolingPage } from './pages/QuotasPoolingPage';
import { OrdersPage } from './pages/OrdersPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { DeliveriesPage } from './pages/DeliveriesPage';
import { CertificatesPage } from './pages/CertificatesPage';
import { VerifyCertificatePage } from './pages/VerifyCertificatePage';
import { FarmPwaPage } from './pages/FarmPwaPage';
import { PublicStorefrontPage } from './pages/PublicStorefrontPage';
import { ParticipantPortalPage } from './pages/ParticipantPortalPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { AudienceIntelligencePage } from './pages/AudienceIntelligencePage';
import { SupportAddonsPage } from './pages/SupportAddonsPage';
import { OperationsFinancePage } from './pages/OperationsFinancePage';

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/book/:tenantSlug" element={<PublicStorefrontPage />} />
      <Route path="/verify/:code" element={<VerifyCertificatePage />} />

      {/* D3 Super Admin Routes */}
      <Route
        path="/super-admin/*"
        element={
          <RoleGuard allowedRoles={['d3_super_admin']}>
            <SuperAdminPage />
          </RoleGuard>
        }
      />

      {/* Agency Admin & Finance Routes */}
      <Route
        path="/admin"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin', 'finance_staff', 'driver']}>
            <AdminDashboardPage />
          </RoleGuard>
        }
      />
      <Route
        path="/admin/quotas"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin', 'finance_staff']}>
            <QuotasPoolingPage />
          </RoleGuard>
        }
      />
      <Route
        path="/admin/orders"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin', 'finance_staff']}>
            <OrdersPage />
          </RoleGuard>
        }
      />
      <Route
        path="/admin/payments"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin', 'finance_staff']}>
            <PaymentsPage />
          </RoleGuard>
        }
      />
      <Route
        path="/admin/finance"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin', 'finance_staff']}>
            <OperationsFinancePage />
          </RoleGuard>
        }
      />
      <Route
        path="/admin/deliveries"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin', 'driver']}>
            <DeliveriesPage />
          </RoleGuard>
        }
      />
      <Route
        path="/admin/certificates"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin', 'finance_staff']}>
            <CertificatesPage />
          </RoleGuard>
        }
      />
      <Route
        path="/admin/integrations"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin']}>
            <IntegrationsPage />
          </RoleGuard>
        }
      />
      <Route
        path="/admin/settings"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin']}>
            <SettingsPage />
          </RoleGuard>
        }
      />
      <Route
        path="/admin/audience"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin', 'finance_staff']}>
            <AudienceIntelligencePage />
          </RoleGuard>
        }
      />
      <Route
        path="/admin/support"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin', 'finance_staff']}>
            <SupportAddonsPage />
          </RoleGuard>
        }
      />

      {/* Farm Partner PWA */}
      <Route
        path="/farm/*"
        element={
          <RoleGuard allowedRoles={['d3_super_admin', 'agency_admin', 'farm_partner']}>
            <FarmPwaPage />
          </RoleGuard>
        }
      />

      {/* Participant Self-Service Portal */}
      <Route
        path="/portal/*"
        element={
          <RoleGuard allowedRoles={['participant']}>
            <ParticipantPortalPage />
          </RoleGuard>
        }
      />

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};

export function App() {
  return (
    <AmanahProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AmanahProvider>
  );
}

export default App;
