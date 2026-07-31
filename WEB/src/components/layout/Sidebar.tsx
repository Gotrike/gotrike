import { useCallback, useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import authService from '@/services/authService';
import dashboardService from '@/services/dashboardService';
import { useSocket } from '@/contexts/SocketContext';
import {
  IconBookings,
  IconIdVerification,
  IconLogout,
  IconOverview,
  IconSettings,
  IconUsers,
  IconValidIds,
} from '@/components/icons/Icons';

const navItems = [
  { to: '/dashboard/overview', label: 'Overview', Icon: IconOverview },
  { to: '/dashboard/bookings', label: 'Bookings', Icon: IconBookings },
  { to: '/dashboard/users', label: 'Users', Icon: IconUsers },
  {
    to: '/dashboard/id-verification',
    label: 'Verification',
    Icon: IconIdVerification,
    showPendingCount: true,
  },
  { to: '/dashboard/valid-ids', label: 'Valid IDs', Icon: IconValidIds },
  { to: '/dashboard/settings', label: 'Settings', Icon: IconSettings },
];

interface SidebarProps {
  onNavigate?: () => void;
}

export default function Sidebar({ onNavigate }: SidebarProps) {
  const user = authService.getUser();
  const { lastActivity } = useSocket();
  const [pendingVerifications, setPendingVerifications] = useState(0);

  const loadPendingCount = useCallback(() => {
    dashboardService
      .getStats()
      .then((stats) => setPendingVerifications(stats.pendingVerifications))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadPendingCount();
  }, [loadPendingCount]);

  useEffect(() => {
    if (lastActivity) {
      loadPendingCount();
    }
  }, [lastActivity, loadPendingCount]);

  const handleLogout = () => {
    authService.logout();
    window.location.href = '/login';
  };

  return (
    <aside className="flex h-full w-full flex-col overflow-hidden rounded-none bg-gradient-to-b from-[#0d2344] via-[#0b1b36] to-[#061122] text-blue-100 shadow-xl ring-1 ring-white/10 md:rounded-3xl">
      <div className="shrink-0 border-b border-white/5 px-6 py-6">
        <div className="flex items-center gap-3">
          <div className="relative">
            <img
              src="/images/logo.png"
              alt="GoTrike"
              className="h-12 w-12 rounded-full bg-white p-1 shadow-md ring-2 ring-blue-500/30"
            />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-[#0d2344]">
              <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-base font-extrabold tracking-wide text-white">GoTrike</p>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-400">Admin Portal</p>
          </div>
        </div>
      </div>

      <nav className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-4 py-6">
        <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-blue-400/70">
          Menu
        </p>
        {navItems.map(({ to, label, Icon, showPendingCount }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200 ${
                isActive
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/15 ring-1 ring-blue-500/30'
                  : 'text-blue-200 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-xl transition-colors duration-200 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-white/5 text-blue-300 group-hover:text-white group-hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <span className="flex-1">{label}</span>
                {showPendingCount && pendingVerifications > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1.5 text-[11px] font-bold leading-none text-amber-950 shadow-sm animate-bounce">
                    {pendingVerifications > 99 ? '99+' : pendingVerifications}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto shrink-0 border-t border-white/5 p-5">
        <div className="mb-4 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 backdrop-blur-sm">
          <p className="truncate text-xs font-semibold text-white">{user?.email}</p>
          <div className="mt-1 flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
            <p className="text-[10px] font-bold uppercase tracking-wider text-blue-300">{user?.role ?? 'admin'}</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-2xl bg-white/0 px-4 py-3 text-sm font-medium text-blue-200 transition-all duration-200 hover:bg-white/5 hover:text-white"
        >
          <IconLogout className="h-[18px] w-[18px] text-blue-300 group-hover:text-white" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
