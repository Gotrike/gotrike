const pool = require('../config/db');

const DEFAULT_SETTINGS = {
  base_fare: 25,
  base_distance_km: 2,
  additional_fare_per_km: 5,
};

function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** Pure fare calculation — mirrors MOBILE `utils/fare.ts`. */
function calculateFare(distanceKm, settings) {
  const baseFare = toNumber(settings.base_fare, DEFAULT_SETTINGS.base_fare);
  const baseDistanceKm = toNumber(settings.base_distance_km, DEFAULT_SETTINGS.base_distance_km);
  const additionalFarePerKm = toNumber(
    settings.additional_fare_per_km,
    DEFAULT_SETTINGS.additional_fare_per_km,
  );

  if (distanceKm <= baseDistanceKm) {
    return baseFare;
  }

  const extraKm = Math.ceil(distanceKm - baseDistanceKm);
  return baseFare + extraKm * additionalFarePerKm;
}

function resolveTripDistanceKm(booking, overrideKm) {
  const override = overrideKm != null ? Number(overrideKm) : null;
  if (override != null && Number.isFinite(override) && override > 0) {
    return override;
  }

  const googleMeters = Number(booking?.google_distance_meters);
  if (Number.isFinite(googleMeters) && googleMeters > 0) {
    return googleMeters / 1000;
  }

  const pickupLat = Number(booking?.pickup_latitude);
  const pickupLon = Number(booking?.pickup_longitude);
  const dropoffLat = Number(booking?.dropoff_latitude);
  const dropoffLon = Number(booking?.dropoff_longitude);

  if (
    [pickupLat, pickupLon, dropoffLat, dropoffLon].every(Number.isFinite)
  ) {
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

  const stored = Number(booking?.distance_km);
  if (Number.isFinite(stored) && stored > 0) {
    return stored;
  }

  return null;
}

async function getFareSettings() {
  const result = await pool.query(
    `SELECT id, base_fare, base_distance_km, additional_fare_per_km, updated_at
     FROM fare_settings
     ORDER BY updated_at DESC, id DESC
     LIMIT 1`,
  );

  if (result.rows.length === 0) {
    return { ...DEFAULT_SETTINGS, id: null, updated_at: null };
  }

  return result.rows[0];
}

async function updateFareSettings({ baseFare, baseDistanceKm, additionalFarePerKm }) {
  const base_fare = toNumber(baseFare, DEFAULT_SETTINGS.base_fare);
  const base_distance_km = toNumber(baseDistanceKm, DEFAULT_SETTINGS.base_distance_km);
  const additional_fare_per_km = toNumber(
    additionalFarePerKm,
    DEFAULT_SETTINGS.additional_fare_per_km,
  );

  const existing = await getFareSettings();

  if (existing.id) {
    const result = await pool.query(
      `UPDATE fare_settings
       SET base_fare = $1, base_distance_km = $2, additional_fare_per_km = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING id, base_fare, base_distance_km, additional_fare_per_km, updated_at`,
      [base_fare, base_distance_km, additional_fare_per_km, existing.id],
    );
    return result.rows[0];
  }

  const result = await pool.query(
    `INSERT INTO fare_settings (base_fare, base_distance_km, additional_fare_per_km)
     VALUES ($1, $2, $3)
     RETURNING id, base_fare, base_distance_km, additional_fare_per_km, updated_at`,
    [base_fare, base_distance_km, additional_fare_per_km],
  );
  return result.rows[0];
}

async function calculateFareForBooking(booking, overrideDistanceKm) {
  const settings = await getFareSettings();
  const distanceKm = resolveTripDistanceKm(booking, overrideDistanceKm);

  if (distanceKm == null || distanceKm <= 0) {
    throw new Error('Trip distance is unavailable for fare calculation');
  }

  const fare = calculateFare(distanceKm, settings);

  return {
    fare,
    distanceKm,
    settings: {
      baseFare: toNumber(settings.base_fare),
      baseDistanceKm: toNumber(settings.base_distance_km),
      additionalFarePerKm: toNumber(settings.additional_fare_per_km),
    },
  };
}

module.exports = {
  calculateFare,
  resolveTripDistanceKm,
  getFareSettings,
  updateFareSettings,
  calculateFareForBooking,
};
