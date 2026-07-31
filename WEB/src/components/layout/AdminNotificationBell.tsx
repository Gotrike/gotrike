import { useEffect, useRef, useState } from 'react';
import { IconBell } from '@/components/icons/Icons';
import AdminNotificationList from '@/components/layout/AdminNotificationList';
import { useAdminNotifications } from '@/hooks/useAdminNotifications';

export default function AdminNotificationBell() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { notifications, unreadCount, loading, markAsRead } = useAdminNotifications();

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleMarkRead = async (notificationId: string) => {
    try {
      await markAsRead(notificationId);
    } catch {
      // Non-blocking
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="true"
        className={`relative rounded-xl p-2.5 transition-colors ${
          open
            ? 'bg-emerald-50 text-[#0d2344] ring-1 ring-emerald-200'
            : 'text-slate-600 hover:bg-slate-100 hover:text-[#0d2344]'
        }`}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
      >
        <IconBell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="absolute right-0 top-full z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl shadow-slate-200/50 ring-1 ring-black/5"
          role="menu"
        >
          <div className="flex items-center justify-between border-b border-slate-100 bg-white px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-[#0d2344]">Notifications</p>
              {unreadCount > 0 && (
                <p className="text-xs text-slate-500">{unreadCount} unread</p>
              )}
            </div>
            {unreadCount > 0 && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                New
              </span>
            )}
          </div>

          <div className="max-h-[min(24rem,70vh)] overflow-y-auto">
            <AdminNotificationList
              notifications={notifications}
              loading={loading}
              compact
              onMarkRead={handleMarkRead}
              onNavigate={() => setOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
