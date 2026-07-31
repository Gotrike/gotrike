const pool = require('../config/db');

const getNotifications = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { unread, type } = req.query;

    let query = 'SELECT * FROM notifications WHERE user_id = $1';
    const params = [userId];
    let paramIndex = 2;

    if (unread === 'true') {
      query += ' AND is_read = false';
    }

    if (type) {
      query += ` AND type = $${paramIndex++}`;
      params.push(type);
    }

    query += ' ORDER BY created_at DESC LIMIT 50';

    const result = await pool.query(query, params);
    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch notifications' });
  }
};

const markNotificationRead = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { id } = req.params;

    const result = await pool.query(
      `UPDATE notifications SET is_read = true
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [id, userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    res.status(200).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Mark notification read error:', error);
    res.status(500).json({ success: false, message: 'Failed to update notification' });
  }
};

const markNotificationsReadByReference = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { referenceId } = req.params;
    const { type } = req.query;

    let query = `UPDATE notifications SET is_read = true
                 WHERE user_id = $1 AND reference_id = $2 AND is_read = false`;
    const params = [userId, referenceId];

    if (type) {
      query += ' AND type = $3';
      params.push(type);
    }

    query += ' RETURNING *';

    const result = await pool.query(query, params);
    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error('Mark notifications by reference error:', error);
    res.status(500).json({ success: false, message: 'Failed to update notifications' });
  }
};

module.exports = {
  getNotifications,
  markNotificationRead,
  markNotificationsReadByReference,
};
