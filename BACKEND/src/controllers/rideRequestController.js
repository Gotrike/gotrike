const pool = require('../config/db');
const { emitToUser, emitToRole } = require('../utils/socketEmitter');
const notificationService = require('../services/notificationService');

const RIDE_REQUEST_SELECT = `
  rr.*,
  dp.first_name AS driver_first_name,
  dp.last_name AS driver_last_name,
  dp.profile_picture AS driver_profile_picture,
  dp.current_latitude AS driver_latitude,
  dp.current_longitude AS driver_longitude,
  pp.first_name AS passenger_first_name,
  pp.last_name AS passenger_last_name,
  pp.profile_picture AS passenger_profile_picture,
  b.pickup_address,
  b.dropoff_address,
  b.pickup_latitude,
  b.pickup_longitude,
  b.dropoff_latitude,
  b.dropoff_longitude,
  b.status AS booking_status,
  v.plate_number AS vehicle_plate_number,
  v.color AS vehicle_color
`;

const getBookingForUser = async (bookingId, userId, role) => {
  const result = await pool.query(
    `SELECT * FROM bookings WHERE id = $1`,
    [bookingId]
  );
  if (result.rows.length === 0) return null;
  const booking = result.rows[0];
  if (role === 'passenger' && booking.passenger_id !== userId) return null;
  if (role === 'driver' && booking.driver_id && booking.driver_id !== userId) {
    // Allow drivers to view pending unassigned bookings
    if (!(booking.status === 'pending' && !booking.driver_id)) return null;
  }
  return booking;
};

const finalizeMatch = async (requestId, bookingId, driverId, passengerId) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const bookingLock = await client.query(
      `SELECT id, status, driver_id FROM bookings WHERE id = $1 FOR UPDATE`,
      [bookingId]
    );
    if (bookingLock.rows.length === 0) {
      throw new Error('Booking not found');
    }
    const booking = bookingLock.rows[0];
    if (booking.status !== 'pending' || booking.driver_id) {
      throw new Error('Booking is no longer available');
    }

    await client.query(
      `UPDATE ride_requests
       SET status = 'accepted', responded_at = NOW()
       WHERE id = $1 AND status = 'pending'`,
      [requestId]
    );

    await client.query(
      `UPDATE ride_requests
       SET status = 'rejected', responded_at = NOW()
       WHERE booking_id = $1 AND id != $2 AND status = 'pending'`,
      [bookingId, requestId]
    );

    const vehicle = await client.query(
      `SELECT id FROM vehicles WHERE driver_id = $1 AND status = 'active' LIMIT 1`,
      [driverId]
    );

    const updated = await client.query(
      `UPDATE bookings
       SET driver_id = $1, vehicle_id = $2, status = 'accepted'
       WHERE id = $3 AND status = 'pending' AND driver_id IS NULL
       RETURNING *`,
      [driverId, vehicle.rows[0]?.id || null, bookingId]
    );

    if (updated.rows.length === 0) {
      throw new Error('Booking was already taken');
    }

    await client.query(
      `INSERT INTO booking_status_history (booking_id, status) VALUES ($1, $2)`,
      [bookingId, 'accepted']
    );

    await client.query('COMMIT');

    emitToUser(passengerId, 'ride-request:accepted', { requestId, bookingId, driverId });
    emitToUser(driverId, 'ride-request:accepted', { requestId, bookingId, driverId });
    emitToUser(passengerId, 'booking:accepted', { bookingId, driverId });
    emitToRole('driver', 'booking:accepted', { bookingId });

    return updated.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const getNearbyDrivers = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { id: bookingId } = req.params;

    const booking = await getBookingForUser(bookingId, userId, 'passenger');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    if (booking.status !== 'pending' || booking.driver_id) {
      return res.status(400).json({ success: false, message: 'Booking is not waiting for a driver' });
    }
    if (!booking.pickup_latitude || !booking.pickup_longitude) {
      return res.status(400).json({ success: false, message: 'Booking has no pickup coordinates' });
    }

    const result = await pool.query(
      `SELECT
        dp.user_id,
        dp.first_name,
        dp.last_name,
        dp.profile_picture,
        dp.current_latitude,
        dp.current_longitude,
        v.plate_number,
        v.color,
        v.capacity,
        sub.distance_km,
        rr.id AS request_id,
        rr.status AS request_status,
        rr.initiator AS request_initiator
      FROM (
        SELECT dp.user_id,
          (6371 * acos(
            cos(radians($1)) * cos(radians(dp.current_latitude))
            * cos(radians(dp.current_longitude) - radians($2))
            + sin(radians($1)) * sin(radians(dp.current_latitude))
          )) AS distance_km
        FROM driver_profiles dp
        WHERE dp.is_online = true
          AND dp.current_latitude IS NOT NULL
          AND dp.current_longitude IS NOT NULL
      ) sub
      JOIN driver_profiles dp ON dp.user_id = sub.user_id
      LEFT JOIN vehicles v ON v.driver_id = dp.user_id AND v.status = 'active'
      LEFT JOIN ride_requests rr ON rr.booking_id = $3 AND rr.driver_id = dp.user_id
      WHERE sub.distance_km <= 5
      ORDER BY sub.distance_km`,
      [booking.pickup_latitude, booking.pickup_longitude, bookingId]
    );

    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get nearby drivers error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch nearby drivers' });
  }
};

