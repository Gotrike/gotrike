import { Booking } from '../types/booking';
import { FareSettings, TripFareQuote } from '../types/fare';

export const DEFAULT_FARE_SETTINGS: FareSettings = {
  baseFare: 25,
  baseDistanceKm: 2,
  additionalFarePerKm: 5,
};

/** Pure fare calculation — mirrors BACKEND `services/fareService.js`. */
export function calculateFare(distanceKm: number, settings: FareSettings): number {
  const { baseFare, baseDistanceKm, additionalFarePerKm } = settings;

  if (distanceKm <= baseDistanceKm) {
    return baseFare;
  }

  const extraKm = Math.ceil(distanceKm - baseDistanceKm);
  return baseFare + extraKm * additionalFarePerKm;
}

export function resolveTripDistanceKm(booking: Booking): number | null {
  const googleMeters = Number(booking.google_distance_meters);
  if (Number.isFinite(googleMeters) && googleMeters > 0) {
    return googleMeters / 1000;
  }

  const pickupLat = Number(booking.pickup_latitude);
  const pickupLon = Number(booking.pickup_longitude);
  const dropoffLat = Number(booking.dropoff_latitude);
  const dropoffLon = Number(booking.dropoff_longitude);

  if ([pickupLat, pickupLon, dropoffLat, dropoffLon].every(Number.isFinite)) {
    const R = 6371;
    const φ1 = (pickupLat * Math.PI) / 180;
    const φ2 = (dropoffLat * Math.PI) / 180;
    const Δφ = ((dropoffLat - pickupLat) * Math.PI) / 180;
    const Δλ = ((dropoffLon - pickupLon) * Math.PI) / 180;
    const x =
      Math.sin(Δφ / 2) ** 2 +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  }

  const stored = Number(booking.distance_km);
  if (Number.isFinite(stored) && stored > 0) {
    return stored;
  }

  return null;
}

export function quoteTripFare(booking: Booking, settings: FareSettings): TripFareQuote | null {
  const distanceKm = resolveTripDistanceKm(booking);
  if (distanceKm == null || distanceKm <= 0) {
    return null;
  }

  return {
    distanceKm,
    fare: calculateFare(distanceKm, settings),
    settings,
  };
}

export function formatPeso(amount: number): string {
  return `₱${Math.round(amount)}`;
}

export function formatTripDistanceKm(distanceKm: number): string {
  return `${distanceKm.toFixed(1)} km`;
}
