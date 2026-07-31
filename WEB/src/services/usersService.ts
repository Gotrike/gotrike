import api from './api';

export interface AdminUser {
  id: string;
  email: string;
  phone: string;
  role: 'passenger' | 'driver' | 'admin';
  is_verified: boolean;
  is_active: boolean;
  created_at: string;
  passenger_first_name?: string;
  passenger_last_name?: string;
  passenger_profile_picture?: string;
  driver_first_name?: string;
  driver_last_name?: string;
  driver_profile_picture?: string;
}

const usersService = {
  getUsers: async (params?: { role?: string; search?: string }): Promise<AdminUser[]> => {
    try {
      const response = await api.get<{ success: boolean; data: AdminUser[] }>('/admin/users', {
        params,
      });
      return response.data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },

  getUserById: async (id: string): Promise<AdminUser> => {
    try {
      const response = await api.get<{ success: boolean; data: AdminUser }>(`/admin/users/${id}`);
      return response.data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },

  createUser: async (data: {
    email: string;
    phone: string;
    password: string;
    role: 'passenger' | 'driver';
    firstName?: string;
    lastName?: string;
  }): Promise<AdminUser> => {
    try {
      const response = await api.post<{ success: boolean; data: AdminUser }>('/admin/users', data);
      return response.data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data: { message?: string } }; message?: string };
      throw new Error(err.response?.data?.message || err.message || 'Failed to create user');
    }
  },

  deleteUser: async (id: string): Promise<void> => {
    try {
      await api.delete(`/admin/users/${id}`);
    } catch (error: unknown) {
      const err = error as { response?: { data: { message?: string } }; message?: string };
      throw new Error(err.response?.data?.message || err.message || 'Failed to delete user');
    }
  },
};

export default usersService;
