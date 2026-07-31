const express = require('express');
const bookingsController = require('../../controllers/admin/bookingsController');

const router = express.Router();

router.get('/', bookingsController.getAllBookings);
router.get('/:id', bookingsController.getBookingById);

module.exports = router;
