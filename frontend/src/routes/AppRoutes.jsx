import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MainLayout } from '../layouts/MainLayout';
import { ActivitiesPage } from '../pages/ActivitiesPage';
import { BudgetsPage } from '../pages/BudgetsPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ExpensesPage } from '../pages/ExpensesPage';
import { FlatsFamiliesPage } from '../pages/FlatsFamiliesPage';
import { LoginPage } from '../pages/LoginPage';
import { MaintenancePage } from '../pages/MaintenancePage';
import { MyMaintenancePage } from '../pages/MyMaintenancePage';
import { PlaceholderPage } from '../pages/PlaceholderPage';
import { ReportsPage } from '../pages/ReportsPage';
import { ResidentProfilePage } from '../pages/ResidentProfilePage';
import { SocietyActivitiesPage } from '../pages/SocietyActivitiesPage';
import { UsersPage } from '../pages/UsersPage';
import { ADMIN_AND_COMMITTEE_ROLES, ROLES } from '../utils/roles';
import { ProtectedRoute } from './ProtectedRoute';
import { RoleRoute } from './RoleRoute';

export function AppRoutes() {
  return (
    <BrowserRouter>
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
            </Route>

            {/* Admin-Only Routes */}
            <Route element={<RoleRoute allowedRoles={[ROLES.ADMIN]} />}>
              <Route path="/users" element={<UsersPage />} />
              <Route
                path="/settings"
                element={
                  <PlaceholderPage
                    title="Settings"
                    description="Society profile, financial-year rules, and system preferences."
                  />
                }
              />
            </Route>

            {/* Resident-Only Routes */}
            <Route element={<RoleRoute allowedRoles={[ROLES.RESIDENT]} />}>
              <Route path="/my-maintenance" element={<MyMaintenancePage />} />
              <Route path="/society-activities" element={<SocietyActivitiesPage />} />
              <Route path="/profile" element={<ResidentProfilePage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
