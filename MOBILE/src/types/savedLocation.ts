export interface SavedLocation {
  id: string;
  name: string;
  address?: string;
  latitude: number;
  longitude: number;
  created_at: string;
}

export interface SavedLocationRequest {
  name: string;
  address?: string;
  latitude: number;
  longitude: number;
}
