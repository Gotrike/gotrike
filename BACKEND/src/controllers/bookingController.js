const pool = require('../config/db');
const { emitToRole, emitToUser, notifyAdminActivity } = require('../utils/socketEmitter');
const fareService = require('../services/fareService');
const notificationService = require('../services/notificationService');

const toNullableInt = (value) => {
  if (value == null || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.round(num);
};

const createBooking = async (req, res) => {
  try {
    const userId = req.user?.userId;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });

    const profileCheck = await pool.query(
      `SELECT is_verified FROM passenger_profiles WHERE user_id = $1`,
      [userId],
    );
    if (!profileCheck.rows[0]?.is_verified) {
      return res.status(403).json({
        success: false,
        message: 'Your identity card is not verified yet',
      });
    }

    const {
      pickupAddress, dropoffAddress,
      pickupLatitude, pickupLongitude,
      dropoffLatitude, dropoffLongitude,
      googleDistanceMeters, googleDurationSeconds, routePolyline,
    } = req.body;

    if (!pickupAddress || !dropoffAddress) {
      return res.status(400).json({ success: false, message: 'Pickup and dropoff addresses are required' });
    }

    const result = await pool.query(
      `INSERT INTO bookings (
        passenger_id, pickup_address, dropoff_address,
        pickup_latitude, pickup_longitude, dropoff_latitude, dropoff_longitude,
        google_distance_meters, google_duration_seconds, route_polyline, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
      RETURNING *`,
      [
        userId, pickupAddress, dropoffAddress,
        pickupLatitude, pickupLongitude, dropoffLatitude, dropoffLongitude,
        toNullableInt(googleDistanceMeters), toNullableInt(googleDurationSeconds), routePolyline || null,
      ]
    );

    const booking = result.rows[0];

    // Also insert into booking status history
    await pool.query(
      'INSERT INTO booking_status_history (booking_id, status) VALUES ($1, $2)',
      [booking.id, 'pending']
    );

    // Find nearby online drivers (within 3km)
    if (pickupLatitude && pickupLongitude) {
      const nearbyDrivers = await pool.query(
        `SELECT user_id, current_latitude, current_longitude, distance_km FROM (
          SELECT dp.user_id, dp.current_latitude, dp.current_longitude,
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
        WHERE distance_km <= 3
        ORDER BY distance_km`,
        [pickupLatitude, pickupLongitude]
      );

      booking.nearby_drivers = nearbyDrivers.rows;
    }

    emitToRole('driver', 'booking:new-request', {
      bookingId: booking.id,
      passengerId: userId,
      pickup: {
        address: pickupAddress,
        latitude: pickupLatitude,
        longitude: pickupLongitude,
      },
      dropoff: {
        address: dropoffAddress,
        latitude: dropoffLatitude,
        longitude: dropoffLongitude,
      },
      timestamp: booking.booked_at,
    });

    notifyAdminActivity('booking', 'created', {
      bookingId: booking.id,
      passengerId: userId,
      status: 'pending',
    });

    try {
      await notificationService.notifyAdminsRideRequest({
        passengerUserId: userId,
        pickupAddress,
        dropoffAddress,
        bookingId: booking.id,
      });
    } catch (notifyError) {
      console.error('Admin ride request notification error:', notifyError);
    }

    res.status(201).json({ success: true, message: 'Booking created', data: booking });
  } catch (error) {
    console.error('Create booking error:', error);
    res.status(500).json({ success: false, message: 'Failed to create booking' });
  }
};

