import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { MainLayout } from '../layouts/MainLayout';
import { LoginPage } from '../pages/LoginPage';
import { ADMIN_AND_COMMITTEE_ROLES, ALL_ROLES, ROLES } from '../utils/roles';
import { ProtectedRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';

const ActivitiesPage = lazy(() => import('../pages/ActivitiesPage').then((m) => ({ default: m.ActivitiesPage })));
const BudgetsPage = lazy(() => import('../pages/BudgetsPage').then((m) => ({ default: m.BudgetsPage })));
const DashboardPage = lazy(() => import('../pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const DocumentManagementPage = lazy(() => import('../pages/DocumentManagementPage').then((m) => ({ default: m.DocumentManagementPage })));
const ExpensesPage = lazy(() => import('../pages/ExpensesPage').then((m) => ({ default: m.ExpensesPage })));
const FlatsFamiliesPage = lazy(() => import('../pages/FlatsFamiliesPage').then((m) => ({ default: m.FlatsFamiliesPage })));
const IntelligencePage = lazy(() => import('../pages/IntelligencePage').then((m) => ({ default: m.IntelligencePage })));
const MaintenancePage = lazy(() => import('../pages/MaintenancePage').then((m) => ({ default: m.MaintenancePage })));
const MyMaintenancePage = lazy(() => import('../pages/MyMaintenancePage').then((m) => ({ default: m.MyMaintenancePage })));
const NotificationsPage = lazy(() => import('../pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const PredictionsPage = lazy(() => import('../pages/PredictionsPage').then((m) => ({ default: m.PredictionsPage })));
const ReportsPage = lazy(() => import('../pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const ResidentProfilePage = lazy(() => import('../pages/ResidentProfilePage').then((m) => ({ default: m.ResidentProfilePage })));
const SocietyActivitiesPage = lazy(() => import('../pages/SocietyActivitiesPage').then((m) => ({ default: m.SocietyActivitiesPage })));
const UsersPage = lazy(() => import('../pages/UsersPage').then((m) => ({ default: m.UsersPage })));

function PageFallback() {
  return <LoadingSpinner label="Loading page…" />;
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<MainLayout />}>
              {/* Admin, Treasurer, Committee Member Routes */}
              <Route element={<RoleRoute allowedRoles={ADMIN_AND_COMMITTEE_ROLES} />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/flats-families" element={<FlatsFamiliesPage />} />
                <Route path="/maintenance" element={<MaintenancePage />} />
                <Route path="/expenses" element={<ExpensesPage />} />
                <Route path="/activities" element={<ActivitiesPage />} />
                <Route path="/budgets" element={<BudgetsPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/predictions" element={<PredictionsPage />} />
                <Route path="/intelligence" element={<IntelligencePage />} />
              </Route>

              {/* Admin-Only Routes */}
              <Route element={<RoleRoute allowedRoles={[ROLES.ADMIN]} />}>
                <Route path="/users" element={<UsersPage />} />
              </Route>

              {/* Resident-Only Routes */}
              <Route element={<RoleRoute allowedRoles={[ROLES.RESIDENT]} />}>
                <Route path="/my-maintenance" element={<MyMaintenancePage />} />
                <Route path="/society-activities" element={<SocietyActivitiesPage />} />
                <Route path="/profile" element={<ResidentProfilePage />} />
              </Route>

              {/* All Authenticated Roles */}
              <Route element={<RoleRoute allowedRoles={ALL_ROLES} />}>
                <Route path="/documents" element={<DocumentManagementPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
