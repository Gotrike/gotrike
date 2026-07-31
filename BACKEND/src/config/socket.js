const socketIO = require('socket.io');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { setIO, notifyAdminActivity } = require('../utils/socketEmitter');
const fareService = require('../services/fareService');
const notificationService = require('../services/notificationService');

const parseSocketOrigins = () => {
  const raw = process.env.CLIENT_URL;
  if (!raw || raw === '*') return '*';
  return raw.split(',').map((o) => o.trim()).filter(Boolean);
};

// Store active connections
const activeConnections = new Map();
const driverLocations = new Map();

const initializeSocket = (server) => {
  const io = socketIO(server, {
    cors: {
      origin: parseSocketOrigins(),
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  setIO(io);

  // Middleware for authentication
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = decoded.userId;
      socket.role = decoded.role;
      socket.email = decoded.email;
      next();
    } catch (error) {
      next(new Error('Invalid token'));
    }
  });

  // Connection event
  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.userId} (${socket.role})`);

    // Store connection
    activeConnections.set(socket.userId, socket.id);

    // Join user room
    socket.join(`user:${socket.userId}`);
    socket.join(`role:${socket.role}`);

    if (socket.role === 'admin') {
      socket.emit('admin:connected', { message: 'Admin real-time feed active' });
    }

    // ==========================================
    // DRIVER EVENTS
    // ==========================================

    // Driver comes online
    socket.on('driver:online', async (data) => {
      try {
        const { latitude, longitude } = data;

        // Update driver status in database
        await pool.query(
          'UPDATE driver_profiles SET is_online = true, current_latitude = $1, current_longitude = $2 WHERE user_id = $3',
          [latitude, longitude, socket.userId]
        );

        // Store location
        driverLocations.set(socket.userId, {
          latitude,
          longitude,
          timestamp: Date.now(),
        });

        // Notify passengers
        io.to('role:passenger').emit('driver:status-changed', {
          driverId: socket.userId,
          isOnline: true,
          location: { latitude, longitude },
        });

        notifyAdminActivity('driver', 'online', {
          driverId: socket.userId,
          latitude,
          longitude,
        });

        console.log(`Driver ${socket.userId} is online at (${latitude}, ${longitude})`);
      } catch (error) {
        console.error('Driver online error:', error);
        socket.emit('error', { message: 'Failed to come online' });
      }
    });

    // Driver goes offline
    socket.on('driver:offline', async () => {
      try {
        await pool.query(
          'UPDATE driver_profiles SET is_online = false WHERE user_id = $1',
          [socket.userId]
        );

        driverLocations.delete(socket.userId);

        io.to('role:passenger').emit('driver:status-changed', {
          driverId: socket.userId,
          isOnline: false,
        });

        notifyAdminActivity('driver', 'offline', { driverId: socket.userId });

        console.log(`Driver ${socket.userId} is offline`);
      } catch (error) {
        console.error('Driver offline error:', error);
      }
    });

    // Driver location update
    socket.on('driver:location-update', async (data) => {
      try {
        const { latitude, longitude, bookingId, heading } = data;

        // Store location
        driverLocations.set(socket.userId, {
          latitude,
          longitude,
          heading,
          timestamp: Date.now(),
        });

        // If in active booking, update tracking
        if (bookingId) {
          await pool.query(
            `INSERT INTO booking_tracking (booking_id, latitude, longitude)
             VALUES ($1, $2, $3)`,
            [bookingId, latitude, longitude]
          );

          // Send to passenger in real-time
          const booking = await pool.query(
            'SELECT passenger_id FROM bookings WHERE id = $1',
            [bookingId]
          );

          if (booking.rows.length > 0) {
            io.to(`user:${booking.rows[0].passenger_id}`).emit('driver:location-update', {
              bookingId,
              latitude,
              longitude,
              heading: heading ?? null,
              timestamp: Date.now(),
            });
          }
        }
      } catch (error) {
        console.error('Location update error:', error);
      }
    });

    // ==========================================
    // BOOKING EVENTS
    // ==========================================

    // Passenger requests a ride
    socket.on('booking:request', async (data) => {
      try {
        const {
          pickupLatitude,
          pickupLongitude,
          dropoffLatitude,
          dropoffLongitude,
          pickupAddress,
          dropoffAddress,
        } = data;

        // Create booking in database
        const bookingResult = await pool.query(
          `INSERT INTO bookings (
            passenger_id, pickup_address, dropoff_address,
            pickup_latitude, pickup_longitude, dropoff_latitude, dropoff_longitude,
            status
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING *`,
          [
            socket.userId,
            pickupAddress,
            dropoffAddress,
            pickupLatitude,
            pickupLongitude,
            dropoffLatitude,
            dropoffLongitude,
            'pending',
          ]
        );

        const booking = bookingResult.rows[0];

        // Notify all online drivers
        io.to('role:driver').emit('booking:new-request', {
          bookingId: booking.id,
          passengerId: socket.userId,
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

        socket.emit('booking:created', { bookingId: booking.id, status: 'pending' });

        notifyAdminActivity('booking', 'created', {
          bookingId: booking.id,
          passengerId: socket.userId,
          status: 'pending',
        });

        try {
          await notificationService.notifyAdminsRideRequest({
            passengerUserId: socket.userId,
            pickupAddress,
            dropoffAddress,
            bookingId: booking.id,
          });
        } catch (notifyError) {
          console.error('Admin ride request notification error:', notifyError);
        }

        console.log(`New booking ${booking.id} from passenger ${socket.userId}`);
      } catch (error) {
        console.error('Booking request error:', error);
        socket.emit('error', { message: 'Failed to create booking' });
      }
    });

    // Driver accepts booking
    socket.on('booking:accept', async (data) => {
      try {
        const { bookingId } = data;

        // Update booking
        const result = await pool.query(
          `UPDATE bookings SET driver_id = $1, status = $2 WHERE id = $3
           RETURNING passenger_id`,
          [socket.userId, 'accepted', bookingId]
        );

        if (result.rows.length === 0) {
          return socket.emit('error', { message: 'Booking not found' });
        }

        const passengerId = result.rows[0].passenger_id;

        // Notify passenger
        io.to(`user:${passengerId}`).emit('booking:accepted', {
          bookingId,
          driverId: socket.userId,
        });

        // Notify other drivers to remove this booking
        io.to('role:driver').emit('booking:accepted', {
          bookingId,
        });

        notifyAdminActivity('booking', 'accepted', {
          bookingId,
          driverId: socket.userId,
          passengerId,
        });

        console.log(`Driver ${socket.userId} accepted booking ${bookingId}`);
      } catch (error) {
        console.error('Accept booking error:', error);
        socket.emit('error', { message: 'Failed to accept booking' });
      }
    });

    // Driver arriving at pickup
    socket.on('booking:arriving', async (data) => {
      try {
        const { bookingId } = data;

        await pool.query(
          'UPDATE bookings SET status = $1 WHERE id = $2',
          ['arriving', bookingId]
        );

        const booking = await pool.query(
          'SELECT passenger_id FROM bookings WHERE id = $1',
          [bookingId]
        );

        io.to(`user:${booking.rows[0].passenger_id}`).emit('booking:driver-arriving', {
          bookingId,
          driverId: socket.userId,
        });

        console.log(`Driver ${socket.userId} is arriving for booking ${bookingId}`);
      } catch (error) {
        console.error('Arriving error:', error);
      }
    });

    // Passenger picked up
    socket.on('booking:picked-up', async (data) => {
      try {
        const { bookingId } = data;

        await pool.query(
          'UPDATE bookings SET status = $1 WHERE id = $2',
          ['picked_up', bookingId]
        );

        const booking = await pool.query(
          'SELECT passenger_id FROM bookings WHERE id = $1',
          [bookingId]
        );

        io.to(`user:${booking.rows[0].passenger_id}`).emit('booking:passenger-picked-up', {
          bookingId,
          driverId: socket.userId,
        });

        console.log(`Passenger picked up for booking ${bookingId}`);
      } catch (error) {
        console.error('Picked up error:', error);
      }
    });

    // Booking completed
    socket.on('booking:complete', async (data) => {
      try {
        const { bookingId } = data;

        const bookingResult = await pool.query(
          'SELECT * FROM bookings WHERE id = $1',
          [bookingId],
        );

        if (bookingResult.rows.length === 0) {
          return socket.emit('error', { message: 'Booking not found' });
        }

        const existing = bookingResult.rows[0];

        if (existing.status === 'completed') {
          io.to(`user:${existing.passenger_id}`).emit('booking:completed', {
            bookingId,
            fare: existing.fare,
            distance: existing.distance_km,
          });
          return;
        }

        const quote = await fareService.calculateFareForBooking(existing);

        const result = await pool.query(
          `UPDATE bookings SET status = $1, fare = $2, distance_km = $3, completed_at = NOW()
           WHERE id = $4 RETURNING passenger_id`,
          ['completed', quote.fare, quote.distanceKm, bookingId],
        );

        if (result.rows.length === 0) {
          return socket.emit('error', { message: 'Booking not found' });
        }

        const passengerId = result.rows[0].passenger_id;

        io.to(`user:${passengerId}`).emit('booking:completed', {
          bookingId,
          fare: quote.fare,
          distance: quote.distanceKm,
        });

        notifyAdminActivity('booking', 'completed', {
          bookingId,
          fare: quote.fare,
          distance: quote.distanceKm,
        });

        console.log(`Booking ${bookingId} completed`);
      } catch (error) {
        console.error('Complete booking error:', error);
        socket.emit('error', { message: error.message || 'Failed to complete booking' });
      }
    });

    // Cancel booking
    socket.on('booking:cancel', async (data) => {
      try {
        const { bookingId, reason } = data;

        const result = await pool.query(
          `UPDATE bookings SET status = $1 WHERE id = $2
           RETURNING passenger_id, driver_id`,
          ['cancelled', bookingId]
        );

        if (result.rows.length === 0) {
          return socket.emit('error', { message: 'Booking not found' });
        }

        const { passenger_id: passengerId, driver_id: driverId } = result.rows[0];

        // Notify both parties
        if (passengerId) {
          io.to(`user:${passengerId}`).emit('booking:cancelled', {
            bookingId,
            cancelledBy: socket.role,
            reason,
          });
        }

        if (driverId) {
          io.to(`user:${driverId}`).emit('booking:cancelled', {
            bookingId,
            cancelledBy: socket.role,
            reason,
          });
        }

        notifyAdminActivity('booking', 'cancelled', {
          bookingId,
          cancelledBy: socket.role,
          reason,
        });

        console.log(`Booking ${bookingId} cancelled`);
      } catch (error) {
        console.error('Cancel booking error:', error);
      }
    });

    // ==========================================
    // MESSAGING EVENTS
    // ==========================================

    socket.on('message:send', async (data) => {
      try {
        const { recipientId, message, bookingId } = data;

        // Emit to recipient
        io.to(`user:${recipientId}`).emit('message:received', {
          senderId: socket.userId,
          message,
          bookingId,
          timestamp: Date.now(),
        });

        console.log(`Message from ${socket.userId} to ${recipientId}`);
      } catch (error) {
        console.error('Message error:', error);
      }
    });

    // ==========================================
    // NOTIFICATION EVENTS
    // ==========================================

    socket.on('notification:mark-read', async (data) => {
      try {
        const { notificationId } = data;

        await pool.query(
          'UPDATE notifications SET is_read = true WHERE id = $1 AND user_id = $2',
          [notificationId, socket.userId],
        );

        socket.emit('notification:marked-read', { notificationId });
      } catch (error) {
        console.error('Notification error:', error);
      }
    });

    // ==========================================
    // DISCONNECTION
    // ==========================================

    socket.on('disconnect', async () => {
      try {
        // Remove from active connections
        activeConnections.delete(socket.userId);

        // If driver, set offline only when they have no active ride
        if (socket.role === 'driver') {
          const activeRide = await pool.query(
            `SELECT 1 FROM bookings
             WHERE driver_id = $1 AND status NOT IN ('completed', 'cancelled')
             LIMIT 1`,
            [socket.userId],
          );

          if (activeRide.rows.length === 0) {
            await pool.query(
              'UPDATE driver_profiles SET is_online = false WHERE user_id = $1',
              [socket.userId],
            );

            driverLocations.delete(socket.userId);

            io.to('role:passenger').emit('driver:status-changed', {
              driverId: socket.userId,
              isOnline: false,
            });
          }
        }

        console.log(`User disconnected: ${socket.userId}`);
      } catch (error) {
        console.error('Disconnect error:', error);
      }
    });

    // ==========================================
    // ERROR HANDLING
    // ==========================================

    socket.on('error', (error) => {
      console.error('Socket error:', error);
    });
  });

  return io;
};

module.exports = { initializeSocket, activeConnections, driverLocations };
