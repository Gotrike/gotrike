import api from './api';
import { FareSettings } from '../types/fare';

const fareService = {
  getSettings: async (): Promise<FareSettings> => {
    try {
      const response = await api.get<{ success: boolean; data: FareSettings }>('/fare/settings');
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },
};

export default fareService;
