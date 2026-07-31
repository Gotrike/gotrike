const fareService = require('../services/fareService');

function mapSettings(row) {
  return {
    baseFare: Number(row.base_fare),
    baseDistanceKm: Number(row.base_distance_km),
    additionalFarePerKm: Number(row.additional_fare_per_km),
    updatedAt: row.updated_at,
  };
}

const getFareSettings = async (req, res) => {
  try {
    const settings = await fareService.getFareSettings();
    res.status(200).json({ success: true, data: mapSettings(settings) });
  } catch (error) {
    console.error('Get fare settings error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch fare settings' });
  }
};

const updateFareSettings = async (req, res) => {
  try {
    const { baseFare, baseDistanceKm, additionalFarePerKm } = req.body;

    if ([baseFare, baseDistanceKm, additionalFarePerKm].some((v) => v == null)) {
      return res.status(400).json({
        success: false,
        message: 'baseFare, baseDistanceKm, and additionalFarePerKm are required',
      });
    }

    const updated = await fareService.updateFareSettings({
      baseFare,
      baseDistanceKm,
      additionalFarePerKm,
    });

    res.status(200).json({
      success: true,
      message: 'Fare settings updated',
      data: mapSettings(updated),
    });
  } catch (error) {
    console.error('Update fare settings error:', error);
    res.status(500).json({ success: false, message: 'Failed to update fare settings' });
  }
};

const previewFare = async (req, res) => {
  try {
    const distanceKm = Number(req.query.distanceKm);
    if (!Number.isFinite(distanceKm) || distanceKm <= 0) {
      return res.status(400).json({ success: false, message: 'Valid distanceKm is required' });
    }

    const settings = await fareService.getFareSettings();
    const fare = fareService.calculateFare(distanceKm, settings);

    res.status(200).json({
      success: true,
      data: {
        distanceKm,
        fare,
        settings: mapSettings(settings),
      },
    });
  } catch (error) {
    console.error('Preview fare error:', error);
    res.status(500).json({ success: false, message: 'Failed to calculate fare' });
  }
};

module.exports = {
  getFareSettings,
  updateFareSettings,
  previewFare,
};
