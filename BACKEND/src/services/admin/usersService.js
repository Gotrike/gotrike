const pool = require('../../config/db');
const { hashPassword } = require('../../utils/password');
const adminAuthService = require('./authService');

const getAllUsers = async ({ role, search } = {}) => {
  const conditions = [];
  const params = [];

  if (role) {
    params.push(role);
    conditions.push(`u.role = $${params.length}`);
  }

  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(u.email ILIKE $${params.length} OR u.phone ILIKE $${params.length})`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query(
    `SELECT u.id, u.email, u.phone, u.role, u.is_verified, u.is_active, u.created_at, u.updated_at,
      pp.first_name AS passenger_first_name,
      pp.last_name AS passenger_last_name,
      pp.profile_picture AS passenger_profile_picture,
      dp.first_name AS driver_first_name,
      dp.last_name AS driver_last_name,
      dp.profile_picture AS driver_profile_picture
    FROM users u
    LEFT JOIN passenger_profiles pp ON u.id = pp.user_id AND u.role = 'passenger'
    LEFT JOIN driver_profiles dp ON u.id = dp.user_id AND u.role = 'driver'
    ${where}
    ORDER BY u.created_at DESC`,
    params
  );

  return result.rows;
};

const getUserById = async (userId) => {
  const result = await pool.query(
    `SELECT id, email, phone, role, is_verified, is_active, created_at, updated_at
     FROM users WHERE id = $1`,
    [userId]
  );

  const user = result.rows[0];
  if (!user) return null;

  let profile = null;
  if (user.role === 'passenger') {
    const profileResult = await pool.query(
      'SELECT * FROM passenger_profiles WHERE user_id = $1',
      [userId]
    );
    profile = profileResult.rows[0] || null;
  } else if (user.role === 'driver') {
    const profileResult = await pool.query(
      'SELECT * FROM driver_profiles WHERE user_id = $1',
      [userId]
    );
    profile = profileResult.rows[0] || null;
  }

  return { ...user, profile };
};

const createUser = async ({ email, phone, password, role, firstName, lastName }) => {
  if (!['passenger', 'driver'].includes(role)) {
    throw new Error('Role must be passenger or driver');
  }

  if (await adminAuthService.emailExists(email)) {
    throw new Error('Email already registered');
  }

  if (await adminAuthService.phoneExists(phone)) {
    throw new Error('Phone number already registered');
  }

  const passwordHash = await hashPassword(password);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const userResult = await client.query(
      `INSERT INTO users (email, phone, password_hash, role, is_verified, is_active)
       VALUES ($1, $2, $3, $4, false, true)
       RETURNING id, email, phone, role, is_verified, is_active, created_at`,
      [email.toLowerCase(), phone, passwordHash, role]
    );

    const user = userResult.rows[0];

    if (role === 'passenger') {
      await client.query(
        `INSERT INTO passenger_profiles (user_id, first_name, last_name)
         VALUES ($1, $2, $3)`,
        [user.id, firstName || null, lastName || null]
      );
    } else {
      await client.query(
        `INSERT INTO driver_profiles (user_id, first_name, last_name)
         VALUES ($1, $2, $3)`,
        [user.id, firstName || null, lastName || null]
      );
    }

    await client.query('COMMIT');
    return user;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

const deleteUser = async (userId, requestingAdminId) => {
  if (userId === requestingAdminId) {
    throw new Error('Cannot delete your own account');
  }

  const userResult = await pool.query(
    'SELECT id, role FROM users WHERE id = $1',
    [userId]
  );

  const user = userResult.rows[0];
  if (!user) {
    throw new Error('User not found');
  }

  if (user.role === 'admin') {
    throw new Error('Cannot delete admin accounts');
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(
      `DELETE FROM booking_status_history
       WHERE booking_id IN (
         SELECT id FROM bookings WHERE passenger_id = $1 OR driver_id = $1
       )`,
      [userId]
    );

    await client.query(
      'DELETE FROM bookings WHERE passenger_id = $1 OR driver_id = $1',
      [userId]
    );

    if (user.role === 'passenger') {
      await client.query('DELETE FROM passenger_profiles WHERE user_id = $1', [userId]);
    } else if (user.role === 'driver') {
      await client.query('DELETE FROM driver_profiles WHERE user_id = $1', [userId]);
    }

    await client.query('DELETE FROM users WHERE id = $1', [userId]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  deleteUser,
};