const getBookingRideRequests = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { id: bookingId } = req.params;

    const booking = await getBookingForUser(bookingId, userId, 'passenger');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const result = await pool.query(
      `SELECT ${RIDE_REQUEST_SELECT}
       FROM ride_requests rr
       JOIN bookings b ON b.id = rr.booking_id
       JOIN driver_profiles dp ON dp.user_id = rr.driver_id
       JOIN passenger_profiles pp ON pp.user_id = rr.passenger_id
       LEFT JOIN vehicles v ON v.driver_id = rr.driver_id AND v.status = 'active'
       WHERE rr.booking_id = $1
       ORDER BY rr.created_at DESC`,
      [bookingId]
    );

    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get booking ride requests error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch ride requests' });
  }
};

const getDriverIncomingRequests = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (req.user?.role !== 'driver') {
      return res.status(403).json({ success: false, message: 'Drivers only' });
    }

    const result = await pool.query(
      `SELECT ${RIDE_REQUEST_SELECT}
       FROM ride_requests rr
       JOIN bookings b ON b.id = rr.booking_id
       JOIN driver_profiles dp ON dp.user_id = rr.driver_id
       JOIN passenger_profiles pp ON pp.user_id = rr.passenger_id
       LEFT JOIN vehicles v ON v.driver_id = rr.driver_id AND v.status = 'active'
       WHERE rr.driver_id = $1
         AND rr.initiator = 'passenger'
         AND rr.status = 'pending'
         AND b.status = 'pending'
         AND b.driver_id IS NULL
       ORDER BY rr.created_at DESC`,
      [userId]
    );

    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get driver incoming requests error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch incoming requests' });
  }
};

const getDriverOutgoingOffers = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (req.user?.role !== 'driver') {
      return res.status(403).json({ success: false, message: 'Drivers only' });
    }

    const result = await pool.query(
      `SELECT ${RIDE_REQUEST_SELECT}
       FROM ride_requests rr
       JOIN bookings b ON b.id = rr.booking_id
       JOIN driver_profiles dp ON dp.user_id = rr.driver_id
       JOIN passenger_profiles pp ON pp.user_id = rr.passenger_id
       LEFT JOIN vehicles v ON v.driver_id = rr.driver_id AND v.status = 'active'
       WHERE rr.driver_id = $1
         AND rr.initiator = 'driver'
         AND rr.status = 'pending'
         AND b.status = 'pending'
         AND b.driver_id IS NULL
       ORDER BY rr.created_at DESC`,
      [userId]
    );

    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get driver outgoing offers error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch outgoing offers' });
  }
};

