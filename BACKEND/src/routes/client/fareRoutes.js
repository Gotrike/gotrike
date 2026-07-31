const express = require('express');
const router = express.Router();
const { authenticate } = require('../../middleware/authMiddleware');
const { getFareSettings, previewFare } = require('../../controllers/fareController');

router.get('/settings', authenticate, getFareSettings);
router.get('/preview', authenticate, previewFare);

module.exports = router;
