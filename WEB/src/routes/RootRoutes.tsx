import { Routes, Route } from 'react-router-dom';
import SplashPage from '@/pages/common/SplashPage';
import NotFoundPage from '@/pages/common/NotFoundPage';
import DownloadPage from '@/pages/download/DownloadPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import AuthRoutes from './AuthRoutes';
import DashboardRoutes from './DashboardRoutes';
import { GuestRoute } from './guards';

export default function RootRoutes() {
  return (
    <Routes>
      <Route path="/" element={<SplashPage />} />
      <Route path="/download" element={<DownloadPage />} />
      <Route path="/login/*" element={<AuthRoutes />} />
      <Route element={<GuestRoute />}>
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route path="/dashboard/*" element={<DashboardRoutes />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
