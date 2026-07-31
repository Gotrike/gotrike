import { Link } from 'react-router-dom';
import { IconBell } from '@/components/icons/Icons';
import type { AppNotification } from '@/types/notification';

function getNotificationLink(notification: AppNotification): string | null {
  if (notification.type === 'new_user_registration') return '/dashboard/users';
  if (notification.type === 'ride_request') return '/dashboard/bookings';
  if (notification.reference_id && notification.type?.includes('booking')) {
    return '/dashboard/bookings';
  }
  return notification.reference_id ? '/dashboard/bookings' : null;
}

function getLinkLabel(notification: AppNotification): string {
  if (notification.type === 'new_user_registration') return 'View users';
  if (notification.type === 'ride_request') return 'View bookings';
  return 'View details';
}

interface AdminNotificationListProps {
  notifications: AppNotification[];
  loading: boolean;
  compact?: boolean;
  onMarkRead: (id: string) => void;
  onNavigate?: () => void;
}

export default function AdminNotificationList({
  notifications,
  loading,
  compact = false,
  onMarkRead,
  onNavigate,
}: AdminNotificationListProps) {
  if (loading) {
    return (
      <p className={`text-center text-sm text-slate-500 ${compact ? 'py-6' : 'py-8'}`}>
        Loading notifications...
      </p>
    );
  }

  if (notifications.length === 0) {
    return (
      <div className={`flex flex-col items-center text-center ${compact ? 'py-8' : 'py-10'}`}>
        <IconBell className="h-9 w-9 text-slate-300" />
        <p className="mt-2 text-sm text-slate-500">No notifications yet.</p>
      </div>
    );
  }

  return (
    <ul className={`flex flex-col ${compact ? 'gap-0 divide-y divide-slate-100' : 'gap-2'}`}>
      {notifications.map((notification) => {
        const link = getNotificationLink(notification);
        return (
          <li
            key={notification.id}
            className={
              compact
                ? `px-4 py-3 transition-colors hover:bg-slate-50/80 ${
                    !notification.is_read ? 'bg-emerald-50/30' : ''
                  }`
                : `rounded-xl border px-4 py-3 ${
                    notification.is_read
                      ? 'border-slate-100 bg-slate-50/50'
                      : 'border-emerald-200 bg-emerald-50/40'
                  }`
            }
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {!notification.is_read && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden />
                  )}
                  <p className="text-sm font-semibold text-slate-800">{notification.title}</p>
                  {notification.type && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-slate-600">
                      {notification.type.replace(/_/g, ' ')}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 line-clamp-2 text-sm leading-5 text-slate-600">
                  {notification.message}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {new Date(notification.created_at).toLocaleString()}
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-1.5">
                {link && (
                  <Link
                    to={link}
                    onClick={() => {
                      if (!notification.is_read) onMarkRead(notification.id);
                      onNavigate?.();
                    }}
                    className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-50"
                  >
                    {getLinkLabel(notification)}
                  </Link>
                )}
                {!notification.is_read && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(notification.id)}
                    className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-500 hover:bg-white hover:text-slate-700"
                  >
                    Mark read
                  </button>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
