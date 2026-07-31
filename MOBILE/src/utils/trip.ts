import { Booking } from '../types/booking';

export function formatEta(durationSeconds: number | null | undefined): string | null {
  if (durationSeconds == null || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return null;
  }

  const mins = Math.max(1, Math.round(durationSeconds / 60));
  if (mins < 60) {
    return `${mins} min`;
  }

  const hours = Math.floor(mins / 60);
  const remainder = mins % 60;
  return remainder > 0 ? `${hours} hr ${remainder} min` : `${hours} hr`;
}

export function resolveTripEtaSeconds(booking: Booking): number | null {
  const stored = Number(booking.google_duration_seconds);
  if (Number.isFinite(stored) && stored > 0) {
    return stored;
  }
  return null;
}

/** Full pickup → dropoff ETA label vs live leg ETA while driver is moving. */
export function resolveEtaLabel(status: string): string {
  if (status === 'arriving') return 'Pickup ETA';
  if (status === 'picked_up') return 'Dropoff ETA';
  return 'Trip ETA';
}

export function usesLiveLegEta(status: string): boolean {
  return status === 'arriving' || status === 'picked_up';
}

export function resolveLegEtaDestination(booking: Booking): { latitude: number; longitude: number } | null {
  const pickupLat = Number(booking.pickup_latitude);
  const pickupLon = Number(booking.pickup_longitude);
  const dropoffLat = Number(booking.dropoff_latitude);
  const dropoffLon = Number(booking.dropoff_longitude);

  if (booking.status === 'arriving') {
    if (!Number.isFinite(pickupLat) || !Number.isFinite(pickupLon)) return null;
    return { latitude: pickupLat, longitude: pickupLon };
  }

  if (booking.status === 'picked_up') {
    if (!Number.isFinite(dropoffLat) || !Number.isFinite(dropoffLon)) return null;
    return { latitude: dropoffLat, longitude: dropoffLon };
  }

  return null;
}

export function canRateDriver(booking: Booking): boolean {
  return (
    booking.status === 'completed' &&
    Boolean(booking.driver_id) &&
    booking.passenger_review_rating == null
  );
}

export function isAlreadyReviewedError(error: unknown): boolean {
  const message =
    typeof error === 'string'
      ? error
      : (error as { message?: string })?.message || '';
  return /already reviewed/i.test(message);
}

export function getDriverDisplayName(booking: Booking): string {
  return `${booking.driver_first_name || 'Driver'} ${booking.driver_last_name || ''}`.trim();
}
