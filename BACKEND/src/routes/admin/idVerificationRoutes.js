const express = require('express');
const idVerificationController = require('../../controllers/admin/idVerificationController');

const router = express.Router();

router.get('/pending', idVerificationController.getPendingProfiles);
router.get('/:userId', idVerificationController.getUserProfile);
router.post('/verify', idVerificationController.verifyProfile);

module.exports = router;
