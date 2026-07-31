import api from './api';
import type { Booking } from '@/types/booking';

const bookingService = {
  getBookings: async (): Promise<Booking[]> => {
    try {
      const response = await api.get<{ success: boolean; data: Booking[] }>('/admin/bookings');
      return response.data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },

  getBookingById: async (id: string): Promise<Booking> => {
    try {
      const response = await api.get<{ success: boolean; data: Booking }>(`/admin/bookings/${id}`);
      return response.data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },
};

export default bookingService;
