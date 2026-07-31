const pool = require('../../config/db');

const PROFILE_FIELDS = `
  p.user_id,
  p.first_name,
  p.middle_name,
  p.last_name,
  p.birthdate,
  p.address,
  p.profile_picture,
  p.id_number,
  p.id_front_image_url,
  p.id_back_image_url,
  p.id_expiration_date,
  p.is_verified,
  p.created_at AS profile_created_at,
  u.email,
  u.phone,
  u.is_verified AS account_verified,
  u.is_active AS account_active,
  u.created_at AS account_created_at,
  vi.name AS valid_id_name
`;

const PROFILE_JOINS = `
  JOIN users u ON u.id = p.user_id
  LEFT JOIN valid_ids vi ON vi.id = p.valid_id_id
`;

const getProfile = async (userId, role) => {
  const tableName = role === 'driver' ? 'driver_profiles' : 'passenger_profiles';
  const driverFields = role === 'driver' ? ', p.is_online' : '';

  const result = await pool.query(
    `SELECT ${PROFILE_FIELDS}${driverFields}, $2 AS role
     FROM ${tableName} p
     ${PROFILE_JOINS}
     WHERE p.user_id = $1`,
    [userId, role]
  );

  return result.rows[0] || null;
};

const getPendingProfiles = async () => {
  const passengerResult = await pool.query(
    `SELECT ${PROFILE_FIELDS}, 'passenger' AS role
     FROM passenger_profiles p
     ${PROFILE_JOINS}
     WHERE p.is_verified = false
       AND (p.id_front_image_url IS NOT NULL OR p.id_back_image_url IS NOT NULL)
     ORDER BY p.created_at DESC`
  );

  const driverResult = await pool.query(
    `SELECT ${PROFILE_FIELDS}, p.is_online, 'driver' AS role
     FROM driver_profiles p
     ${PROFILE_JOINS}
     WHERE p.is_verified = false
       AND (p.id_front_image_url IS NOT NULL OR p.id_back_image_url IS NOT NULL)
     ORDER BY p.created_at DESC`
  );

  return [...passengerResult.rows, ...driverResult.rows];
};

const verifyProfile = async (userId, role, isVerified) => {
  const tableName = role === 'driver' ? 'driver_profiles' : 'passenger_profiles';

  if (isVerified) {
    const result = await pool.query(
      `UPDATE ${tableName}
       SET is_verified = true
       WHERE user_id = $1
       RETURNING *`,
      [userId]
    );
    return result.rows[0] || null;
  }

  const result = await pool.query(
    `UPDATE ${tableName}
     SET is_verified = false,
         id_front_image_url = NULL,
         id_back_image_url = NULL
     WHERE user_id = $1
     RETURNING *`,
    [userId]
  );

  return result.rows[0] || null;
};

module.exports = {
  getProfile,
  getPendingProfiles,
  verifyProfile,
};
