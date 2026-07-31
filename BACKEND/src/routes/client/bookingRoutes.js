const express = require('express');
const router = express.Router();
const { authenticate } = require('../../middleware/authMiddleware');
const {
  createBooking,
  getBookings,
  getBookingById,
  getAvailableBookings,
  updateBookingStatus,
  cancelBooking,
  submitDriverReview,
} = require('../../controllers/bookingController');
const {
  getNearbyDrivers,
  getBookingRideRequests,
  requestDriver,
  offerRide,
  cancelOffer,
} = require('../../controllers/rideRequestController');

router.post('/', authenticate, createBooking);
router.get('/', authenticate, getBookings);
router.get('/available', authenticate, getAvailableBookings);
router.get('/:id/nearby-drivers', authenticate, getNearbyDrivers);
router.get('/:id/ride-requests', authenticate, getBookingRideRequests);
router.post('/:id/request-driver', authenticate, requestDriver);
router.post('/:id/offer', authenticate, offerRide);
router.delete('/:id/offer', authenticate, cancelOffer);
router.post('/:id/review', authenticate, submitDriverReview);
router.patch('/:id/status', authenticate, updateBookingStatus);
router.patch('/:id/cancel', authenticate, cancelBooking);
router.get('/:id', authenticate, getBookingById);

module.exports = router;
