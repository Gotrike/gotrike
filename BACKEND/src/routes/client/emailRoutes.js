// Client email routes (MOBILE app)

const express = require('express');
const emailNotificationService = require('../../services/emailNotificationService');
const { authenticate } = require('../../middleware/authMiddleware');

const router = express.Router();

// Send password reset email
router.post('/send-password-reset', async (req, res) => {
  try {
    const { email, firstName } = req.body;

    if (!email || !firstName) {
      return res.status(400).json({
        success: false,
        message: 'Email and firstName are required',
      });
    }

    await emailNotificationService.sendPasswordResetEmail(email, firstName);

    res.status(200).json({
      success: true,
      message: 'Password reset email sent',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to send password reset email',
      error: error.message,
    });
  }
});

// Send booking confirmation
router.post('/send-booking-confirmation/:bookingId', authenticate, async (req, res) => {
  try {
    const { bookingId } = req.params;

    await emailNotificationService.sendBookingConfirmation(bookingId, req.user.userId);

    res.status(200).json({
      success: true,
      message: 'Booking confirmation email sent',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to send booking confirmation email',
      error: error.message,
    });
  }
});

// Send booking completion email
router.post('/send-booking-completion/:bookingId', authenticate, async (req, res) => {
  try {
    const { bookingId } = req.params;

    await emailNotificationService.sendBookingCompletionEmail(bookingId);

    res.status(200).json({
      success: true,
      message: 'Booking completion email sent',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to send booking completion email',
      error: error.message,
    });
  }
});

module.exports = router;
