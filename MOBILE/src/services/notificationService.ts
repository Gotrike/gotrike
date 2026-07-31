import api from './api';
import { AppNotification } from '../types/notification';

const notificationService = {
  getNotifications: async (params?: { unread?: boolean; type?: string }): Promise<AppNotification[]> => {
    try {
      const query = new URLSearchParams();
      if (params?.unread) query.set('unread', 'true');
      if (params?.type) query.set('type', params.type);
      const suffix = query.toString() ? `?${query.toString()}` : '';
      const response = await api.get<{ success: boolean; data: AppNotification[] }>(`/notifications${suffix}`);
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  markAsRead: async (notificationId: string): Promise<AppNotification> => {
    try {
      const response = await api.patch<{ success: boolean; data: AppNotification }>(
        `/notifications/${notificationId}/read`,
      );
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  markReadByReference: async (referenceId: string, type?: string): Promise<AppNotification[]> => {
    try {
      const suffix = type ? `?type=${encodeURIComponent(type)}` : '';
      const response = await api.patch<{ success: boolean; data: AppNotification[] }>(
        `/notifications/reference/${referenceId}/read${suffix}`,
      );
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },
};

export default notificationService;