const getBookings = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const role = req.user?.role;

    let query;
    let params;

    if (role === 'driver') {
      query = `SELECT b.*, pp.first_name AS passenger_first_name, pp.last_name AS passenger_last_name,
                      pp.profile_picture AS passenger_profile_picture,
                      pu.phone AS passenger_phone,
                      r.rating AS passenger_review_rating,
                      r.comment AS passenger_review_comment
               FROM bookings b
               LEFT JOIN passenger_profiles pp ON b.passenger_id = pp.user_id
               LEFT JOIN users pu ON b.passenger_id = pu.id
               LEFT JOIN reviews r ON r.booking_id = b.id
               WHERE b.driver_id = $1
               ORDER BY b.booked_at DESC`;
      params = [userId];
    } else if (role === 'passenger') {
      query = `SELECT b.*, dp.first_name AS driver_first_name, dp.last_name AS driver_last_name,
                      dp.profile_picture AS driver_profile_picture,
                      r.rating AS passenger_review_rating,
                      r.comment AS passenger_review_comment
               FROM bookings b
               LEFT JOIN driver_profiles dp ON b.driver_id = dp.user_id
               LEFT JOIN reviews r ON r.booking_id = b.id
               WHERE b.passenger_id = $1
               ORDER BY b.booked_at DESC`;
      params = [userId];
    } else {
      return res.status(403).json({ success: false, message: 'Invalid role' });
    }

    const result = await pool.query(query, params);
    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get bookings error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch bookings' });
  }
};

const getBookingById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT b.*,
        pp.first_name AS passenger_first_name, pp.last_name AS passenger_last_name,
        pp.profile_picture AS passenger_profile_picture,
        pu.phone AS passenger_phone,
        dp.first_name AS driver_first_name, dp.last_name AS driver_last_name,
        dp.profile_picture AS driver_profile_picture,
        du.phone AS driver_phone,
        r.rating AS passenger_review_rating,
        r.comment AS passenger_review_comment
      FROM bookings b
      LEFT JOIN passenger_profiles pp ON b.passenger_id = pp.user_id
      LEFT JOIN users pu ON b.passenger_id = pu.id
      LEFT JOIN driver_profiles dp ON b.driver_id = dp.user_id
      LEFT JOIN users du ON b.driver_id = du.id
      LEFT JOIN reviews r ON r.booking_id = b.id
      WHERE b.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    // Get status history
    const history = await pool.query(
      'SELECT * FROM booking_status_history WHERE booking_id = $1 ORDER BY created_at',
      [id]
    );

    res.status(200).json({
      success: true,
      data: { ...result.rows[0], status_history: history.rows },
    });
  } catch (error) {
    console.error('Get booking error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch booking' });
  }
};

const updateBookingStatus = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { id } = req.params;
    const { status, distanceKm } = req.body;

    const validStatuses = ['accepted', 'arriving', 'picked_up', 'completed', 'cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    let updateQuery = 'UPDATE bookings SET status = $1';
    const params = [status];
    let paramIndex = 2;

    if (status === 'accepted') {
      updateQuery += `, driver_id = $${paramIndex++}`;
      params.push(userId);
    }

    if (status === 'completed') {
      const existingResult = await pool.query(
        `SELECT * FROM bookings WHERE id = $1 AND status != 'cancelled'`,
        [id],
      );

      if (existingResult.rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Booking not found' });
      }

      try {
        const quote = await fareService.calculateFareForBooking(
          existingResult.rows[0],
          distanceKm,
        );

        const result = await pool.query(
          `UPDATE bookings SET status = $1, fare = $2, distance_km = $3, completed_at = NOW()
           WHERE id = $4 AND status != 'cancelled'
           RETURNING *`,
          ['completed', quote.fare, quote.distanceKm, id],
        );

        if (result.rows.length === 0) {
          return res.status(404).json({ success: false, message: 'Booking not found' });
        }

        await pool.query(
          'INSERT INTO booking_status_history (booking_id, status) VALUES ($1, $2)',
          [id, status],
        );

        const booking = result.rows[0];
        notifyAdminActivity('booking', 'status_updated', {
          bookingId: id,
          status,
          fare: quote.fare,
          distanceKm: quote.distanceKm,
          driverId: booking.driver_id,
          passengerId: booking.passenger_id,
        });

        return res.status(200).json({ success: true, message: 'Booking updated', data: booking });
      } catch (fareError) {
        return res.status(400).json({
          success: false,
          message: fareError.message || 'Unable to calculate fare',
        });
      }
    }

    updateQuery += ` WHERE id = $${paramIndex} AND status != 'cancelled'`;
    if (status === 'accepted') {
      updateQuery += ` AND driver_id IS NULL AND status = 'pending'`;
    }
    updateQuery += ` RETURNING *`;
    params.push(id);

    const result = await pool.query(updateQuery, params);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    // Record status change
    await pool.query(
      'INSERT INTO booking_status_history (booking_id, status) VALUES ($1, $2)',
      [id, status]
    );

    const booking = result.rows[0];
    notifyAdminActivity('booking', 'status_updated', {
      bookingId: id,
      status,
      driverId: booking.driver_id,
      passengerId: booking.passenger_id,
    });

    res.status(200).json({ success: true, message: 'Booking updated', data: booking });
  } catch (error) {
    console.error('Update booking error:', error);
    res.status(500).json({ success: false, message: 'Failed to update booking' });
  }
};

