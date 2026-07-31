const express = require('express');
const router = express.Router();
const { getFareSettings, updateFareSettings } = require('../../controllers/fareController');

router.get('/', getFareSettings);
router.put('/', updateFareSettings);

module.exports = router;
