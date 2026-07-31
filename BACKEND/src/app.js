const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const parseAllowedOrigins = () => {
  const raw = process.env.CLIENT_URL;
  if (!raw) {
    return process.env.NODE_ENV === 'production' ? false : true;
  }
  if (raw === '*') return '*';
  return raw.split(',').map((origin) => origin.trim()).filter(Boolean);
};

const authRoutes = require('./routes/client/authRoutes');
const bookingRoutes = require('./routes/client/bookingRoutes');
const rideRequestRoutes = require('./routes/client/rideRequestRoutes');
const emailRoutes = require('./routes/client/emailRoutes');
const idVerificationRoutes = require('./routes/client/idVerificationRoutes');
const uploadRoutes = require('./routes/client/uploadRoutes');
const fareRoutes = require('./routes/client/fareRoutes');
const savedLocationRoutes = require('./routes/client/savedLocationRoutes');
const notificationRoutes = require('./routes/client/notificationRoutes');
const adminRoutes = require('./routes/admin');
const adminAuthRoutes = require('./routes/admin/authRoutes');

const app = express();

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: parseAllowedOrigins(),
    credentials: true,
  })
);
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Local uploads (development fallback when Firebase is not configured)
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Client routes (MOBILE app)
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/ride-requests', rideRequestRoutes);
app.use('/api/email', emailRoutes);
app.use('/api/id-verification', idVerificationRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/fare', fareRoutes);
app.use('/api/saved-locations', savedLocationRoutes);
app.use('/api/notifications', notificationRoutes);

// Admin routes (WEB dashboard)
app.use('/api/admin/auth', adminAuthRoutes);
app.use('/api/admin', adminRoutes);

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'Server is running' });
});

// Root — Render and other probes often hit `/` instead of `/health`
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'OK',
    service: 'GOTRIKE API',
    health: '/health',
    api: '/api',
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
  });
});

module.exports = app;