const getAvailableBookings = async (req, res) => {
  try {
    const userId = req.user?.userId;

    const result = await pool.query(
      `SELECT b.*,
        pp.first_name AS passenger_first_name,
        pp.last_name AS passenger_last_name,
        pp.profile_picture AS passenger_profile_picture,
        EXISTS (
          SELECT 1 FROM ride_requests rr
          WHERE rr.booking_id = b.id
            AND rr.driver_id = $1
            AND rr.initiator = 'passenger'
            AND rr.status = 'pending'
        ) AS passenger_requested_you,
        (
          SELECT rr.id FROM ride_requests rr
          WHERE rr.booking_id = b.id
            AND rr.driver_id = $1
            AND rr.initiator = 'passenger'
            AND rr.status = 'pending'
          LIMIT 1
        ) AS direct_request_id
      FROM bookings b
      LEFT JOIN passenger_profiles pp ON b.passenger_id = pp.user_id
      WHERE b.status = 'pending' AND b.driver_id IS NULL
      ORDER BY b.booked_at DESC`,
      [userId]
    );

    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get available bookings error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch available bookings' });
  }
};

const cancelBooking = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const role = req.user?.role;
    const { id } = req.params;
    const { reason } = req.body;
    const cancelReason = reason || 'Cancelled by user';

    const existing = await pool.query('SELECT * FROM bookings WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    const current = existing.rows[0];
    if (current.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Booking is already cancelled' });
    }
    if (current.status === 'completed') {
      return res.status(400).json({ success: false, message: 'Completed trips cannot be cancelled' });
    }

    if (role === 'passenger') {
      if (current.passenger_id !== userId) {
        return res.status(403).json({ success: false, message: 'Not authorized to cancel this booking' });
      }
      if (!['pending', 'accepted'].includes(current.status)) {
        return res.status(400).json({
          success: false,
          message: 'Cannot cancel — your driver is already on the way',
        });
      }
    } else if (role === 'driver') {
      if (current.driver_id !== userId) {
        return res.status(403).json({ success: false, message: 'Not authorized to cancel this booking' });
      }
      if (['picked_up', 'completed'].includes(current.status)) {
        return res.status(400).json({ success: false, message: 'Cannot cancel an active trip in progress' });
      }
    } else {
      return res.status(403).json({ success: false, message: 'Not authorized to cancel bookings' });
    }

    const result = await pool.query(
      `UPDATE bookings SET status = 'cancelled' WHERE id = $1 AND status = $2 RETURNING *`,
      [id, current.status]
    );

    if (result.rows.length === 0) {
      return res.status(409).json({ success: false, message: 'Booking status changed. Please refresh and try again.' });
    }

    await pool.query(
      'INSERT INTO booking_status_history (booking_id, status, notes) VALUES ($1, $2, $3)',
      [id, 'cancelled', cancelReason]
    );

    await pool.query(
      `UPDATE ride_requests SET status = 'cancelled', responded_at = NOW()
       WHERE booking_id = $1 AND status = 'pending'`,
      [id]
    );

    const booking = result.rows[0];

    if (booking.passenger_id) {
      emitToUser(booking.passenger_id, 'booking:cancelled', {
        bookingId: id,
        cancelledBy: role,
        reason: cancelReason,
      });
    }
    if (booking.driver_id) {
      emitToUser(booking.driver_id, 'booking:cancelled', {
        bookingId: id,
        cancelledBy: role,
        reason: cancelReason,
      });
    }

    notifyAdminActivity('booking', 'cancelled', {
      bookingId: id,
      reason: cancelReason,
      passengerId: booking.passenger_id,
      driverId: booking.driver_id,
      cancelledBy: role,
    });

    res.status(200).json({ success: true, message: 'Booking cancelled', data: booking });
  } catch (error) {
    console.error('Cancel booking error:', error);
    res.status(500).json({ success: false, message: 'Failed to cancel booking' });
  }
};

