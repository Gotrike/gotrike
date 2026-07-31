// Integration examples for email service with auth flow

// 1. Auto-send verification email on registration
// Update authController.js register function:

const authController = require('./controllers/authController');
const emailNotificationService = require('./services/emailNotificationService');

// In register endpoint after successful registration:
const register = async (req, res) => {
  try {
    // ... existing registration code ...
    
    const result = await authService.register(
      email,
      phone,
      password,
      role,
      firstName,
      // ... other params
    );

    // Send verification email
    try {
      await emailNotificationService.sendVerificationEmail(
        result.user.id,
        email,
        firstName
      );
    } catch (emailError) {
      console.error('Failed to send verification email:', emailError);
      // Don't fail registration if email fails
    }

    // Send welcome email
    try {
      await emailNotificationService.sendWelcomeEmail(email, firstName);
    } catch (emailError) {
      console.error('Failed to send welcome email:', emailError);
    }

    res.status(201).json({
      success: true,
      message: 'Registration successful. Check your email to verify your account.',
      data: result,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message || 'Registration failed',
    });
  }
};

// 2. Add forgot password endpoint
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required',
      });
    }

    // Check if user exists
    const user = await pool.query(
      'SELECT id, email FROM users WHERE email = $1',
      [email]
    );

    if (user.rows.length === 0) {
      // Don't reveal if user exists (security best practice)
      return res.status(200).json({
        success: true,
        message: 'If an account exists, a password reset email has been sent',
      });
    }

    const userData = user.rows[0];

    // Send password reset email
    try {
      await emailNotificationService.sendPasswordResetEmail(
        userData.email,
        userData.first_name || 'User'
      );
    } catch (emailError) {
      console.error('Failed to send password reset email:', emailError);
      return res.status(500).json({
        success: false,
        message: 'Failed to send password reset email',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Password reset email has been sent',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to process password reset request',
    });
  }
};

// 3. Add reset password endpoint
const resetPassword = async (req, res) => {
  try {
    const { token, newPassword, confirmPassword } = req.body;

    if (!token || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required',
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: 'Passwords do not match',
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters',
      });
    }

    // Find user with reset token
    const result = await pool.query(
      'SELECT id, email FROM users WHERE reset_token = $1 AND reset_token_expires > NOW()',
      [token]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token',
      });
    }

    const user = result.rows[0];

    // Hash new password
    const { hashPassword } = require('./utils/password');
    const passwordHash = await hashPassword(newPassword);

    // Update password and clear reset token
    await pool.query(
      'UPDATE users SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL WHERE id = $2',
      [passwordHash, user.id]
    );

    res.status(200).json({
      success: true,
      message: 'Password has been reset successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to reset password',
    });
  }
};

// 4. Auto-send booking confirmation
// In booking controller after creating booking:

const createBooking = async (req, res) => {
  try {
    // ... existing booking creation code ...

    const booking = await bookingService.createBooking(bookingData);

    // Send confirmation email
    try {
      await emailNotificationService.sendBookingConfirmation(
        booking.id,
        req.user.userId
      );
    } catch (emailError) {
      console.error('Failed to send booking confirmation:', emailError);
    }

    res.status(201).json({
      success: true,
      message: 'Booking created successfully',
      data: booking,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Failed to create booking',
    });
  }
};

// 5. Auto-send booking completion email via Socket.io
// In socket.js booking:complete event:

socket.on('booking:complete', async (data) => {
  try {
    const { bookingId, fare, distance } = data;

    const result = await pool.query(
      `UPDATE bookings SET status = $1, fare = $2, distance_km = $3, completed_at = NOW()
       WHERE id = $4 RETURNING passenger_id`,
      ['completed', fare, distance, bookingId]
    );

    if (result.rows.length > 0) {
      const passengerId = result.rows[0].passenger_id;

      // Send completion email
      try {
        await emailNotificationService.sendBookingCompletionEmail(bookingId);
      } catch (emailError) {
        console.error('Failed to send booking completion email:', emailError);
      }

      // Notify passenger
      io.to(`user:${passengerId}`).emit('booking:completed', {
        bookingId,
        fare,
        distance,
      });
    }
  } catch (error) {
    console.error('Error completing booking:', error);
  }
});

// 6. Verify email endpoint
const verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Verification token is required',
      });
    }

    // Find user with verification token
    const result = await pool.query(
      'SELECT id, email FROM users WHERE verification_token = $1',
      [token]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification token',
      });
    }

    const user = result.rows[0];

    // Mark as verified
    await pool.query(
      'UPDATE users SET is_verified = true, verified_at = NOW(), verification_token = NULL WHERE id = $1',
      [user.id]
    );

    res.status(200).json({
      success: true,
      message: 'Email verified successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to verify email',
    });
  }
};

module.exports = {
  register,
  forgotPassword,
  resetPassword,
  verifyEmail,
};
