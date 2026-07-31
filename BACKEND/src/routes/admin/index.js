const express = require('express');
const { authenticate, authorize } = require('../../middleware/authMiddleware');

const bookingsRoutes = require('./bookingsRoutes');
const usersRoutes = require('./usersRoutes');
const idVerificationRoutes = require('./idVerificationRoutes');
const emailRoutes = require('./emailRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const fareRoutes = require('./fareRoutes');
const validIdsRoutes = require('./validIdsRoutes');

const router = express.Router();

// All admin routes require authentication + admin role
router.use(authenticate);
router.use(authorize('admin'));

router.use('/dashboard', dashboardRoutes);
router.use('/bookings', bookingsRoutes);
router.use('/users', usersRoutes);
router.use('/id-verification', idVerificationRoutes);
router.use('/email', emailRoutes);
router.use('/fare-settings', fareRoutes);
router.use('/valid-ids', validIdsRoutes);

module.exports = router;