const requestDriver = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { id: bookingId } = req.params;
    const { driverId } = req.body;

    if (!driverId) {
      return res.status(400).json({ success: false, message: 'driverId is required' });
    }

    const booking = await getBookingForUser(bookingId, userId, 'passenger');
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    if (booking.status !== 'pending' || booking.driver_id) {
      return res.status(400).json({ success: false, message: 'Booking is not waiting for a driver' });
    }

    const driver = await pool.query(
      `SELECT user_id FROM driver_profiles WHERE user_id = $1 AND is_online = true`,
      [driverId]
    );
    if (driver.rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Driver is not available' });
    }

    const existing = await pool.query(
      `SELECT id, status FROM ride_requests WHERE booking_id = $1 AND driver_id = $2`,
      [bookingId, driverId]
    );
    if (existing.rows.length > 0) {
      const row = existing.rows[0];
      if (row.status === 'pending') {
        return res.status(400).json({ success: false, message: 'Request already sent to this driver' });
      }
      if (row.status === 'accepted') {
        return res.status(400).json({ success: false, message: 'This driver is already matched' });
      }
      await pool.query(
        `UPDATE ride_requests
         SET status = 'pending', initiator = 'passenger', responded_at = NULL, created_at = NOW()
         WHERE id = $1`,
        [row.id]
      );
      const refreshed = await pool.query(
        `SELECT ${RIDE_REQUEST_SELECT}
         FROM ride_requests rr
         JOIN bookings b ON b.id = rr.booking_id
         JOIN driver_profiles dp ON dp.user_id = rr.driver_id
         JOIN passenger_profiles pp ON pp.user_id = rr.passenger_id
         LEFT JOIN vehicles v ON v.driver_id = rr.driver_id AND v.status = 'active'
         WHERE rr.id = $1`,
        [row.id]
      );
      emitToUser(driverId, 'ride-request:new', refreshed.rows[0]);
      try {
        await notificationService.notifyDriverDirectRequest({
          driverId,
          passengerUserId: userId,
          pickupAddress: booking.pickup_address,
          dropoffAddress: booking.dropoff_address,
          bookingId,
        });
      } catch (notifyError) {
        console.error('Driver direct request notification error:', notifyError);
      }
      return res.status(200).json({ success: true, message: 'Request sent', data: refreshed.rows[0] });
    }

    const result = await pool.query(
      `INSERT INTO ride_requests (booking_id, driver_id, passenger_id, initiator, status)
       VALUES ($1, $2, $3, 'passenger', 'pending')
       RETURNING id`,
      [bookingId, driverId, userId]
    );

    const full = await pool.query(
      `SELECT ${RIDE_REQUEST_SELECT}
       FROM ride_requests rr
       JOIN bookings b ON b.id = rr.booking_id
       JOIN driver_profiles dp ON dp.user_id = rr.driver_id
       JOIN passenger_profiles pp ON pp.user_id = rr.passenger_id
       LEFT JOIN vehicles v ON v.driver_id = rr.driver_id AND v.status = 'active'
       WHERE rr.id = $1`,
      [result.rows[0].id]
    );

    emitToUser(driverId, 'ride-request:new', full.rows[0]);

    try {
      await notificationService.notifyDriverDirectRequest({
        driverId,
        passengerUserId: userId,
        pickupAddress: booking.pickup_address,
        dropoffAddress: booking.dropoff_address,
        bookingId,
      });
    } catch (notifyError) {
      console.error('Driver direct request notification error:', notifyError);
    }

    res.status(201).json({ success: true, message: 'Request sent to driver', data: full.rows[0] });
  } catch (error) {
    console.error('Request driver error:', error);
    res.status(500).json({ success: false, message: 'Failed to send request' });
  }
};

const offerRide = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { id: bookingId } = req.params;

    if (req.user?.role !== 'driver') {
      return res.status(403).json({ success: false, message: 'Drivers only' });
    }

    const bookingResult = await pool.query(
      `SELECT * FROM bookings WHERE id = $1`,
      [bookingId]
    );
    if (bookingResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    const booking = bookingResult.rows[0];
    if (booking.status !== 'pending' || booking.driver_id) {
      return res.status(400).json({ success: false, message: 'Booking is not available' });
    }

    const driver = await pool.query(
      `SELECT is_online FROM driver_profiles WHERE user_id = $1`,
      [userId]
    );
    if (!driver.rows[0]?.is_online) {
      return res.status(400).json({ success: false, message: 'Go online to offer rides' });
    }

    const existing = await pool.query(
      `SELECT id, status, initiator FROM ride_requests WHERE booking_id = $1 AND driver_id = $2`,
      [bookingId, userId]
    );

    if (existing.rows.length > 0) {
      const row = existing.rows[0];
      if (row.status === 'pending' && row.initiator === 'driver') {
        return res.status(400).json({ success: false, message: 'Offer already sent to this passenger' });
      }
      if (row.status === 'pending' && row.initiator === 'passenger') {
        return res.status(400).json({ success: false, message: 'Passenger already requested you — accept their request instead' });
      }
      if (row.status === 'accepted') {
        return res.status(400).json({ success: false, message: 'Already matched with this booking' });
      }
      await pool.query(
        `UPDATE ride_requests
         SET status = 'pending', initiator = 'driver', responded_at = NULL, created_at = NOW()
         WHERE id = $1`,
        [row.id]
      );
      const refreshed = await pool.query(
        `SELECT ${RIDE_REQUEST_SELECT}
         FROM ride_requests rr
         JOIN bookings b ON b.id = rr.booking_id
         JOIN driver_profiles dp ON dp.user_id = rr.driver_id
         JOIN passenger_profiles pp ON pp.user_id = rr.passenger_id
         LEFT JOIN vehicles v ON v.driver_id = rr.driver_id AND v.status = 'active'
         WHERE rr.id = $1`,
        [row.id]
      );
      emitToUser(booking.passenger_id, 'ride-request:offer', refreshed.rows[0]);
      return res.status(200).json({ success: true, message: 'Offer sent', data: refreshed.rows[0] });
    }

    const result = await pool.query(
      `INSERT INTO ride_requests (booking_id, driver_id, passenger_id, initiator, status)
       VALUES ($1, $2, $3, 'driver', 'pending')
       RETURNING id`,
      [bookingId, userId, booking.passenger_id]
    );

    const full = await pool.query(
      `SELECT ${RIDE_REQUEST_SELECT}
       FROM ride_requests rr
       JOIN bookings b ON b.id = rr.booking_id
       JOIN driver_profiles dp ON dp.user_id = rr.driver_id
       JOIN passenger_profiles pp ON pp.user_id = rr.passenger_id
       LEFT JOIN vehicles v ON v.driver_id = rr.driver_id AND v.status = 'active'
       WHERE rr.id = $1`,
      [result.rows[0].id]
    );

    emitToUser(booking.passenger_id, 'ride-request:offer', full.rows[0]);

    res.status(201).json({ success: true, message: 'Offer sent to passenger', data: full.rows[0] });
  } catch (error) {
    console.error('Offer ride error:', error);
    res.status(500).json({ success: false, message: 'Failed to send offer' });
  }
};

