import api from './api';
import type { AppNotification } from '@/types/notification';

const notificationService = {
  getNotifications: async (params?: { unread?: boolean; type?: string }): Promise<AppNotification[]> => {
    const query = new URLSearchParams();
    if (params?.unread) query.set('unread', 'true');
    if (params?.type) query.set('type', params.type);
    const suffix = query.toString() ? `?${query.toString()}` : '';
    const response = await api.get<{ success: boolean; data: AppNotification[] }>(`/notifications${suffix}`);
    return response.data.data;
  },

  markAsRead: async (notificationId: string): Promise<AppNotification> => {
    const response = await api.patch<{ success: boolean; data: AppNotification }>(
      `/notifications/${notificationId}/read`,
    );
    return response.data.data;
  },
};

export default notificationService;
