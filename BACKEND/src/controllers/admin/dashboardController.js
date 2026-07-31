const dashboardService = require('../../services/admin/dashboardService');

const getStats = async (req, res) => {
  try {
    const stats = await dashboardService.getStats();
    res.status(200).json({ success: true, data: stats });
  } catch (error) {
    console.error('Admin dashboard stats error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch dashboard stats' });
  }
};

const getWeeklyBookings = async (req, res) => {
  try {
    const data = await dashboardService.getWeeklyBookings();
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error('Admin weekly bookings error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch weekly bookings' });
  }
};

const getDriverLeaders = async (req, res) => {
  try {
    const data = await dashboardService.getDriverLeaders();
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error('Admin driver leaders error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch driver leaders' });
  }
};

module.exports = {
  getStats,
  getWeeklyBookings,
  getDriverLeaders,
};
