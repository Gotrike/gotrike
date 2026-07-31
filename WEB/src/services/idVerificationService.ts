import api from './api';

export interface IdVerificationProfile {
  user_id: string;
  role: 'passenger' | 'driver';
  first_name?: string;
  middle_name?: string;
  last_name?: string;
  birthdate?: string;
  address?: string;
  profile_picture?: string;
  email?: string;
  phone?: string;
  id_number?: string;
  valid_id_name?: string;
  id_expiration_date?: string;
  id_front_image_url?: string;
  id_back_image_url?: string;
  is_verified?: boolean;
  account_verified?: boolean;
  account_active?: boolean;
  account_created_at?: string;
  profile_created_at?: string;
  is_online?: boolean;
}

const idVerificationService = {
  getPendingProfiles: async (): Promise<IdVerificationProfile[]> => {
    try {
      const response = await api.get<{ success: boolean; data: IdVerificationProfile[] }>(
        '/admin/id-verification/pending'
      );
      return response.data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },

  getUserProfile: async (
    userId: string,
    role: 'passenger' | 'driver'
  ): Promise<IdVerificationProfile> => {
    try {
      const response = await api.get<{ success: boolean; data: IdVerificationProfile }>(
        `/admin/id-verification/${userId}`,
        { params: { role } }
      );
      return response.data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },

  verifyProfile: async (
    userId: string,
    role: 'passenger' | 'driver',
    status: 'approved' | 'rejected',
    notes?: string
  ) => {
    try {
      const response = await api.post<{ success: boolean; data: unknown }>(
        '/admin/id-verification/verify',
        { userId, role, status, notes }
      );
      return response.data.data;
    } catch (error: unknown) {
      const err = error as { response?: { data: unknown }; message?: string };
      throw err.response?.data || err.message;
    }
  },
};

export default idVerificationService;
