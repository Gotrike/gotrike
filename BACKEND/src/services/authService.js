const pool = require('../config/db');
const { hashPassword, comparePassword } = require('../utils/password');
const { generateToken } = require('../utils/jwt');

// In-memory OTP store — no DB writes until OTP is verified
const otpStore = new Map(); // email -> { code, registrationData, expiresAt }

const storeOtp = (email, code, registrationData) => {
  // Clear any existing OTP for this email
  otpStore.delete(email);
  otpStore.set(email, {
    code,
    registrationData,
    expiresAt: Date.now() + 60 * 60 * 1000, // 1 hour
  });
  // Auto-cleanup after expiry
  setTimeout(() => otpStore.delete(email), 60 * 60 * 1000);
};

const verifyOtp = (email, code) => {
  const entry = otpStore.get(email);
  if (!entry) return null;
  if (entry.code !== code) return null;
  if (Date.now() > entry.expiresAt) {
    otpStore.delete(email);
    return null;
  }
  otpStore.delete(email);
  return entry.registrationData;
};

const createUser = async (email, phone, passwordHash, role) => {
  try {
    const result = await pool.query(
      'INSERT INTO users (email, phone, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, email, phone, role, is_verified, created_at',
      [email.toLowerCase(), phone, passwordHash, role]
    );
    return result.rows[0];
  } catch (error) {
    if (error.code === '23505') {
      // Unique constraint violation
      if (error.constraint === 'users_email_key') {
        throw new Error('Email already registered');
      } else if (error.constraint === 'users_phone_key') {
        throw new Error('Phone number already registered');
      }
    }
    throw error;
  }
};

const getUserByEmail = async (email) => {
  const result = await pool.query(
    'SELECT * FROM users WHERE LOWER(email) = LOWER($1)',
    [email]
  );
  return result.rows[0];
};

const getUserById = async (userId) => {
  const userResult = await pool.query(
    'SELECT id, email, phone, role, is_verified, is_active, created_at, updated_at FROM users WHERE id = $1',
    [userId]
  );

  const user = userResult.rows[0];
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

const createPassengerProfile = async (
  userId,
  firstName,
  middleName,
  lastName,
  birthdate,
  address,
  validIdId,
  idNumber,
  idFrontImageUrl,
  idBackImageUrl,
  idExpirationDate
) => {
  try {
    const result = await pool.query(
      `INSERT INTO passenger_profiles (
        user_id, first_name, middle_name, last_name, birthdate, address,
        valid_id_id, id_number, id_front_image_url, id_back_image_url, id_expiration_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        userId,
        firstName,
        middleName,
        lastName,
        birthdate,
        address,
        validIdId,
        idNumber,
        idFrontImageUrl,
        idBackImageUrl,
        idExpirationDate,
      ]
    );
    return result.rows[0];
  } catch (error) {
    throw error;
  }
};

const createDriverProfile = async (
  userId,
  firstName,
  middleName,
  lastName,
  birthdate,
  address,
  validIdId,
  idNumber,
  idFrontImageUrl,
  idBackImageUrl,
  idExpirationDate
) => {
  try {
    const result = await pool.query(
      `INSERT INTO driver_profiles (
        user_id, first_name, middle_name, last_name, birthdate, address,
        valid_id_id, id_number, id_front_image_url, id_back_image_url, id_expiration_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        userId,
        firstName,
        middleName,
        lastName,
        birthdate,
        address,
        validIdId,
        idNumber,
        idFrontImageUrl,
        idBackImageUrl,
        idExpirationDate,
      ]
    );
    return result.rows[0];
  } catch (error) {
    throw error;
  }
};

const getPassengerProfile = async (userId) => {
  const result = await pool.query(
    'SELECT * FROM passenger_profiles WHERE user_id = $1',
    [userId]
  );
  return result.rows[0];
};

const getDriverProfile = async (userId) => {
  const result = await pool.query(
    'SELECT * FROM driver_profiles WHERE user_id = $1',
    [userId]
  );
  return result.rows[0];
};

const login = async (email, password) => {
  const user = await getUserByEmail(email);

  if (!user) {
    throw new Error('Invalid credentials');
  }

  if (!user.is_active) {
    throw new Error('Account is inactive');
  }

  const isPasswordValid = await comparePassword(password, user.password_hash);

  if (!isPasswordValid) {
    throw new Error('Invalid credentials');
  }

  const token = generateToken({
    userId: user.id,
    email: user.email,
    role: user.role,
  });

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isVerified: user.is_verified,
    },
  };
};

const register = async (
  email,
  phone,
  password,
  role,
  firstName,
  middleName,
  lastName,
  birthdate,
  address,
  validIdId,
  idNumber,
  idFrontImageUrl,
  idBackImageUrl,
  idExpirationDate,
  preHashedPassword
) => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Create user
    const passwordHash = preHashedPassword || await hashPassword(password);
    const userResult = await client.query(
      'INSERT INTO users (email, phone, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING *',
      [email.toLowerCase(), phone, passwordHash, role]
    );

    const user = userResult.rows[0];

    // Create profile based on role
    if (role === 'passenger') {
      await client.query(
        `INSERT INTO passenger_profiles (
          user_id, first_name, middle_name, last_name, birthdate, address,
          valid_id_id, id_number, id_front_image_url, id_back_image_url, id_expiration_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          user.id,
          firstName,
          middleName,
          lastName,
          birthdate,
          address,
          validIdId,
          idNumber,
          idFrontImageUrl,
          idBackImageUrl,
          idExpirationDate,
        ]
      );
    } else if (role === 'driver') {
      await client.query(
        `INSERT INTO driver_profiles (
          user_id, first_name, middle_name, last_name, birthdate, address,
          valid_id_id, id_number, id_front_image_url, id_back_image_url, id_expiration_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          user.id,
          firstName,
          middleName,
          lastName,
          birthdate,
          address,
          validIdId,
          idNumber,
          idFrontImageUrl,
          idBackImageUrl,
          idExpirationDate,
        ]
      );
    }

    await client.query('COMMIT');

    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    };
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') {
      if (error.constraint === 'users_email_key') {
        throw new Error('Email already registered');
      } else if (error.constraint === 'users_phone_key') {
        throw new Error('Phone number already registered');
      }
    }
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  createUser,
  getUserByEmail,
  getUserById,
  createPassengerProfile,
  createDriverProfile,
  getPassengerProfile,
  getDriverProfile,
  login,
  register,
  storeOtp,
  verifyOtp,
};
