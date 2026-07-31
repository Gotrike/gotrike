export interface Booking {
  id: string;
  passenger_id: string;
  driver_id?: string;
  vehicle_id?: string;
  pickup_address: string;
  dropoff_address: string;
  pickup_latitude?: number;
  pickup_longitude?: number;
  dropoff_latitude?: number;
  dropoff_longitude?: number;
  fare?: number;
  fare_is_estimated?: boolean;
  distance_km?: number;
  google_distance_meters?: number;
  google_duration_seconds?: number;
  route_polyline?: string;
  status: 'pending' | 'accepted' | 'arriving' | 'picked_up' | 'completed' | 'cancelled';
  booked_at: string;
  completed_at?: string;
  driver_first_name?: string;
  driver_last_name?: string;
  driver_profile_picture?: string;
  passenger_first_name?: string;
  passenger_last_name?: string;
  passenger_profile_picture?: string;
}