const respondToRideRequest = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const role = req.user?.role;
    const { id: requestId } = req.params;
    const { action } = req.body;

    if (!['accept', 'reject'].includes(action)) {
      return res.status(400).json({ success: false, message: 'action must be accept or reject' });
    }

    const requestResult = await pool.query(
      `SELECT rr.*, b.status AS booking_status, b.driver_id AS booking_driver_id
       FROM ride_requests rr
       JOIN bookings b ON b.id = rr.booking_id
       WHERE rr.id = $1`,
      [requestId]
    );
    if (requestResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Request not found' });
    }
    const request = requestResult.rows[0];

    if (request.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Request is no longer pending' });
    }
    if (request.booking_status !== 'pending' || request.booking_driver_id) {
      return res.status(400).json({ success: false, message: 'Booking is no longer available' });
    }

    if (request.initiator === 'passenger' && role !== 'driver') {
      return res.status(403).json({ success: false, message: 'Only the driver can respond to this request' });
    }
    if (request.initiator === 'driver' && role !== 'passenger') {
      return res.status(403).json({ success: false, message: 'Only the passenger can respond to this offer' });
    }
    if (request.initiator === 'passenger' && request.driver_id !== userId) {
      return res.status(403).json({ success: false, message: 'Not your request' });
    }
    if (request.initiator === 'driver' && request.passenger_id !== userId) {
      return res.status(403).json({ success: false, message: 'Not your offer' });
    }

    if (action === 'reject') {
      await pool.query(
        `UPDATE ride_requests SET status = 'rejected', responded_at = NOW() WHERE id = $1`,
        [requestId]
      );
      const initiatorId = request.initiator === 'passenger' ? request.passenger_id : request.driver_id;
      const message =
        request.initiator === 'passenger'
          ? 'The driver declined your ride request.'
          : 'The passenger declined your ride offer.';
      emitToUser(initiatorId, 'ride-request:rejected', {
        requestId,
        bookingId: request.booking_id,
        initiator: request.initiator,
        rejectedBy: role,
        message,
      });
      return res.status(200).json({ success: true, message: 'Request rejected' });
    }

    const booking = await finalizeMatch(
      requestId,
      request.booking_id,
      request.driver_id,
      request.passenger_id
    );

    res.status(200).json({ success: true, message: 'Ride matched', data: booking });
  } catch (error) {
    console.error('Respond to ride request error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to respond' });
  }
};

const cancelOffer = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { id: bookingId } = req.params;

    if (req.user?.role !== 'driver') {
      return res.status(403).json({ success: false, message: 'Drivers only' });
    }

    const result = await pool.query(
      `SELECT id, status, initiator, passenger_id
       FROM ride_requests
       WHERE booking_id = $1 AND driver_id = $2 AND initiator = 'driver' AND status = 'pending'`,
      [bookingId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'No pending offer found for this booking' });
    }

    const request = result.rows[0];

    await pool.query(
      `UPDATE ride_requests SET status = 'cancelled', responded_at = NOW() WHERE id = $1`,
      [request.id]
    );

    emitToUser(request.passenger_id, 'ride-request:rejected', {
      requestId: request.id,
      bookingId,
      initiator: 'driver',
      rejectedBy: 'driver',
      message: 'The driver withdrew their ride offer.',
    });

    res.status(200).json({ success: true, message: 'Offer cancelled' });
  } catch (error) {
    console.error('Cancel offer error:', error);
    res.status(500).json({ success: false, message: 'Failed to cancel offer' });
  }
};

module.exports = {
  getNearbyDrivers,
  getBookingRideRequests,
  getDriverIncomingRequests,
  getDriverOutgoingOffers,
  requestDriver,
  offerRide,
  cancelOffer,
  respondToRideRequest,
};
