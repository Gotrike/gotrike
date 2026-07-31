import api from './api';
import { SavedLocation, SavedLocationRequest } from '../types/savedLocation';

const savedLocationService = {
  getSavedLocations: async (): Promise<SavedLocation[]> => {
    try {
      const response = await api.get<{ success: boolean; data: SavedLocation[] }>('/saved-locations');
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  createSavedLocation: async (data: SavedLocationRequest): Promise<SavedLocation> => {
    try {
      const response = await api.post<{ success: boolean; data: SavedLocation }>('/saved-locations', data);
      return response.data.data;
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },

  deleteSavedLocation: async (id: string): Promise<void> => {
    try {
      await api.delete(`/saved-locations/${id}`);
    } catch (error: any) {
      throw error.response?.data || error.message;
    }
  },
};

export default savedLocationService;
