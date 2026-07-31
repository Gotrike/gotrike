const pool = require('../../config/db');

const getStats = async () => {
  const [bookings, users, pendingVerifications, onlineDrivers] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status NOT IN ('completed', 'cancelled'))::int AS active,
        COUNT(*) FILTER (WHERE status = 'pending')::int AS pending,
        COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
        COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
      FROM bookings
    `),
    pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE role = 'passenger')::int AS passengers,
        COUNT(*) FILTER (WHERE role = 'driver')::int AS drivers
      FROM users
      WHERE role != 'admin'
    `),
    pool.query(`
      SELECT (
        (SELECT COUNT(*) FROM passenger_profiles
         WHERE is_verified = false AND (id_front_image_url IS NOT NULL OR id_back_image_url IS NOT NULL))
        +
        (SELECT COUNT(*) FROM driver_profiles
         WHERE is_verified = false AND (id_front_image_url IS NOT NULL OR id_back_image_url IS NOT NULL))
      )::int AS pending
    `),
    pool.query(`
      SELECT COUNT(*)::int AS online
      FROM driver_profiles
      WHERE is_online = true
    `),
  ]);

  return {
    bookings: bookings.rows[0],
    users: users.rows[0],
    pendingVerifications: pendingVerifications.rows[0].pending,
    onlineDrivers: onlineDrivers.rows[0].online,
  };
};

const getWeeklyBookings = async () => {
  const result = await pool.query(`
    SELECT
      TO_CHAR(d.day, 'Dy') AS label,
      COALESCE(COUNT(b.id) FILTER (WHERE b.status = 'completed'), 0)::int AS completed,
      COALESCE(COUNT(b.id) FILTER (WHERE b.status = 'cancelled'), 0)::int AS cancelled
    FROM generate_series(
      date_trunc('day', NOW()) - INTERVAL '6 days',
      date_trunc('day', NOW()),
      INTERVAL '1 day'
    ) AS d(day)
    LEFT JOIN bookings b ON date_trunc('day', b.booked_at) = d.day
    GROUP BY d.day
    ORDER BY d.day
  `);
  return result.rows;
};

const getDriverLeaders = async () => {
  const [topDriversResult, topRatedResult] = await Promise.all([
    pool.query(`
      SELECT
        dp.user_id,
        dp.first_name,
        dp.last_name,
        dp.profile_picture,
        COUNT(b.id)::int AS completed_trips,
        COALESCE(SUM(b.fare), 0)::float AS total_fare
      FROM driver_profiles dp
      INNER JOIN bookings b
        ON b.driver_id = dp.user_id
        AND b.status = 'completed'
      GROUP BY dp.user_id, dp.first_name, dp.last_name, dp.profile_picture
      ORDER BY completed_trips DESC, total_fare DESC
      LIMIT 5
    `),
    pool.query(`
      SELECT
        dp.user_id,
        dp.first_name,
        dp.last_name,
        dp.profile_picture,
        ROUND(AVG(r.rating)::numeric, 1)::float AS average_rating,
        COUNT(r.id)::int AS review_count
      FROM driver_profiles dp
      INNER JOIN reviews r ON r.driver_id = dp.user_id
      GROUP BY dp.user_id, dp.first_name, dp.last_name, dp.profile_picture
      ORDER BY average_rating DESC, review_count DESC
      LIMIT 5
    `),
  ]);

  return {
    topDrivers: topDriversResult.rows.map((row) => ({
      ...row,
      total_fare: Math.round(Number(row.total_fare)),
    })),
    topRatedDrivers: topRatedResult.rows,
  };
};

module.exports = {
  getStats,
  getWeeklyBookings,
  getDriverLeaders,
};
