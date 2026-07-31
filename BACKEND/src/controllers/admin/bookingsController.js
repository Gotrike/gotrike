const bookingsService = require('../../services/admin/bookingsService');

const getAllBookings = async (req, res) => {
  try {
    const bookings = await bookingsService.getAllBookings();
    res.status(200).json({ success: true, data: bookings });
  } catch (error) {
    console.error('Admin get bookings error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch bookings' });
  }
};

const getBookingById = async (req, res) => {
  try {
    const booking = await bookingsService.getBookingById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    res.status(200).json({ success: true, data: booking });
  } catch (error) {
    console.error('Admin get booking error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch booking' });
  }
};

module.exports = {
  getAllBookings,
  getBookingById,
};
