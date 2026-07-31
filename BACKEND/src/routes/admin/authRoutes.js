const express = require('express');
const authController = require('../../controllers/admin/authController');

const router = express.Router();

// Public — no auth required (bootstrap or setup key)
router.post('/register', authController.register);

module.exports = router;
