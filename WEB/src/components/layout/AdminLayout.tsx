import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import AdminNotificationBell from './AdminNotificationBell';
import { SocketProvider } from '@/contexts/SocketContext';
import authService from '@/services/authService';
import { IconMenu } from '@/components/icons/Icons';

function AdminTopBar() {
  const user = authService.getUser();
  const displayName = user?.email?.split('@')[0] || 'Admin';

  return (
    <div className="mb-6 hidden items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-3.5 shadow-sm md:flex">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Admin portal</p>
        <p className="truncate text-sm font-semibold text-[#0d2344]">
          Welcome back, {displayName}
        </p>
      </div>
      <AdminNotificationBell />
    </div>
  );
}

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <SocketProvider>
      <div className="flex h-[100dvh] flex-col bg-[#eef2f6] md:flex-row md:gap-4 md:p-4">
        <header className="flex shrink-0 items-center justify-between border-b border-slate-200/80 bg-white px-4 py-3 shadow-sm md:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Open menu"
          >
            <IconMenu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <img src="/images/logo.png" alt="GoTrike" className="h-8 w-8 rounded-full bg-white p-0.5" />
            <span className="text-sm font-bold text-[#0d2344]">GoTrike Admin</span>
          </div>
          <AdminNotificationBell />
        </header>

        {sidebarOpen && (
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/40 md:hidden"
            aria-label="Close menu"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <div
          className={`fixed inset-y-0 left-0 z-50 w-[min(280px,85vw)] transition-transform duration-200 md:static md:z-auto md:w-[260px] md:shrink-0 md:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <Sidebar onNavigate={() => setSidebarOpen(false)} />
        </div>

        <main className="min-h-0 min-w-0 flex-1 overflow-auto px-4 py-5 md:rounded-2xl md:bg-white md:px-8 md:py-7 md:shadow-sm md:ring-1 md:ring-slate-200/60">
          <AdminTopBar />
          <Outlet />
        </main>
      </div>
    </SocketProvider>
  );
}
