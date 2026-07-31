import { Navigate, Outlet } from 'react-router-dom';
import authService from '@/services/authService';

export function AdminRoute() {
  if (!authService.isAuthenticated() || !authService.isAdmin()) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

export function GuestRoute() {
  if (authService.isAuthenticated() && authService.isAdmin()) {
    return <Navigate to="/dashboard/overview" replace />;
  }
  return <Outlet />;
}
