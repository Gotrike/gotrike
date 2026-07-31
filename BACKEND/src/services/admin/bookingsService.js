const pool = require('../../config/db');
const fareService = require('../fareService');

function withDisplayFare(booking, settings) {
  const storedFare = booking.fare != null ? Number(booking.fare) : null;
  if (storedFare != null && Number.isFinite(storedFare)) {
    return { ...booking, fare: storedFare, fare_is_estimated: false };
  }

  const distanceKm = fareService.resolveTripDistanceKm(booking);
  if (distanceKm != null && distanceKm > 0) {
    return {
      ...booking,
      fare: fareService.calculateFare(distanceKm, settings),
      fare_is_estimated: true,
    };
  }

  return { ...booking, fare: null, fare_is_estimated: false };
}

const getAllBookings = async () => {
  const settings = await fareService.getFareSettings();
  const result = await pool.query(
    `SELECT b.*,
      pp.first_name AS passenger_first_name,
      pp.last_name AS passenger_last_name,
      pp.profile_picture AS passenger_profile_picture,
      dp.first_name AS driver_first_name,
      dp.last_name AS driver_last_name,
      dp.profile_picture AS driver_profile_picture
    FROM bookings b
    LEFT JOIN passenger_profiles pp ON b.passenger_id = pp.user_id
    LEFT JOIN driver_profiles dp ON b.driver_id = dp.user_id
    ORDER BY b.booked_at DESC`
  );
  return result.rows.map((row) => withDisplayFare(row, settings));
};

const getBookingById = async (id) => {
  const settings = await fareService.getFareSettings();
  const result = await pool.query(
    `SELECT b.*,
      pp.first_name AS passenger_first_name,
      pp.last_name AS passenger_last_name,
      pp.profile_picture AS passenger_profile_picture,
      dp.first_name AS driver_first_name,
      dp.last_name AS driver_last_name,
      dp.profile_picture AS driver_profile_picture
    FROM bookings b
    LEFT JOIN passenger_profiles pp ON b.passenger_id = pp.user_id
    LEFT JOIN driver_profiles dp ON b.driver_id = dp.user_id
    WHERE b.id = $1`,
    [id]
  );

  if (result.rows.length === 0) return null;

  const booking = withDisplayFare(result.rows[0], settings);

  const history = await pool.query(
    'SELECT * FROM booking_status_history WHERE booking_id = $1 ORDER BY created_at',
    [id]
  );

  return { ...booking, status_history: history.rows };
};

module.exports = {
  getAllBookings,
  getBookingById,
};
