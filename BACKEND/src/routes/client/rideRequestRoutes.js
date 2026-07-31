const express = require('express');
const router = express.Router();
const { authenticate } = require('../../middleware/authMiddleware');
const {
  getDriverIncomingRequests,
  getDriverOutgoingOffers,
  respondToRideRequest,
} = require('../../controllers/rideRequestController');

router.get('/incoming', authenticate, getDriverIncomingRequests);
router.get('/outgoing', authenticate, getDriverOutgoingOffers);
router.patch('/:id/respond', authenticate, respondToRideRequest);

module.exports = router;
