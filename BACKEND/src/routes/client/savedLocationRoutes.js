const express = require('express');
const { authenticate } = require('../../middleware/authMiddleware');
const {
  getSavedLocations,
  createSavedLocation,
  deleteSavedLocation,
} = require('../../controllers/savedLocationController');

const router = express.Router();

router.get('/', authenticate, getSavedLocations);
router.post('/', authenticate, createSavedLocation);
router.delete('/:id', authenticate, deleteSavedLocation);

module.exports = router;
