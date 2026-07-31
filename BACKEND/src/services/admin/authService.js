const pool = require('../../config/db');

const countAdmins = async () => {
  const result = await pool.query(
    "SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin'"
  );
  return result.rows[0].count;
};

const createAdmin = async (email, phone, passwordHash) => {
  const result = await pool.query(
    `INSERT INTO users (email, phone, password_hash, role, is_verified, is_active)
     VALUES ($1, $2, $3, 'admin', true, true)
     RETURNING id, email, phone, role, is_verified, created_at`,
    [email.toLowerCase(), phone, passwordHash]
  );
  return result.rows[0];
};

const emailExists = async (email) => {
  const result = await pool.query(
    'SELECT id FROM users WHERE LOWER(email) = LOWER($1)',
    [email]
  );
  return result.rows.length > 0;
};

const phoneExists = async (phone) => {
  const result = await pool.query('SELECT id FROM users WHERE phone = $1', [phone]);
  return result.rows.length > 0;
};

module.exports = {
  countAdmins,
  createAdmin,
  emailExists,
  phoneExists,
};
