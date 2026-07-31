import { Routes, Route, Navigate } from 'react-router-dom';
import AdminLayout from '@/components/layout/AdminLayout';
import DashboardPage from '@/pages/dashboard/DashboardPage';
import BookingsPage from '@/pages/bookings/BookingsPage';
import UsersPage from '@/pages/users/UsersPage';
import IdVerificationPage from '@/pages/id-verification/IdVerificationPage';
import ValidIdsPage from '@/pages/valid-ids/ValidIdsPage';
import SettingsPage from '@/pages/settings/SettingsPage';
import { AdminRoute } from './guards';

export default function DashboardRoutes() {
  return (
    <Routes>
      <Route element={<AdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Navigate to="overview" replace />} />
          <Route path="overview" element={<DashboardPage />} />
          <Route path="bookings" element={<BookingsPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="id-verification" element={<IdVerificationPage />} />
          <Route path="valid-ids" element={<ValidIdsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
