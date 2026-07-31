import api from './api';

export interface DashboardStats {
  bookings: {
    total: number;
    active: number;
    pending: number;
    completed: number;
    cancelled: number;
  };
  users: { total: number; passengers: number; drivers: number };
  pendingVerifications: number;
  onlineDrivers: number;
}

export interface ChartDataPoint {
  label: string;
  completed: number;
  cancelled: number;
}

export interface DriverLeader {
  user_id: string;
  first_name?: string;
  last_name?: string;
  profile_picture?: string;
  completed_trips?: number;
  total_fare?: number;
  average_rating?: number;
  review_count?: number;
}

export interface DriverLeadersData {
  topDrivers: DriverLeader[];
  topRatedDrivers: DriverLeader[];
}

const dashboardService = {
  getStats: async (): Promise<DashboardStats> => {
    try {
      const response = await api.get<{ success: boolean; data: DashboardStats }>(
        '/admin/dashboard/stats'
      );
      return response.data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },

  getWeeklyBookings: async (): Promise<ChartDataPoint[]> => {
    const response = await api.get<{ success: boolean; data: ChartDataPoint[] }>(
      '/admin/dashboard/weekly-bookings'
    );
    return response.data.data;
  },

  getDriverLeaders: async (): Promise<DriverLeadersData> => {
    const response = await api.get<{ success: boolean; data: DriverLeadersData }>(
      '/admin/dashboard/driver-leaders'
    );
    return response.data.data;
  },
};

export default dashboardService;
