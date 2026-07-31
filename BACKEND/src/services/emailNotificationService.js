const pool = require('../config/db');
const crypto = require('crypto');
const { generateToken } = require('../utils/jwt');
const emailService = require('../services/emailService');

// Generate token for email verification or password reset
const generateEmailToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

// Generate 6-digit code
const generateSixDigitCode = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Send verification email (stores code in users table)
const sendVerificationEmail = async (userId, email, firstName) => {
  try {
    const token = generateEmailToken();
    const sixDigitCode = generateSixDigitCode();
    
    // Store both token and code in database
    await pool.query(
      'UPDATE users SET verification_token = $1, verification_code = $2 WHERE id = $3',
      [token, sixDigitCode, userId]
    );

    // Send email with 6-digit code
    await emailService.sendVerificationEmail(email, firstName, sixDigitCode);
    
    return { success: true, code: sixDigitCode };
  } catch (error) {
    console.error('Error sending verification email:', error);
    throw error;
  }
};

// Send verification email without storing in DB (code already in pending_registrations)
const sendVerificationEmailRaw = async (email, firstName, code) => {
  try {
    await emailService.sendVerificationEmail(email, firstName, code);
    return { success: true };
  } catch (error) {
    console.error('Error sending verification email:', error);
    throw error;
  }
};

// Send password reset email
const sendPasswordResetEmail = async (email, firstName) => {
  try {
    const user = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    
    if (user.rows.length === 0) {
      throw new Error('User not found');
    }

    const token = generateEmailToken();
    const userId = user.rows[0].id;

    // Store reset token in database (may need to add reset_token column)
    await pool.query(
      'UPDATE users SET reset_token = $1, reset_token_expires = NOW() + INTERVAL \'1 hour\' WHERE id = $2',
      [token, userId]
    );

    // Send email
    await emailService.sendPasswordResetEmail(email, firstName, token);
    
    return { success: true };
  } catch (error) {
    console.error('Error sending password reset email:', error);
    throw error;
  }
};

// Send welcome email
const sendWelcomeEmail = async (email, firstName) => {
  try {
    await emailService.sendWelcomeEmail(email, firstName);
    return { success: true };
  } catch (error) {
    console.error('Error sending welcome email:', error);
    throw error;
  }
};

// Send booking confirmation
const sendBookingConfirmation = async (bookingId, passengerId) => {
  try {
    const booking = await pool.query(
      `SELECT b.*, p.email, p.first_name 
       FROM bookings b 
       JOIN passenger_profiles pp ON b.passenger_id = pp.user_id 
       JOIN users p ON pp.user_id = p.id 
       WHERE b.id = $1`,
      [bookingId]
    );

    if (booking.rows.length === 0) {
      throw new Error('Booking not found');
    }

    const bookingData = booking.rows[0];
    const bookingDetails = {
      bookingId: bookingData.id,
      pickupAddress: bookingData.pickup_address,
      dropoffAddress: bookingData.dropoff_address,
      bookedTime: bookingData.booked_at,
    };

    await emailService.sendBookingConfirmation(
      bookingData.email,
      bookingData.first_name,
      bookingDetails
    );

    return { success: true };
  } catch (error) {
    console.error('Error sending booking confirmation:', error);
    throw error;
  }
};

// Send booking completion email
const sendBookingCompletionEmail = async (bookingId) => {
  try {
    const booking = await pool.query(
      `SELECT b.*, p.email, p.first_name, d.first_name as driver_name 
       FROM bookings b 
       JOIN passenger_profiles pp ON b.passenger_id = pp.user_id 
       JOIN users p ON pp.user_id = p.id 
       LEFT JOIN driver_profiles d ON b.driver_id = d.user_id 
       WHERE b.id = $1`,
      [bookingId]
    );

    if (booking.rows.length === 0) {
      throw new Error('Booking not found');
    }

    const bookingData = booking.rows[0];
    const bookingDetails = {
      bookingId: bookingData.id,
      fare: bookingData.fare,
      distance: bookingData.distance_km,
      duration: Math.round((new Date() - new Date(bookingData.booked_at)) / 60000),
      driverName: bookingData.driver_name || 'Driver',
    };

    await emailService.sendBookingCompletionEmail(
      bookingData.email,
      bookingData.first_name,
      bookingDetails
    );

    return { success: true };
  } catch (error) {
    console.error('Error sending booking completion email:', error);
    throw error;
  }
};

module.exports = {
  sendVerificationEmail,
  sendVerificationEmailRaw,
  sendPasswordResetEmail,
  sendWelcomeEmail,
  sendBookingConfirmation,
  sendBookingCompletionEmail,
  generateEmailToken,
};