const submitDriverReview = async (req, res) => {
  const notifyDriverOfRating = async ({ driverId, bookingId, passengerUserId, ratingNum, commentText }) => {
    try {
      const existingNotif = await pool.query(
        `SELECT id FROM notifications
         WHERE user_id = $1 AND reference_id = $2 AND type = 'driver_rated'
         LIMIT 1`,
        [driverId, bookingId],
      );
      if (existingNotif.rows.length > 0) return;

      const passengerResult = await pool.query(
        `SELECT first_name, last_name FROM passenger_profiles WHERE user_id = $1`,
        [passengerUserId],
      );
      const passenger = passengerResult.rows[0];
      const passengerName = passenger
        ? `${passenger.first_name || 'A passenger'} ${passenger.last_name || ''}`.trim()
        : 'A passenger';
      const stars = `${'★'.repeat(ratingNum)}${'☆'.repeat(5 - ratingNum)}`;
      const commentPart = commentText ? `: "${commentText}"` : '';

      await notificationService.createNotification({
        userId: driverId,
        title: 'New passenger rating',
        message: `${passengerName} rated you ${ratingNum}/5 ${stars}${commentPart}`,
        type: 'driver_rated',
        referenceId: bookingId,
      });
    } catch (notifyError) {
      console.error('Review notification error:', notifyError);
    }
  };

  try {
    const userId = req.user?.userId;
    const { id } = req.params;
    const { rating, comment } = req.body;

    const ratingNum = Number(rating);
    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
    }

    const bookingResult = await pool.query(
      `SELECT id, passenger_id, driver_id, status
       FROM bookings
       WHERE id = $1 AND passenger_id = $2 AND status = 'completed'`,
      [id, userId],
    );

    if (bookingResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Completed booking not found' });
    }

    const booking = bookingResult.rows[0];
    if (!booking.driver_id) {
      return res.status(400).json({ success: false, message: 'This booking has no driver to review' });
    }

    const existing = await pool.query(
      'SELECT id, rating, comment FROM reviews WHERE booking_id = $1',
      [id],
    );
    if (existing.rows.length > 0) {
      const review = existing.rows[0];
      await notifyDriverOfRating({
        driverId: booking.driver_id,
        bookingId: id,
        passengerUserId: userId,
        ratingNum: review.rating,
        commentText: review.comment,
      });
      return res.status(200).json({
        success: true,
        message: 'Review already submitted',
        data: review,
      });
    }

    const trimmedComment = typeof comment === 'string' ? comment.trim() : '';
    const result = await pool.query(
      `INSERT INTO reviews (booking_id, passenger_id, driver_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [id, userId, booking.driver_id, ratingNum, trimmedComment || null],
    );

    await notifyDriverOfRating({
      driverId: booking.driver_id,
      bookingId: id,
      passengerUserId: userId,
      ratingNum,
      commentText: trimmedComment || null,
    });

    res.status(201).json({ success: true, message: 'Review submitted', data: result.rows[0] });
  } catch (error) {
    console.error('Submit review error:', error);
    res.status(500).json({ success: false, message: 'Failed to submit review' });
  }
};

module.exports = {
  createBooking,
  getBookings,
  getBookingById,
  getAvailableBookings,
  updateBookingStatus,
  cancelBooking,
  submitDriverReview,
};
