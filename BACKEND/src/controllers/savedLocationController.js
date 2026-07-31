const pool = require('../config/db');

const getSavedLocations = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const role = req.user?.role;

    if (role !== 'passenger') {
      return res.status(403).json({ success: false, message: 'Only passengers can access saved locations' });
    }

    const result = await pool.query(
      `SELECT id, name, address, latitude, longitude, created_at
       FROM saved_locations
       WHERE passenger_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get saved locations error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch saved locations' });
  }
};

const createSavedLocation = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const role = req.user?.role;
    const { name, address, latitude, longitude } = req.body;

    if (role !== 'passenger') {
      return res.status(403).json({ success: false, message: 'Only passengers can save locations' });
    }

    const trimmedName = typeof name === 'string' ? name.trim() : '';
    if (!trimmedName || trimmedName.length > 100) {
      return res.status(400).json({ success: false, message: 'Name is required (max 100 characters)' });
    }

    const lat = Number(latitude);
    const lon = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ success: false, message: 'Valid latitude and longitude are required' });
    }

    const trimmedAddress = typeof address === 'string' ? address.trim() : '';

    const result = await pool.query(
      `INSERT INTO saved_locations (passenger_id, name, address, latitude, longitude)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, address, latitude, longitude, created_at`,
      [userId, trimmedName, trimmedAddress || null, lat, lon]
    );

    res.status(201).json({ success: true, message: 'Location saved', data: result.rows[0] });
  } catch (error) {
    console.error('Create saved location error:', error);
    res.status(500).json({ success: false, message: 'Failed to save location' });
  }
};

const deleteSavedLocation = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const role = req.user?.role;
    const { id } = req.params;

    if (role !== 'passenger') {
      return res.status(403).json({ success: false, message: 'Only passengers can delete saved locations' });
    }

    const result = await pool.query(
      'DELETE FROM saved_locations WHERE id = $1 AND passenger_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Saved location not found' });
    }

    res.status(200).json({ success: true, message: 'Location deleted' });
  } catch (error) {
    console.error('Delete saved location error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete location' });
  }
};

module.exports = {
  getSavedLocations,
  createSavedLocation,
  deleteSavedLocation,
};
