const express = require('express');
const dashboardController = require('../../controllers/admin/dashboardController');

const router = express.Router();

router.get('/stats', dashboardController.getStats);
router.get('/weekly-bookings', dashboardController.getWeeklyBookings);
router.get('/driver-leaders', dashboardController.getDriverLeaders);

module.exports = router;
