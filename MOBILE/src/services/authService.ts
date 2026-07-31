import api from './api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { readAsStringAsync } from 'expo-file-system/legacy';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface ValidId {
  id: string;
  name: string;
  description?: string | null;
}

export interface RegisterData {
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  role: 'passenger' | 'driver';
  firstName: string;
  middleName?: string;
  lastName: string;
  birthdate?: string;
  address?: string;
  validIdId?: string;
  idNumber?: string;
  idFrontImageUrl?: string;
  idBackImageUrl?: string;
  idExpirationDate?: string;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data?: {
    token: string;
    user: {
      id: string;
      email: string;
      phone: string;
      role: string;
      isVerified: boolean;
    };
  };
}

export interface User {
  id: string;
  email: string;
  phone: string;
  role: string;
  isVerified: boolean;
  createdAt?: string;
  profile?: {
    firstName: string;
    middleName?: string;
    lastName: string;
    birthdate?: string;
    address?: string;
    idNumber?: string;
    validIdId?: string;
    idExpirationDate?: string;
    idFrontImageUrl?: string;
    idBackImageUrl?: string;
    isVerified?: boolean;
    profilePicture?: string;
    isOnline?: boolean;
  };
  driverStats?: {
    averageRating: number;
    reviewCount: number;
  };
}

export const MOBILE_ALLOWED_ROLES = ['passenger', 'driver'] as const;

export function isMobileAllowedRole(role: string | undefined | null): boolean {
  return MOBILE_ALLOWED_ROLES.includes(role as (typeof MOBILE_ALLOWED_ROLES)[number]);
}

async function clearStoredAuth() {
  await AsyncStorage.removeItem('authToken');
  await AsyncStorage.removeItem('user');
}

const authService = {
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    try {
      const response = await api.post<AuthResponse>('/auth/login', credentials);
      const role = response.data.data?.user?.role;
      if (role && !isMobileAllowedRole(role)) {
        await clearStoredAuth();
        throw {
          success: false,
          message: 'Admin accounts can only sign in on the web dashboard.',
        };
      }
      if (response.data.data?.token) {
        await AsyncStorage.setItem('authToken', response.data.data.token);
        await AsyncStorage.setItem('user', JSON.stringify(response.data.data.user));
      }
      return response.data;
    } catch (error: any) {
      throw error.response?.data || error.message || error;
    }
  },

  register: async (data: RegisterData): Promise<AuthResponse> => {
    try {
      const response = await api.post<AuthResponse>('/auth/register', data);
      if (response.data.data?.token) {
        await AsyncStorage.setItem('authToken', response.data.data.token);
        await AsyncStorage.setItem('user', JSON.stringify(response.data.data.user));
      }
      return response.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  getValidIds: async (role?: 'passenger' | 'driver'): Promise<ValidId[]> => {
    try {
      const response = await api.get<{ success: boolean; data: ValidId[] }>('/auth/valid-ids', {
        params: role ? { role } : undefined,
      });
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  getCurrentUser: async (): Promise<User> => {
    try {
      const response = await api.get<{ success: boolean; data: User }>('/auth/me');
      const user = response.data.data;
      if (!isMobileAllowedRole(user.role)) {
        await clearStoredAuth();
        throw {
          success: false,
          message: 'Admin accounts can only sign in on the web dashboard.',
        };
      }
      return user;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  logout: async (): Promise<void> => {
    await AsyncStorage.removeItem('authToken');
    await AsyncStorage.removeItem('user');
  },

  getToken: async (): Promise<string | null> => {
    return AsyncStorage.getItem('authToken');
  },

  isAuthenticated: async (): Promise<boolean> => {
    const token = await AsyncStorage.getItem('authToken');
    return !!token;
  },

  verifyEmail: async (email: string, code: string): Promise<AuthResponse> => {
    try {
      const response = await api.post<AuthResponse>('/auth/verify-email', { email, code });
      if (response.data.data?.token) {
        await AsyncStorage.setItem('authToken', response.data.data.token);
        await AsyncStorage.setItem('user', JSON.stringify(response.data.data.user));
      }
      return response.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  uploadImage: async (imageUri: string): Promise<{ success: boolean; url: string }> => {
    try {
      if (!imageUri || typeof imageUri !== 'string') {
        throw new Error(`Invalid image URI: ${typeof imageUri}`);
      }

      console.log('Reading image from:', imageUri);
      const base64 = await readAsStringAsync(imageUri, {
        encoding: 'base64',
      });

      if (!base64) {
        throw new Error('Failed to convert image to base64');
      }

      console.log('Image converted to base64, uploading...');
      console.log('Upload endpoint:', '/upload/image');
      
      const response = await api.post<{ success: boolean; url: string }>('/upload/image', {
        imageBase64: base64,
        fileName: `image_${Date.now()}.jpg`,
      });

      console.log('Upload response:', response.data);
      if (response.data && response.data.success && response.data.url) {
        return response.data;
      } else {
        throw new Error('Invalid response from upload endpoint');
      }
    } catch (error: any) {
      let errorMsg = 'Image upload failed';
      
      if (error.message?.includes('Network Error')) {
        errorMsg = 'Network Error: Cannot connect to server. Please check:\n1. Backend server is running on port 3000\n2. API_URL in .env.local is correct for your device\n3. Device can reach the backend server';
        console.error('NETWORK ERROR - Check your API_URL configuration:', error);
      } else if (error.code === 'ECONNREFUSED') {
        errorMsg = 'Connection Refused: Backend server is not running or not accessible at the configured URL';
        console.error('CONNECTION REFUSED:', error);
      } else if (error.response) {
        errorMsg = error.response?.data?.message || error.response?.statusText || 'Server error';
        console.error('Upload server error:', error.response?.status, error.response?.data);
      } else {
        errorMsg = typeof error === 'string' ? error : error?.message || 'Image upload failed';
        console.error('Upload error:', error);
      }
      
      console.error('Upload image error:', errorMsg, error);
      throw new Error(errorMsg);
    }
  },

  updateProfile: async (data: {
    idFrontImageUrl?: string;
    idBackImageUrl?: string;
    profilePicture?: string | null;
    firstName?: string;
    middleName?: string | null;
    lastName?: string;
    address?: string | null;
    phone?: string;
    validIdId?: string;
    idNumber?: string;
    idExpirationDate?: string;
  }): Promise<AuthResponse> => {
    try {
      const response = await api.patch<AuthResponse>('/auth/profile', data);
      return response.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  deleteAccount: async (password: string): Promise<AuthResponse> => {
    try {
      const response = await api.delete<AuthResponse>('/auth/account', {
        data: { password },
      });
      await clearStoredAuth();
      return response.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  toggleDriverOnline: async (payload: {
    isOnline: boolean;
    latitude?: number;
    longitude?: number;
  }): Promise<{ success: boolean; data: { is_online: boolean } }> => {
    try {
      const response = await api.patch<{ success: boolean; data: { is_online: boolean } }>(
        '/auth/driver/online', payload
      );
      return response.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },
};

export default authService;
