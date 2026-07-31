import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import authService from '@/services/authService';

export default function SplashPage() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      if (authService.isAuthenticated() && authService.isAdmin()) {
        navigate('/dashboard/overview', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-900">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-white">GoTrike</h1>
        <p className="mt-2 text-sm text-gray-400">Admin Dashboard</p>
        <div className="mt-6 h-1 w-32 overflow-hidden rounded-full bg-gray-700">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-green-500" />
        </div>
      </div>
    </div>
  );
}
