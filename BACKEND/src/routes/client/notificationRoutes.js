const express = require('express');
const router = express.Router();
const { authenticate } = require('../../middleware/authMiddleware');
const {
  getNotifications,
  markNotificationRead,
  markNotificationsReadByReference,
} = require('../../controllers/notificationController');

router.get('/', authenticate, getNotifications);
router.patch('/reference/:referenceId/read', authenticate, markNotificationsReadByReference);
router.patch('/:id/read', authenticate, markNotificationRead);

module.exports = router;
