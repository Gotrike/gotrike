export interface BookingRequest {
  pickupAddress: string;
  dropoffAddress: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropoffLatitude?: number;
  dropoffLongitude?: number;
  googleDistanceMeters?: number;
  googleDurationSeconds?: number;
  routePolyline?: string;
}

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
  driver_phone?: string;
  passenger_first_name?: string;
  passenger_last_name?: string;
  passenger_profile_picture?: string;
  passenger_phone?: string;
  passenger_requested_you?: boolean;
  direct_request_id?: string;
  passenger_review_rating?: number;
  passenger_review_comment?: string;
}

export interface NearbyDriver {
  user_id: string;
  first_name: string;
  last_name: string;
  profile_picture?: string;
  current_latitude?: number;
  current_longitude?: number;
  plate_number?: string;
  color?: string;
  capacity?: number;
  distance_km: number;
  request_id?: string;
  request_status?: string;
  request_initiator?: 'passenger' | 'driver';
}

export interface RideRequest {
  id: string;
  booking_id: string;
  driver_id: string;
  passenger_id: string;
  initiator: 'passenger' | 'driver';
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'expired';
  message?: string;
  created_at: string;
  responded_at?: string;
  driver_first_name?: string;
  driver_last_name?: string;
  driver_profile_picture?: string;
  driver_latitude?: number;
  driver_longitude?: number;
  passenger_first_name?: string;
  passenger_last_name?: string;
  passenger_profile_picture?: string;
  pickup_address?: string;
  dropoff_address?: string;
  pickup_latitude?: number;
  pickup_longitude?: number;
  dropoff_latitude?: number;
  dropoff_longitude?: number;
  booking_status?: string;
  vehicle_plate_number?: string;
  vehicle_color?: string;
}
