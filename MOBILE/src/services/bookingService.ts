import api from './api';
import { Booking, BookingRequest, NearbyDriver, RideRequest } from '../types/booking';

const bookingService = {
  createBooking: async (data: BookingRequest): Promise<Booking> => {
    try {
      const response = await api.post<{ success: boolean; data: Booking }>('/bookings', data);
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  getBookings: async (): Promise<Booking[]> => {
    try {
      const response = await api.get<{ success: boolean; data: Booking[] }>('/bookings');
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  getAvailableBookings: async (): Promise<Booking[]> => {
    try {
      const response = await api.get<{ success: boolean; data: Booking[] }>('/bookings/available');
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  getBookingById: async (id: string): Promise<Booking> => {
    try {
      const response = await api.get<{ success: boolean; data: Booking }>(`/bookings/${id}`);
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  updateStatus: async (id: string, status: string, extras?: { fare?: number; distanceKm?: number }): Promise<Booking> => {
    try {
      const response = await api.patch<{ success: boolean; data: Booking }>(`/bookings/${id}/status`, { status, ...extras });
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  getActiveBooking: async (): Promise<Booking | null> => {
    try {
      const response = await api.get<{ success: boolean; data: Booking[] }>('/bookings');
      const active = (response.data.data || []).find(
        (b) => !['completed', 'cancelled'].includes(b.status)
      );
      return active || null;
    } catch {
      return null;
    }
  },

  cancelBooking: async (id: string, reason?: string): Promise<Booking> => {
    try {
      const response = await api.patch<{ success: boolean; data: Booking }>(`/bookings/${id}/cancel`, { reason });
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  getNearbyDrivers: async (bookingId: string): Promise<NearbyDriver[]> => {
    try {
      const response = await api.get<{ success: boolean; data: NearbyDriver[] }>(
        `/bookings/${bookingId}/nearby-drivers`
      );
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  getBookingRideRequests: async (bookingId: string): Promise<RideRequest[]> => {
    try {
      const response = await api.get<{ success: boolean; data: RideRequest[] }>(
        `/bookings/${bookingId}/ride-requests`
      );
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  getDriverIncomingRequests: async (): Promise<RideRequest[]> => {
    try {
      const response = await api.get<{ success: boolean; data: RideRequest[] }>(
        '/ride-requests/incoming'
      );
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  requestDriver: async (bookingId: string, driverId: string): Promise<RideRequest> => {
    try {
      const response = await api.post<{ success: boolean; data: RideRequest }>(
        `/bookings/${bookingId}/request-driver`,
        { driverId }
      );
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  offerRide: async (bookingId: string): Promise<RideRequest> => {
    try {
      const response = await api.post<{ success: boolean; data: RideRequest }>(
        `/bookings/${bookingId}/offer`
      );
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  cancelOffer: async (bookingId: string): Promise<void> => {
    try {
      await api.delete(`/bookings/${bookingId}/offer`);
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  getDriverOutgoingOffers: async (): Promise<RideRequest[]> => {
    try {
      const response = await api.get<{ success: boolean; data: RideRequest[] }>(
        '/ride-requests/outgoing'
      );
      return response.data.data;
    } catch {
      return [];
    }
  },

  respondToRideRequest: async (requestId: string, action: 'accept' | 'reject'): Promise<void> => {
    try {
      await api.patch(`/ride-requests/${requestId}/respond`, { action });
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  submitDriverReview: async (
    bookingId: string,
    rating: number,
    comment?: string,
  ): Promise<{ id: string; rating: number; comment: string | null }> => {
    try {
      const response = await api.post<{
        success: boolean;
        data: { id: string; rating: number; comment: string | null };
      }>(`/bookings/${bookingId}/review`, { rating, comment });
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },
};

export default bookingService;
