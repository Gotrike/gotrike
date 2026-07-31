import api from './api';

export interface ValidIdRecord {
  id: string;
  name: string;
  description?: string | null;
  is_active: boolean;
  created_at: string;
  usage_count: number;
}

export interface ValidIdInput {
  name: string;
  description?: string;
  isActive?: boolean;
}

const validIdsService = {
  getAll: async (): Promise<ValidIdRecord[]> => {
    const response = await api.get<{ success: boolean; data: ValidIdRecord[] }>(
      '/admin/valid-ids'
    );
    return response.data.data;
  },

  create: async (payload: ValidIdInput): Promise<ValidIdRecord> => {
    const response = await api.post<{ success: boolean; data: ValidIdRecord }>(
      '/admin/valid-ids',
      payload
    );
    return response.data.data;
  },

  update: async (id: string, payload: Partial<ValidIdInput>): Promise<ValidIdRecord> => {
    const response = await api.patch<{ success: boolean; data: ValidIdRecord }>(
      `/admin/valid-ids/${id}`,
      payload
    );
    return response.data.data;
  },

  remove: async (id: string): Promise<void> => {
    await api.delete(`/admin/valid-ids/${id}`);
  },
};

export default validIdsService;
