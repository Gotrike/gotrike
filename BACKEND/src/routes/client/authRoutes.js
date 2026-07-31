const express = require('express');
const authController = require('../../controllers/authController');
const { authenticate } = require('../../middleware/authMiddleware');

const router = express.Router();

// Public routes
router.post('/login', authController.login);
router.post('/register', authController.register);
router.post('/verify-email', authController.verifyEmail);
router.get('/valid-ids', authController.getValidIds);

// Protected routes
router.get('/me', authenticate, authController.getCurrentUser);
router.patch('/profile', authenticate, authController.updateProfile);
router.post('/change-password', authenticate, authController.changePassword);
router.delete('/account', authenticate, authController.deleteAccount);
router.patch('/driver/online', authenticate, authController.toggleDriverOnline);

module.exports = router;
