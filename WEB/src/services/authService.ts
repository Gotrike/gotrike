import api from './api';
import type { AuthResponse, LoginCredentials, User, AdminRegisterData } from '@/types/user';

const authService = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    try {
      const response = await api.post<AuthResponse>('/auth/login', credentials);
      if (response.data.data.token) {
        localStorage.setItem('authToken', response.data.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.data.user));
      }
      return response.data;
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },

  register: async (data: AdminRegisterData): Promise<AuthResponse> => {
    try {
      const response = await api.post<AuthResponse>('/admin/auth/register', data);
      if (response.data.data.token) {
        localStorage.setItem('authToken', response.data.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.data.user));
      }
      return response.data;
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },

  getCurrentUser: async (): Promise<User> => {
    try {
      const response = await api.get<{ success: boolean; data: User }>('/auth/me');
      const user = response.data.data;
      localStorage.setItem('user', JSON.stringify(user));
      return user;
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },

  logout: () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
  },

  getToken: () => localStorage.getItem('authToken'),

  isAuthenticated: () => !!localStorage.getItem('authToken'),

  getUser: (): User | null => {
    const user = localStorage.getItem('user');
    return user ? (JSON.parse(user) as User) : null;
  },

  isAdmin: () => authService.getUser()?.role === 'admin',

  updatePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
    try {
      await api.put('/auth/password', { currentPassword, newPassword });
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },
};

export default authService;
