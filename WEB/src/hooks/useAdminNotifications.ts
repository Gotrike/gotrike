import { useCallback, useEffect, useState } from 'react';
import notificationService from '@/services/notificationService';
import socketService from '@/services/socketService';
import { useSocket } from '@/contexts/SocketContext';
import type { AppNotification } from '@/types/notification';

export function useAdminNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const { lastActivity } = useSocket();

  const loadNotifications = useCallback(() => {
    return notificationService
      .getNotifications()
      .then(setNotifications)
      .catch(() => setNotifications([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (
      lastActivity &&
      ((lastActivity.type === 'booking' && lastActivity.action === 'created') ||
        (lastActivity.type === 'user' && lastActivity.action === 'registered') ||
        lastActivity.type === 'verification')
    ) {
      loadNotifications();
    }
  }, [lastActivity, loadNotifications]);

  useEffect(() => {
    const refresh = () => loadNotifications();
    socketService.onNotificationNew(refresh);
    socketService.onAdminNotification(refresh);
    return () => {
      socketService.removeListener('notification:new', refresh);
      socketService.removeListener('admin:notification', refresh);
    };
  }, [loadNotifications]);

  const markAsRead = async (notificationId: string) => {
    const updated = await notificationService.markAsRead(notificationId);
    setNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
    return updated;
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return {
    notifications,
    unreadCount,
    loading,
    loadNotifications,
    markAsRead,
  };
}
