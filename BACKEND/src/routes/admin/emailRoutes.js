const express = require('express');
const emailController = require('../../controllers/admin/emailController');

const router = express.Router();

router.post('/send-verification/:userId', emailController.sendVerificationEmail);

module.exports = router;
